using System.Security.Cryptography;
using Microsoft.AspNetCore.Http.Features;
using Microsoft.Data.Sqlite;
using SkiaSharp;

// Photos are public immediately. Visitor reports are only visible on the host.
sealed partial class PhotoArchive
{
    const int MaxFile = 2 * 1024 * 1024;
    const int MaxBody = MaxFile + 16 * 1024;
    const int PageSize = 24;
    readonly string connectionString;
    readonly SemaphoreSlim ingestion = new(1, 1);

    public PhotoArchive(string directory)
    {
        Directory.CreateDirectory(directory);
        connectionString = new SqliteConnectionStringBuilder
        {
            DataSource = Path.Combine(directory, "photos.db"),
            ForeignKeys = true
        }.ToString();
        using var db = Open();
        using var setup = db.CreateCommand();
        setup.CommandText = """
            CREATE TABLE IF NOT EXISTS photos (
                id TEXT PRIMARY KEY, station TEXT NOT NULL, year INTEGER NOT NULL,
                caption TEXT NOT NULL, submitted TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                digest BLOB NOT NULL,
                image BLOB NOT NULL, thumbnail BLOB NOT NULL, UNIQUE(station, digest)
            );
            CREATE INDEX IF NOT EXISTS timeline ON photos(station, year, id);
            CREATE TABLE IF NOT EXISTS reports (
                photo TEXT NOT NULL REFERENCES photos(id) ON DELETE CASCADE,
                reason TEXT NOT NULL, reported TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                PRIMARY KEY(photo, reason)
            );
            """;
        setup.ExecuteNonQuery();
    }

    SqliteConnection Open()
    {
        var db = new SqliteConnection(connectionString);
        db.Open();
        return db;
    }

    public void Map(WebApplication app)
    {
        var group = app.MapGroup("/photos/{station}").RequireCors("photos");
        group.AddEndpointFilter(async (context, next) =>
            context.HttpContext.Request.RouteValues["station"] is "ellezelles" or "flobecq" or "ogy" or "lessines"
                ? await next(context) : Results.NotFound());
        group.MapGet("", List);
        group.MapPost("", Submit);
        group.MapGet("/{id}", (string station, string id) => Read(station, id, false));
        group.MapGet("/{id}/thumbnail", (string station, string id) => Read(station, id, true));
        group.MapPost("/{id}/report", Report);
    }

    IResult List(string station, int page = 0)
    {
        if (page is < 0 or > 10000) return Results.BadRequest();
        using var db = Open();
        using var command = db.CreateCommand();
        command.CommandText = """
            SELECT id, year, caption FROM photos WHERE station = $station
            ORDER BY year, id LIMIT $limit OFFSET $offset
            """;
        command.Parameters.AddWithValue("$station", station);
        command.Parameters.AddWithValue("$limit", PageSize + 1);
        command.Parameters.AddWithValue("$offset", page * PageSize);
        using var reader = command.ExecuteReader();
        var items = new List<object>();
        while (items.Count < PageSize && reader.Read())
            items.Add(new { id = reader.GetString(0), year = reader.GetInt32(1), caption = reader.GetString(2) });
        return Results.Ok(new { items, more = items.Count == PageSize && reader.Read() });
    }

    IResult Read(string station, string id, bool thumbnail)
    {
        using var db = Open();
        using var command = db.CreateCommand();
        command.CommandText = thumbnail
            ? "SELECT thumbnail FROM photos WHERE station = $station AND id = $id"
            : "SELECT image FROM photos WHERE station = $station AND id = $id";
        command.Parameters.AddWithValue("$station", station);
        command.Parameters.AddWithValue("$id", id);
        return command.ExecuteScalar() is byte[] data ? Results.File(data, "image/jpeg") : Results.NotFound();
    }

    record PhotoReport(string Reason);

    IResult Report(string station, string id, PhotoReport input)
    {
        if (input.Reason is not ("privacy" or "rights" or "inappropriate" or "inaccurate" or "other"))
            return Results.BadRequest();
        using var db = Open();
        using var command = db.CreateCommand();
        // A repeat updates one timestamp without collecting reporter identities.
        command.CommandText = """
            INSERT INTO reports (photo, reason)
            SELECT id, $reason FROM photos WHERE station = $station AND id = $id
            ON CONFLICT(photo, reason) DO UPDATE SET reported = CURRENT_TIMESTAMP
            """;
        command.Parameters.AddWithValue("$station", station);
        command.Parameters.AddWithValue("$id", id);
        command.Parameters.AddWithValue("$reason", input.Reason);
        return command.ExecuteNonQuery() == 1 ? Results.NoContent() : Results.NotFound();
    }

