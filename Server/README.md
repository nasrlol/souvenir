# Family card collection and Time Shutter

This optional .NET 11 service keeps shared family card collections and a moderated photo archive. The game can run independently.

## Local development

Run from the repository root with the .NET 11 SDK.

```powershell
dotnet run --project Server/Family.csproj
```

The service defaults to `http://localhost:5162`. It allows browser requests from `http://localhost:5161` and `https://localhost:7013` by default, including in Development. Set `FamilyOrigin` to replace this list.

Run `./Server/Test-Family.ps1` in PowerShell 7.3 or later. This builds the Release configuration and tests family progress and the photo archive in a temporary folder on a separate port. It checks all eight cards, input validation, browser access, caching, ties, concurrent duplicate awards, room limits, isolation, persistence across restarts, image decoding, metadata removal, publication, reports and removal.

## Community photos

Time Shutter publishes photos immediately. Anyone can see the resized images, year, station and optional caption. Visitors can report photos privately. Reports leave the photo visible until the owner acts. The service sends no email alerts. Check the queue regularly.

On Valencia, run the following in PowerShell to open the report queue locally. The HTML contains thumbnails and report reasons. Keep it private and delete the copy after review.

```powershell
ssh valencia /srv/souvenir/photos reports > "$env:TEMP\souvenir-reports.html"
Start-Process "$env:TEMP\souvenir-reports.html"
```

Replace `PHOTO_ID` with the ID on the review sheet. Choose one action per photo.

- `ssh valencia /srv/souvenir/photos dismiss PHOTO_ID` clears the reports and keeps the photo.
- `ssh valencia /srv/souvenir/photos remove PHOTO_ID` deletes the photo, thumbnail, caption and associated reports.
- `ssh valencia /srv/souvenir/photos list` produces an HTML sheet for all photos, including those without reports.

These are local commands on the server. For other installations, set `PhotoData` to the same absolute directory as the service and run `dotnet Family.dll photos reports` or the equivalent action from the published API directory. The default database is `photos/photos.db` under `FamilyData`. Valencia uses `/var/lib/souvenir/photos` outside the web root and deployment directories. Include this database in private backups. There is no automatic expiry. The archive accepts up to 20,000 photos or 2 GiB of encoded images and thumbnails, whichever comes first.

Forward `/photos/` unchanged over HTTPS. Allow GET, POST and OPTIONS, set a 2,064 KiB request limit and rate-limit writes. Valencia allows six writes per minute per IP with short bursts. Leave the existing 2 KiB limit on `/family/`. The Android WebView origin `https://0.0.0.1` is allowed for photos alongside the configured website origins.

- `GET /photos/{station}?page=0` returns up to 24 items in year order, starting with the oldest, and a `more` flag. The four station IDs match the table below.
- `POST /photos/{station}` takes multipart fields `photo` (JPEG up to 2 MiB, each side 96–1920 pixels), `year` (1800 through the current year), `caption` (optional, 120 characters) and `consent=public`. The client resizes and the server decodes and re-encodes the image without embedded metadata. Success returns 201 with the new item. A duplicate at the same stop returns 409.
- `GET /photos/{station}/{id}` serves a JPEG. Append `/thumbnail` for the preview.
- `POST /photos/{station}/{id}/report` accepts JSON such as `{"reason":"privacy"}` and returns 204. Reasons are `privacy`, `rights`, `inappropriate`, `inaccurate` and `other`. Repeat reports update the timestamp for that reason. No reporter name or contact details are collected.

To run the Playwright test, start the web app on localhost port 5161. From the repository root in another terminal, launch the Release API using a disposable archive.

```powershell
$env:PhotoData = Join-Path $PWD 'bin/shutter-check/photos'
dotnet run --project Server/Family.csproj -c Release --no-launch-profile --urls http://localhost:5162
```

With Playwright and Chromium installed, run `node tests/shutter-photos.cjs` from the repository root in a third terminal. It publishes and removes a test photo locally.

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
