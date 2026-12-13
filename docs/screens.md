# Where each screen lives

Navigation guide for Les lignes du souvenir, as of Sunday 2026-12-13. Living version: [Claude Doc](https://claude.ai/artifact/8qfVyyT3Wc5CUhnAnriSLh).

## Quick start

Almost every screen lives inside one page, `Pages/Home.razor` (route `/`): it swaps overlays ("panels") instead of changing the URL. Only three real routes exist: `/`, `/parcours-historique` and `/puzzles`.

- **Branches:** `main` and `Map-rework` were identical on Sunday 08:12. The MapLibre map tracker is on branch `claude/project-thread-elqe0o` (not merged yet). This guide follows that branch; on `main` the default ride view is still the cab view.
- **Run:** `dotnet run --launch-profile http` in the repo root, then open http://localhost:5161/ (French) or http://localhost:5161/?lang=en. Optional family and photo API: `dotnet run --project Server/Family.csproj` (port 5162).
- **Where things are:** pages in `Pages/`, screens and overlays in `Components/`, station puzzles in `Puzzles/`, data and texts in `Services/`, JS modules in `wwwroot/js/`, styles in `wwwroot/css/`, trail data in `wwwroot/trails/`.
- **How a panel opens:** `Pages/Home.razor.cs` holds `enum Panel { Ride, Lines, Shutter, History, Book, Notes, Films, Puzzle, Bonus, Finale, Questions }`. Buttons call `Show(Panel.X)`; the `@switch (panel)` at the top of `Home.razor` renders the matching component. To find who opens a screen, search for `Panel.X`.
- **Station index:** 0 Ellezelles, 1 Flobecq, 2 Ogy, 3 Lessines (`Services/Station.cs`). Many conditions use these numbers, for example `stop == 2` is Ogy.

### Demo shortcuts (URL parameters on `/`)

On `main`, **Compare → Photos** offers **Live camera** and **Try demo**. The station cutouts and rail guides use `js/history/photo-match.js` and `js/history/station-cutouts.js`. Older `view=360` links open Photos. At Ellezelles, the extra stamp is under **History → Punch the tickets**. The ride’s EN/FR button switches the interface and Gaston’s narration together.

| URL | Opens |
| --- | --- |
| `/?lang=en` | Welcome and line picker in English (`lang=fr` for French) |
| `/?ride=1&station=ogy&lang=en` | Skips the picker, straight onto the ride at Ogy |
| `/?demo=1&lang=en` | Manual driving demo (24x speed, brakes, auto stops) |
| `/?view=street&station=ellezelles` | Station views: Compare photos |
| `/?view=street&station=flobecq` | Station square photos and camera-free alignment demo on `main` |
| `/?view=3d&station=ogy` | Station views: 3D station |
| `/?view=gaston&station=flobecq` | Station views: Gaston 3D |
| `/parcours-historique?station=flobecq` | Station archive page |
| `/puzzles` | Puzzle test harness (developer page) |

`station` accepts `ellezelles`, `flobecq`, `ogy` or `lessines`. These are read in `OnInitialized()` of `Pages/Home.razor.cs`.

## How screens connect

```mermaid
flowchart TD
    W[Welcome] --> LP[Line picker] --> LD[L87 detail]
    LD -- Board at --> R[Ride screen<br/>Home.razor: map, cab, explore]
    U[URL shortcuts<br/>ride, demo, view] --> R
    R --> O[Overlays: Ask Gaston, Compare/360/3D, Time shutter,<br/>History, Films, Stamp book, Family]
    O -- close --> R
    R -- station card --> P[Station puzzle] --> RB[Reward bar: fragment, next stop]
    R -- station card --> B[Bonus challenge]
    R -- at Ogy with 3 fragments --> F[Finale]
    RB -- Ride to next --> R
    F --> RB
    B -- Back to train --> R
```

## Screens by area

"Main author" is who made the most commits on that file in git, not an agreed owner. Fix it if the team split is different.

### Start and choosing a line

| Screen | Route / state | File | JS module | How you get there | Main author |
| --- | --- | --- | --- | --- | --- |
| Welcome ("Board the L87") | `/`, `Panel.Lines`, not boarded | `Components/LinePicker.razor` (+ `.razor.cs`) | `js/boarding.js`, `js/player.js` | First screen on `/` without `ride`, `demo` or `view` | nasr |
| Line picker ("Your line?") | `Panel.Lines` | `Components/LinePicker.razor` | `js/boarding.js` | Welcome > Choose a line; on the ride: Lines in the dock or the logo in the header | nasr |
| Line detail (direction, start station, Board) | `Panel.Lines` (line opened) | `Components/LinePicker.razor` | `js/boarding.js` | Line picker > tap L87 card | nasr |
| RAVeL route guide (other 4 lines) | `Panel.Lines` (line opened) | `Components/LinePicker.razor` | none | Line picker > tap a non-L87 card | nasr |

### The ride (main game screen)

| Screen | Route / state | File | JS module | How you get there | Main author |
| --- | --- | --- | --- | --- | --- |
| Ride screen: map, station card, Gaston story, dock | `/`, `Panel.Ride` | `Pages/Home.razor` + `Home.razor.cs` | `js/journey.js` (loads the views below) | Line detail > Board at; or `?ride=1` | nasr |
| Map tracker (new, default view) | ride, `view = "map"` | `Components/TrailMap.razor` (`#realmap`) | `js/realmap.js` + `js/map-stations.js`, `lib/maplibre/` | Default view on the ride (map branch only) | Jelle |
| Cab view (first person) | ride, `view = "cab"` | `Components/TrailMap.razor` (`#cab`) | `js/cab-renderer.js`, `js/locomotive.js`, `js/rail-sound.js` | Ride > Cab view button (default view on `main`) | nasr |
| Explore (rotate and zoom nearby stops) | ride, `view = "explore"` | `Components/TrailMap.razor` (`#explore`) | `js/explore.js` | Ride > Explore button | nasr |
| Illustrated route map (old) | ride, `view = "overview"` | `Components/TrailMap.razor` (`#rail`) | `js/atlas.js` | No button on the map branch; "Route map" on `main` | nasr |
| Gaston on stage (portrait, cab window) | always on the ride | `Components/ConductorStage.razor` | `js/conductor.js` (loaded by `js/voice.js`) | Ride > tap Gaston's portrait (Listen) | nasr |
| Manual driving demo | `?demo=1` | `Components/DriverPanel.razor` | `js/driver.js`, `js/render-worker.js`, `js/scenery.js`, `js/lineside.js`, `js/cab.js` | Dock > Drive; Line detail > Manual driving | nasr |
| Film suggestion card | ride, at Flobecq or Ogy | `Pages/Home.razor` (`.film-suggestion`) | none | Appears on arrival (or within ~100 m with GPS) | nasr |
| Pass the phone bar | ride, 2+ players | `Pages/Home.razor` (`.turn`) | `js/player.js` | Shows when Family has 2+ players | nasr |

### Overlays opened from the ride

| Screen | Route / state | File | JS module | How you get there | Main author |
| --- | --- | --- | --- | --- | --- |
| Ask Gaston / Family quiz / Puzzle | `Panel.Questions` | `Components/TrailConversation.razor`, `Components/TrailPuzzle.razor` | none (texts in `Services/TrailQuestions.cs`) | Ride > Stop & ask Gaston, or Ask Gaston on the station card | nasr |
| Station views: Compare, 360, 3D station, Gaston 3D | `Panel.History` (`StationHistory.Mode`) | `Components/StationHistory.razor` (+ `.razor.cs`) | `js/history/viewer.js` (+ `panorama.js`, `station.js`, `guide.js`, per-station files) | Ride > Compare or 3D station; `?view=street/360/3d/gaston` | nasr |
| Time shutter (camera then and now) | `Panel.Shutter` | `Components/TimeShutter.razor` | `js/shutter.js` | Ride > camera icon; Station views > Time shutter | nasr |
| Community photos (inside Time shutter) | `Panel.Shutter` | `Components/ShutterArchive.razor` | `js/shutter-photos.js`, API in `Server/PhotoArchive.cs` | Time shutter > Community photos | nasr |
| History and sources | `Panel.Notes` | `Components/HistoryNotes.razor`, `Components/ArchiveGallery.razor` | none | Dock > History; tap the postcard on the station card | nasr |
| Films | `Panel.Films` | `Components/StationFilms.razor` | none (data in `Services/StationFilm.cs`) | Dock > Films; tap the film suggestion | nasr |
| Stamp book (album, 8 stamps, index) | `Panel.Book` | `Components/StampBook.razor` | `js/family.js` | Header > Stamp book | nasr |
| Family (players, leaderboard, across phones) | overlay, always mounted | `Components/FamilyBoard.razor` (+ `.razor.cs`) | `js/family.js`, `js/player.js`, API in `Server/Program.cs` | Dock > Family; Line detail > Play together | nasr |

### Games and rewards

| Screen | Route / state | File | JS module | How you get there | Main author |
| --- | --- | --- | --- | --- | --- |
| Ellezelles puzzle ("Discover") | `Panel.Puzzle`, stop 0 | `Puzzles/EllezellesPuzzle.razor` | `puzzles/puzzles.js` via `Puzzles/Components/PuzzleJs.cs` | Station card > Play puzzle | Semanu, nasr |
| Flobecq puzzle ("Explore") | `Panel.Puzzle`, stop 1 | `Puzzles/FlobecqPuzzle.razor` | `puzzles/puzzles.js` | Station card > Play puzzle | Semanu, nasr |
| Ogy puzzle ("Remember") | `Panel.Puzzle`, stop 2 | `Puzzles/OgyPuzzle.razor` | `puzzles/puzzles.js` | Station card > Play puzzle | Semanu, nasr |
| Finale: assemble the 3 fragments | `Panel.Finale` | `Puzzles/FinalePuzzle.razor` | `puzzles/puzzles.js` | At Ogy with 3 fragments > Play finale | Semanu, nasr |
| Bonus challenge per stop (stamp) | `Panel.Bonus` | `Components/ArchivePuzzle.razor` | none | Station card > last button (main button at Lessines) | nasr |
| Reward bar (Ride to next, Pass to, Ogy film) | after a puzzle | `Pages/Home.razor` (`.reward`) | none | Finish a puzzle or the finale | nasr |

### Other pages

| Screen | Route | File | JS module | How you get there | Main author |
| --- | --- | --- | --- | --- | --- |
| Station archive (postcards, then and now, films, notes) | `/parcours-historique?station=` | `Pages/ParcoursHistorique.razor` | `js/shutter.js` via `TimeShutter` | Direct URL only, no button in the app | Sebastien (first version), nasr |
| Puzzle test harness | `/puzzles` | `Pages/PuzzlesPreview.razor` | `puzzles/puzzles.js` | Direct URL only (developer tool) | Semanu |
| Android shell | MAUI app | `Mobile/MobileShell.razor` | `Mobile/wwwroot/phone.js` | Android build only, wraps the same game | nasr |

## Shared code behind the screens

| What | Where | Used by |
| --- | --- | --- |
| Stations, names, postcards, Gaston stories | `Services/Station.cs`, `Services/StationViews.cs` | Ride, station card, Station views |
| Lines on the picker (L87 + 4 RAVeL lines) | `Services/RailLine.cs`, `wwwroot/css/lines.css` | Line picker |
| Trail geometry | `wwwroot/trails/trails.gpx` (parsed by `Services/GpxParser.cs`), `wwwroot/trails/l87.geojson` + `stops.json` (map branch) | Ride, map tracker, GPS |
| Films | `Services/StationFilm.cs`, `wwwroot/films/` | Films, film suggestion, finale |
| Ask Gaston texts and quiz | `Services/TrailQuestions.cs`, `docs/trail-questions.md` | Ask Gaston |
| Puzzle ids, texts, assets, logic | `Puzzles/Content/`, `Puzzles/Logic/`, `Puzzles/Components/` (see `Puzzles/README.md`) | All puzzles and finale |
| Gaston voice | `wwwroot/js/voice.js`, `wwwroot/voice/` (EN) and `wwwroot/voice/fr/` | Station card Listen, Station views |
| Language switch EN/FR | `Services/Language.cs` (`T("en","fr")`), `js/player.js` | Every screen |
| Saved progress (stamps, fragments, last stop, turns) | `js/player.js` (localStorage) | Home, Family, Stamp book |
| Icons | `Components/RailIcon.razor` | Buttons everywhere |
| Styles | `wwwroot/css/app.css` (ride and map) plus one file per screen: `stamps.css`, `shutter.css`, `history.css`, `films.css`, `family.css`, `trail-conversation.css`, `trail-puzzle.css`, `archive-puzzle.css` | |
| Backend (optional) | `Server/` (family rooms, community photos, port 5162) | Family across phones, Community photos |
| Browser tests | `tests/*.cjs` | |

## Mockup vs code

Of the 14 screens in the UX mockup, 5 exist in code, 7 exist in part and 2 are not built (remnant hunt, new wagon). The code runs L87 Ellezelles, Flobecq, Ogy, Lessines (4 stops, finale at Ogy); the mockup used 5 stops from Bassilly.

| Mockup screen | In code? | Where, or what is missing |
| --- | --- | --- |
| Board the train (Gaston intro + ticket punch) | Partly | Welcome in `LinePicker.razor`; no ticket punch animation |
| Train map | Yes | Map tracker, `realmap.js` (map branch); loco with Gaston as marker |
| Remnant hunt between stops | No | Nothing for photographing railway remnants |
| "Prochain arrêt" banner | Partly | "Ride to ..." button and arrival status; no banner |
| Arrival stop card | Yes | Station card (`article.story` in `Home.razor`) |
| Video + Gaston overlay | Partly | `StationFilms.razor` plays films; Gaston is not overlaid on the video |
| Riddle | Partly | Family quiz in `TrailConversation.razor` and bonus challenge in `ArchivePuzzle.razor` |
| Then and now ghost camera | Yes | `TimeShutter.razor` |
| Then and now result slider | Yes | Compare in `StationHistory.razor` |
| Reward sequence | Partly | `.reward` bar in `Home.razor` (fragment, next stop); no points or stamp animation |
| Map with new wagon | No | No wagons added to the train |
| Passport tabs (Stamps, Puzzle, Album, Shop) | Partly | `StampBook.razor` has album, stamps and index; no Shop, no points |
| Torn puzzle | Yes | `FinalePuzzle.razor` |
| Finale farewell | Partly | Finale plays the Ogy film; no Gaston farewell scene |
