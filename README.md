# Lignes du Souvenir

Run `dotnet run --launch-profile http` from the repository root with .NET 11. Open http://localhost:5161. On a physical phone use HTTPS for browser location permission.

- Tap **Locate me** to follow the trail. Location stays on the device. Manual travel and puzzle access work away from the trail.
- Tap **Route map** to select a station. The cab follows the supplied RAVeL GPX. The scenery is illustrative. Lessines denotes the end of the GPX, north of the railway station.
- **Hear Gaston** uses device narration. Portraits in `wwwroot/gaston` are transparent 480 × 600 renders of the four poses in `Character-Designs/gaston_n1_3d.blend`.
- Complete Ellezelles, Flobecq and Ogy in any order. Rebuild the final postcard at Ogy. Each puzzle awards one unique card.
- Open **Family** to change players and compare scores on this device. Switching players restores their completed puzzles. A new player starts with an empty collection.
- For multiple phones see [the family service](Server/README.md). Enter the same HTTPS server and family code on each device. Open or refresh the album to fetch the latest standings. Shared names are fixed at the first award in a room. Use nicknames. This service assumes trusted participants.
- The [Android app](Mobile/) shares Razor pages, puzzles, GPS matching and assets with the web client.

## Verification

Run the optional family service and the web project locally. With Playwright and its Chromium browser installed, run `node tests/journey.cjs`. The smoke test uses an isolated browser context and creates a test family on the local service. It exercises GPS, the station components, keyboard puzzle completion, profiles, duplicate awards, ties and the finale.

## Rendering

The shared streaming GPX reader discards adjacent duplicates and packs positions and trail distances for one binary transfer to the renderer. The nearest-segment calculation tests four segments at a time with Vector128. The mobile cab uses a fixed-distance route table, cached landscape and sprite atlas. A worker renders to OffscreenCanvas where supported, keeping at most one frame in flight. Other browsers draw on the main thread. The ride requests frames only while moving. Respect reduced motion by skipping travel animation.
