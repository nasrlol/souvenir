# Ride profiling

Start the web project with the HTTP launch profile. From the repository root, run `node tests/profile.cjs` with Playwright and its Chromium browser installed. The default destination is `http://localhost:5161/?ride=1`. Set `PROFILE_URL` to test another server. The script adds `ride=1` to bypass line selection. Set `PROFILE_MODE` to `worker` or `main` to run a single path.

The test opens a fresh browser context for each run at 390 × 844 CSS pixels and 2× density, with animation enabled. Set `PROFILE_DPR=1` for a lower pixel load. It starts at Ellezelles, rides to Flobecq, waits for an idle cab, then opens Explore and rotates the map. The second run blocks creation of the cab worker, exercising the local path on the same GPX track.

The cab renderer samples the GPX route at roughly 10 m intervals into an interleaved array of coordinates. It sends this array to the worker once. Only one frame request is outstanding at a time. When the main thread sends updates faster than the worker can finish, the renderer keeps the newest position for the next request. The fallback runs the same drawing code on the main thread. Explore draws its perspective map on the main thread in response to navigation, gestures and changes to the viewport or map data.

## Reading the metrics

- `readyMs` measures direct ride navigation to the first observed enabled location and travel controls. `clickToCabMs` measures the time from the travel click to the first cab draw.
- `density` is the emulated device pixel ratio. `sizes` lists the actual cab frame dimensions observed in order, accounting for an independent rendering resolution.
- `canvasFPS`, `p50Ms`, `p95Ms` and `gapsOver50ms` count a single canvas operation per frame. The worker draws a finished bitmap. The local renderer draws the sky at the start of each frame. Display refresh and GPU presentation time require separate device measurements.
- `mainThreadTaskMs` measures Chromium’s main-thread task duration over the ride or drag and its short settling period. This includes browser instrumentation and input dispatch. It excludes worker and GPU time.
- `heapBeforeMiB` and `heapAfterMiB` sample the page’s used JavaScript heap. They exclude worker heaps, WebAssembly linear memory and image buffers. Garbage collection can change either value during the run.
- For Explore, `clickToMapMs` ends at the first detailed draw with OpenStreetMap attribution. This includes any remaining map data load. The script drags horizontally across half the viewport in 18 steps. `dragFrames` counts detailed map draws and `dragSpanMs` spans the first to last of these draws. Event delivery and browser scheduling affect both measurements. `hiddenCabFrames` counts cab work during the drag and the following idle period.
- `idleFrames` and `idleMainThreadTaskMs` cover one second after arrival or after releasing the map. No Playwright page polling runs during either window.

Run multiple trials on the same machine and build when comparing changes. The test checks renderer selection, page errors, a sustained ride, map interaction, hidden cab activity and idle draws. Timing measurements are descriptive so contention from a busy machine does not turn a functional check into a flaky one. Profile a real phone separately for thermal throttling, battery and perceived motion.

## Station viewer

Run `node tests/history.cjs` to check lazy loading, keyboard controls, camera release, date changes, rendering after rotation and zoom, and idle draw counts. The test also disables WebGL to exercise the software panorama and return to photographs.

Each visit imports only the selected station model. The static scene uses one interleaved buffer and renders the sun depth map once. A drag schedules at most one draw per animation frame. A panorama uses one texture per date and clips each to the divider. Its software fallback caps the projection at 240,000 pixels and updates just the changed strip on a date swipe. Switching tabs or leaving the sheet cancels pending work and disposes the renderer.
