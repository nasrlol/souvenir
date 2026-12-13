# Les lignes du souvenir

Ride Line 87 through Belgium’s Pays des Collines and collect postcards together, from home or on the trail.

## Start the game

Run the Blazor WebAssembly app from the repository root with the .NET 11 SDK.

```powershell
dotnet run --launch-profile http
```

Open the line picker in [French](http://localhost:5161/) or [English](http://localhost:5161/?lang=en). Choose **L87**, pick a direction and starting station, then tap **Board at**. The four other lines offer RAVeL route guides.

| Try it locally | What opens |
| --- | --- |
| [Cab at Ogy](http://localhost:5161/?ride=1&station=ogy&lang=en) | The first-person ride, skipping the picker |
| [Manual driving](http://localhost:5161/?demo=1&lang=en) | A 24× simulation with speed controls, brakes and automatic station stops |
| [Ellezelles across the years](http://localhost:5161/?view=street&station=ellezelles&lang=en) | The historic postcard, two recent views of the track bed and the 2020 street side |
| [Flobecq in 360°](http://localhost:5161/?view=360&station=flobecq&lang=en) | Pan the crossing and slide between December 2024 and April 2025 |
| [Ogy in 3D](http://localhost:5161/?view=3d&station=ogy&lang=en) | Orbit the reconstruction, zoom and look from the street side |
| [Gaston at Flobecq](http://localhost:5161/?view=gaston&station=flobecq&lang=en) | Turn around Gaston, hear his story or look down the track through his eyes |
| [Flobecq archive](http://localhost:5161/parcours-historique?station=flobecq) | Postcards and station history |

With `ride=1` or `demo=1`, set `station` to `ellezelles`, `flobecq`, `ogy` or `lessines`. Use `lang=fr` to restore French.

## Explore and collect

- Jump between stops on **Route map**, rotate and zoom in **Explore**, or follow the 13.2 km [GPX trail](wwwroot/trails/trails.gpx) with **Locate me**. The illustrated cab ride follows the modern RAVeL to the N42 north of Lessines station. Check [route notes and detours](docs/history.md) before visiting.
- Tap Gaston’s portrait for a story in French or English. His voice is synthetic. At Ellezelles, Flobecq and Ogy, tap **Gaston 3D** during playback to enter the platform without interrupting him. Choose **Station**, **Gaston 3D** or **His view**. Tap the corners icon to change the size of the view. At the N42, he appears in the cab window.
- Use **Train sounds** to hear the engine pull away, coast and brake. The exhaust follows the speedometer even in the accelerated demo.
- Tap **Stop & ask Gaston** on a ride, or **Ask Gaston** at a station or in manual mode. The nearest of [ten local stories](docs/trail-questions.md) opens first. Try the **Family quiz** or a **Puzzle** based on the postcards. Returning resumes the automatic ride. In manual mode, choose a speed to depart again.
- A film suggestion appears when you reach Flobecq or Ogy. Tap the preview to watch, or dismiss it for this visit. With GPS, the suggestion appears within about 100 m of the stop on the trail. The regional montage stays in **Films**.
- Use **Compare** to slide from railway postcards to recent photos where the location can be verified. Select dates to see other pairs. **360°** opens panoramas at Ellezelles and Flobecq. **3D station** opens a reconstruction at Ellezelles, Flobecq or Ogy. Drag to turn, pinch to zoom, or use the arrow keys, +, − and Home. See [photo credits and reconstruction notes](docs/history.md#street-photos-and-panoramas).
- Open **Time shutter** at any of the four stops. Align the postcard by eye and slide it across the camera view. Lessines starts with the blue gateway photograph. **Use photo** compares a file privately. GPS stays on the device.
- In **Community photos**, choose a dated view, then use it as the past image or compare it with the one already on screen. To contribute, tap **Add a photo**, **Share this photo** after selecting a file, or **Share this view** while using the camera. Check the preview, enter the year, optionally describe the scene and confirm you can share it. **Publish photo** sends a resized copy and makes it public immediately, in year order at that stop. Use **Report photo** to flag a problem privately.
- Fill the **Stamp book** with eight stamps. Solve the three station puzzles in any order, assemble their fragments in the Ogy finale and finish one extra challenge at each of the four stops.

## Play together

One phone needs no backend. Open **Family**, add nicknames and tap **Pass to** between turns. Each player keeps a separate local collection. The leaderboard counts distinct postcards and gives tied players the same rank.

For multiple devices or community photos, start the [optional family and photo API](Server/README.md) in a second terminal.

```powershell
dotnet run --project Server/Family.csproj
```

Open **Family → Play across phones → Create a family**. With the default server, **Share invitation** generates a link ending in `#family=<room-code>`. Share it privately. Accepting an invitation syncs this device’s nicknames and collected cards with the room.

The local API uses port 5162. Localhost links work on the same computer. For phones, host the game and API over HTTPS. For a separate API host, enter its address and family code on each device.

The photo archive uses the website’s own server even if you connect to a different family server. See [photo storage and moderation](Server/README.md#community-photos) for instructions on checking reports and removing photos.

## Mobile

Add the web app to your home screen in a supported browser. It needs a connection and HTTPS for phone GPS and camera access. The [Android project](Mobile/README.md) shares the game code and bundles the media. Build the APK with .NET MAUI and the Android SDK. No APK is included.

## Checks and performance

Run the [route check](tests/RouteCheck/README.md), API tests and phone adapter tests independently with .NET 11, PowerShell 7.3+ and Node.js 22.16+.

```powershell
dotnet run -c Release --project tests/RouteCheck
./Server/Test-Family.ps1
node --test Mobile/tests/phone.cjs
```

With the web app running, use Playwright and Chromium for the browser checks. The full journey also needs the local API and creates a test family.

```powershell
node tests/driving.cjs
node tests/arrivals.cjs
node tests/history.cjs
node tests/conductor.cjs
node tests/activities.cjs
node tests/rail-sound.cjs
node tests/journey.cjs
node tests/profile.cjs
```

GPS matching checks four trail segments at once with SIMD. The cab renderer keeps one frame in flight. See the [profiling guide](docs/performance.md) to compare worker and main-thread rendering and check idle activity.