    async Task<IResult> Submit(string station, HttpRequest request, CancellationToken ct)
    {
        if (request.ContentLength > MaxBody) return Results.StatusCode(413);
        if (!request.HasFormContentType || request.ContentType?.StartsWith("multipart/form-data", StringComparison.OrdinalIgnoreCase) != true)
            return Results.StatusCode(415);

        // Only this route may exceed the family API's 2 KiB body limit.
        if (request.HttpContext.Features.Get<IHttpMaxRequestBodySizeFeature>() is { IsReadOnly: false } size)
            size.MaxRequestBodySize = MaxBody;
        IFormCollection form;
        try
        {
            form = await request.ReadFormAsync(new FormOptions
            {
                MultipartBodyLengthLimit = MaxBody, ValueCountLimit = 5, ValueLengthLimit = 512
            }, ct);
        }
        catch (InvalidDataException) { return Results.BadRequest(); }
        catch (BadHttpRequestException ex) { return Results.StatusCode(ex.StatusCode); }

        var caption = form["caption"].ToString().Trim();
        if (form["consent"] != "public" || !int.TryParse(form["year"], out int year) ||
            year < 1800 || year > DateTime.UtcNow.Year || caption.Length > 120 || caption.Any(char.IsControl) ||
            form.Files.Count != 1 || form.Files["photo"] is not { Length: > 0 } file)
            return Results.BadRequest();
        if (file.Length > MaxFile) return Results.StatusCode(413);
        if (file.ContentType != "image/jpeg") return Results.StatusCode(415);

        // Keep peak decoder memory bounded even if multiple phones submit together.
        if (!await ingestion.WaitAsync(TimeSpan.FromSeconds(2), ct)) return Results.StatusCode(429);
        try
        {
            var bytes = new byte[file.Length];
            await using (var stream = file.OpenReadStream())
                await stream.ReadExactlyAsync(bytes, ct);
            if (Normalize(bytes) is not { } photo) return Results.StatusCode(422);
            ct.ThrowIfCancellationRequested();
            using var db = Open();
            using var command = db.CreateCommand();
            // The archive has a separate budget from family progress.
            command.CommandText = """
                INSERT INTO photos (id, station, year, caption, digest, image, thumbnail)
                SELECT $id, $station, $year, $caption, $digest, $image, $thumbnail
                WHERE (SELECT COUNT(*) FROM photos) < 20000
                  AND (SELECT COALESCE(SUM(length(image) + length(thumbnail)), 0) FROM photos)
                      + length($image) + length($thumbnail) <= 2147483648
                """;
            string id = Guid.NewGuid().ToString("N");
            command.Parameters.AddWithValue("$id", id);
            command.Parameters.AddWithValue("$station", station);
            command.Parameters.AddWithValue("$year", year);
            command.Parameters.AddWithValue("$caption", caption);
            command.Parameters.AddWithValue("$digest", SHA256.HashData(photo.Full));
            command.Parameters.AddWithValue("$image", photo.Full);
            command.Parameters.AddWithValue("$thumbnail", photo.Thumbnail);
            if (command.ExecuteNonQuery() != 1) return Results.StatusCode(507);
            return Results.Created($"/photos/{station}/{id}", new { id, year, caption });
        }
        catch (SqliteException ex) when (ex.SqliteExtendedErrorCode == 2067) { return Results.Conflict(); }
        catch (SqliteException ex) when (ex.SqliteErrorCode == 13) { return Results.StatusCode(507); }
        finally { ingestion.Release(); }
    }

    // Decode only bounded JPEGs and encode fresh pixels without EXIF, GPS or filenames.
    static (byte[] Full, byte[] Thumbnail)? Normalize(byte[] input)
    {
        if (input.Length < 4 || input[0] != 0xff || input[1] != 0xd8 ||
            input[^2] != 0xff || input[^1] != 0xd9) return null;
        using var source = SKData.CreateCopy(input);
        using var codec = SKCodec.Create(source);
        if (codec == null || codec.EncodedFormat != SKEncodedImageFormat.Jpeg ||
            codec.Info.Width is < 96 or > 1920 || codec.Info.Height is < 96 or > 1920) return null;
        var info = new SKImageInfo(codec.Info.Width, codec.Info.Height, SKColorType.Rgba8888, SKAlphaType.Opaque);
        using var pixels = new SKBitmap(info);
        if (codec.GetPixels(info, pixels.GetPixels()) != SKCodecResult.Success) return null;
        var scale = Math.Min(1, 360d / Math.Max(info.Width, info.Height));
        var small = info.WithSize((int)(info.Width * scale), (int)(info.Height * scale));
        using var preview = pixels.Resize(small, new SKSamplingOptions(SKFilterMode.Linear));
        if (preview == null) return null;
        using var full = pixels.Encode(SKEncodedImageFormat.Jpeg, 90);
        using var thumb = preview.Encode(SKEncodedImageFormat.Jpeg, 80);
        if (full == null || thumb == null) return null;
        return (full.ToArray(), thumb.ToArray());
    }
}
