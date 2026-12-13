using System.Text.Json;

var builder = WebApplication.CreateBuilder(args);
if (string.IsNullOrEmpty(builder.Configuration["urls"]))
    builder.WebHost.UseUrls("http://localhost:5162");

// Keep room secrets out of the default request logs.
builder.Logging.AddFilter("Microsoft.AspNetCore.Hosting.Diagnostics", LogLevel.Warning);
builder.WebHost.ConfigureKestrel(options => options.Limits.MaxRequestBodySize = 2048);
builder.Services.AddCors(options =>
{
    var origins = builder.Configuration["FamilyOrigin"] ?? "http://localhost:5161,https://localhost:7013";
    var allowed = origins.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
    options.AddDefaultPolicy(policy => policy.WithOrigins(allowed).WithMethods("GET", "POST").WithHeaders("Content-Type"));
    options.AddPolicy("photos", policy => policy.WithOrigins([.. allowed, "https://0.0.0.1"])
        .WithMethods("GET", "POST").WithHeaders("Content-Type"));
});

var app = builder.Build();
var directory = Path.GetFullPath(builder.Configuration["FamilyData"] ?? "data", app.Environment.ContentRootPath);
var photos = new PhotoArchive(Path.GetFullPath(
    builder.Configuration["PhotoData"] ?? Path.Combine(directory, "photos"), app.Environment.ContentRootPath));
if (args is ["photos", ..])
{
    Environment.ExitCode = photos.Review(args[1..]);
    return;
}
Directory.CreateDirectory(directory);
// Fixed-size stripes prevent unbounded lock allocation from arbitrary room codes.
var gates = Enumerable.Range(0, 64).Select(_ => new SemaphoreSlim(1, 1)).ToArray();
var json = new JsonSerializerOptions(JsonSerializerDefaults.Web);

app.UseCors();
app.Use(async (context, next) =>
{
    context.Response.Headers.CacheControl = "no-store";
    await next();
});

app.MapGet("/family/{room}", (string room, CancellationToken ct) => Board(room, null, ct));
app.MapPost("/family/{room}", (string room, Submission input, CancellationToken ct) => Board(room, input, ct));
photos.Map(app);
app.Run();

static bool IsId(string? value) =>
    value is { Length: 32 } && value.AsSpan().IndexOfAnyExcept("0123456789abcdef") < 0;

async Task<IResult> Board(string room, Submission? input, CancellationToken ct)
{
    if (!IsId(room)) return Results.BadRequest();
    if (input is not null &&
        (!IsId(input.Player) || string.IsNullOrWhiteSpace(input.Name) ||
         input.Name.Length > 20 || input.Name.Any(char.IsControl) ||
         input.Card is not ("ellezelles" or "flobecq" or "ogy" or "finale" or "junction" or "square" or "timetable" or "crossing")))
        return Results.BadRequest();

    var path = Path.Combine(directory, room + ".json");
    var gate = gates[(uint)room.GetHashCode() % gates.Length];
    await gate.WaitAsync(ct);
    try
    {
        List<Member> members = [];
        if (File.Exists(path))
        {
            await using var file = new FileStream(path, FileMode.Open, FileAccess.Read,
                FileShare.Read, 4096, FileOptions.Asynchronous | FileOptions.SequentialScan);
            members = await JsonSerializer.DeserializeAsync<List<Member>>(file, json, ct)
                ?? throw new InvalidDataException("Invalid family data");
        }

        if (input is not null)
        {
            var member = members.Find(m => m.Player == input.Player);
            if (member is null)
            {
                if (members.Count >= 64) return Results.Conflict();
                member = new(input.Player, input.Name.Trim(), []);
                members.Add(member);
            }

            // First contribution sets the display name. Repeating an award is a no-op.
            if (member.Cards.Add(input.Card))
            {
                var temp = path + ".tmp";
                try
                {
                    await using (var stream = File.Create(temp, 4096, FileOptions.Asynchronous))
                        await JsonSerializer.SerializeAsync(stream, members, json, ct);
                    File.Move(temp, path, overwrite: true);
                }
                finally
                {
                    // A phone can disconnect while a write is in flight.
                    if (File.Exists(temp)) File.Delete(temp);
                }
            }
        }

        return Results.Json(members.OrderByDescending(m => m.Cards.Count)
            .ThenBy(m => m.Name, StringComparer.OrdinalIgnoreCase)
            .ThenBy(m => m.Player, StringComparer.Ordinal));
    }
    finally { gate.Release(); }
}

record Submission(string Player, string Name, string Card);
record Member(string Player, string Name, HashSet<string> Cards);
