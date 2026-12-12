# Family card collection

This optional .NET 11 service keeps a small shared card collection for families. The game can run independently.

## Local development

Run from the repository root with the .NET 11 SDK.

```powershell
dotnet run --project Server/Family.csproj
```

The service defaults to `http://localhost:5162`. It allows browser requests from `http://localhost:5161` and `https://localhost:7013` by default, including in Development. Set `FamilyOrigin` to replace this list.

Run `./Server/Test-Family.ps1` in PowerShell 7.3 or later. This builds the Release configuration and runs tests in a temporary folder on a separate port. It checks all eight cards, input validation, browser access, caching, ties, concurrent duplicate awards, room limits, isolation and persistence across restarts.

## Client contract

Generate a room code and player ID independently from 16 cryptographically random bytes each, encoded as 32 lowercase hexadecimal characters. Share the room code only with participants. Keep the player ID stable across sessions.

On localhost and same-origin HTTPS deployments, the game can share an invitation ending in `#family=<room-code>`. The client removes the fragment from the address bar and prompts the recipient to join before syncing. A link contains no server address or player ID. For a separate API host, enter the HTTPS address and code manually.

- `GET /family/{room}` returns an empty array for an unknown valid room.
- `POST /family/{room}` accepts JSON such as `{"player":"6701c4d3023a42bbac6e41cb8e77634a","name":"Zoé","card":"ogy"}`.
- Each player appears on the shared board after their first award. That award fixes the nickname for this room and player ID. Names must be nonblank and contain at most 20 UTF-16 code units with no control characters.
- Each of the eight card IDs below counts once per player. Retrying an award leaves the score unchanged.
- Both endpoints return an array such as `[{"player":"6701c4d3023a42bbac6e41cb8e77634a","name":"Zoé","cards":["ogy"]}]`. Sort order is descending unique card count, then nickname and player ID. Display equal ranks for equal counts.
- Invalid values return 400, exceeding 64 members returns 409, and requests over 2 KiB can return 413. Send JSON with `Content-Type: application/json`.

| Stop | Station puzzle | Additional cards |
|---|---|---|
| Ellezelles | `ellezelles` | `junction` |
| Flobecq | `flobecq` | `square` |
| Ogy | `ogy` | `timetable`, `finale` |
| Lessines | — | `crossing` |

## HTTPS and phones

Publish with `dotnet publish Server/Family.csproj -c Release`. Run one process behind an HTTPS reverse proxy with a publicly trusted certificate. Forward the `/family/` path unchanged, including OPTIONS preflights. Keep the loopback listener private. On a phone, localhost addresses the phone itself. Use the public HTTPS address in the game client. Same-origin hosting avoids cross-origin configuration.

For a separate frontend or embedded browser, set `FamilyOrigin` to an exact comma-separated list of trusted origins with schemes and ports and no trailing slashes. For example, use `https://game.example.org,capacitor://localhost,https://localhost` only if those are your actual origins. Check the Origin header sent by your WebView. A native HTTP client outside a browser usually bypasses CORS. CORS does not authenticate callers.

Set `FamilyData` to a private, persistent directory outside the web root. The default is the ignored `Server/data/` when run from the project. One JSON file per room is replaced atomically. In-process locks protect concurrent updates. Avoid sharing the directory between processes or replicas.

## Privacy and limits

Anyone with the room link can read player IDs and nicknames and submit cards for any member. Scores rely on family trust. Use nicknames and avoid sensitive information. The API saves no coordinates. Room IDs appear in request paths, so redact paths in access logs and avoid link analytics. No expiry runs automatically. Stop the service and delete the relevant room file to erase its collection. Set a retention period and arrange cleanup, access controls, disk quotas and rate limiting at the hosting layer before public deployment.
