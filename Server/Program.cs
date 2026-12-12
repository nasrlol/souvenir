using System.Text.Json;

var builder = WebApplication.CreateBuilder(args);
if (string.IsNullOrEmpty(builder.Configuration["urls"]))
    builder.WebHost.UseUrls("http://localhost:5162");

// Keep room secrets out of the default request logs.
builder.Logging.AddFilter("Microsoft.AspNetCore.Hosting.Diagnostics", LogLevel.Warning);
builder.WebHost.ConfigureKestrel(options => options.Limits.MaxRequestBodySize = 2048);
builder.Services.AddCors(options => options.AddDefaultPolicy(policy =>
{
    var origin = builder.Configuration["FamilyOrigin"];
    if (!string.IsNullOrWhiteSpace(origin)) policy.WithOrigins(origin.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries));
    else if (builder.Environment.IsDevelopment()) policy.AllowAnyOrigin();
    else policy.WithOrigins("http://localhost:5161", "https://localhost:7013");
    policy.WithMethods("GET", "POST").WithHeaders("Content-Type");
}));

var app = builder.Build();
var directory = Path.GetFullPath(builder.Configuration["FamilyData"] ?? "data", app.Environment.ContentRootPath);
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
app.Run();

static bool IsId(string? value) =>
    value is { Length: 32 } && value.AsSpan().IndexOfAnyExcept("0123456789abcdef") < 0;

async Task<IResult> Board(string room, Submission? input, CancellationToken ct)
{
    if (!IsId(room)) return Results.BadRequest();
    if (input is not null &&
        (!IsId(input.Player) || string.IsNullOrWhiteSpace(input.Name) ||
         input.Name.Length > 20 || input.Name.Any(char.IsControl) ||
         input.Card is not ("ellezelles" or "flobecq" or "ogy" or "finale")))
        return Results.BadRequest();

    var path = Path.Combine(directory, room + ".json");
    var gate = gates[(uint)room.GetHashCode() % gates.Length];
    await gate.WaitAsync(ct);
    try
    {
        List<Member> members = [];
        if (File.Exists(path))
        {
            await using var file = File.OpenRead(path);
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
                await using (var stream = File.Create(temp))
                    await JsonSerializer.SerializeAsync(stream, members, json, ct);
                File.Move(temp, path, overwrite: true);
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
