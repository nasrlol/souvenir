# Puzzle subsystem — Lignes du Souvenir

Owner: Semanu. Scope: puzzle mechanics, interaction logic, validation, hints, temporary
markers, puzzle animations, completion events, fragment ids, the final combined puzzle and
image assembly. **Not** in scope: map/navigation, train movement, shutter/camera, video
playback, global UI/UX, characters, passport/reward presentation, Lessines.

Development preview: run the app and open **`/puzzles`** (simulated host: progress, event
log, "Give all fragments", "Host says already completed", reset).

## Journey

| Stop | Component | Mechanic | Reward |
|---|---|---|---|
| 1 · Ellezelles — *Discover* | `<EllezellesPuzzle>` | One clue at a time on the 1906 postcard: someone with a bicycle, then the station's name (an early find is accepted). Optional: the hidden postmark — still reachable from the reward ("Look again"). | `ellezelles.fragment` (left piece) |
| 2 · Flobecq — *Explore* | `<FlobecqPuzzle>` | A magnified detail with no written description: tap the postcard it comes from. 3 rounds from easy to close comparison (locomotive → trees → the hotel's lace-curtained window). Any postcard can be opened full size ("Look closer"). | `flobecq.fragment` (right piece) |
| 3 · Ogy — *Remember* | `<OgyPuzzle>` | Drag the light along the rails (visible through the mist) to bring the station into focus ("Hold to arrive" alternative), then: "everyone gets off — but the station isn't empty": spot someone who's still there (either person visible counts). | `ogy.fragment` (centre piece) |
| Finale at Ogy | `<FinalePuzzle>` | Spot the detail the three stations share near their roofs (round gable window) → rebuild the torn postcard → it becomes *Ogy. — Vue du chemin de fer*. | completion event |

## Integration contract (provisional — to confirm with the progression teammate)

```razor
<EllezellesPuzzle AlreadyCompleted="@done1" CollectedFragmentIds="@fragments" OnCompleted="HandleStop" OnReadyToContinue="ShowNextStop" />
<FlobecqPuzzle    AlreadyCompleted="@done2" CollectedFragmentIds="@fragments" OnCompleted="HandleStop" OnReadyToContinue="ShowNextStop" />
<OgyPuzzle        AlreadyCompleted="@done3" CollectedFragmentIds="@fragments" OnCompleted="HandleStop" OnReadyToContinue="ShowNextStop" />
<FinalePuzzle     CollectedFragmentIds="@fragments" AlreadyCompleted="@doneFinale" OnCompleted="HandleFinale" OnReadyToContinue="HandOver" />
```

Lifecycle of every puzzle — three distinct moments:

1. **Solved** → `OnCompleted` (record the fragment). Fires once, immediately for stops.
2. **Reward presented** → the puzzle shows its completion message and the torn-postcard collection
   (driven by `CollectedFragmentIds`: earlier pieces, the new piece, empty places). Cosmetic only.
3. **Ready to continue** → `OnReadyToContinue` (≈2 s later). **Show the host's next action only now**,
   so the player always has one clear next step. Restored progress raises it immediately.

`CollectedFragmentIds` and `OnReadyToContinue` are optional additions; the original contract is unchanged.

```csharp
public sealed record PuzzleCompletedArgs(string StopId, string PuzzleId, int Position, string FragmentId, bool AssistanceUsed);
public sealed record FinaleCompletedArgs(string PuzzleId, IReadOnlyList<string> FragmentIds, bool AssistanceUsed);
```

| | StopId | PuzzleId | Position | FragmentId |
|---|---|---|---|---|
| Ellezelles | `ellezelles` | `ellezelles.discover` | 1 | `ellezelles.fragment` |
| Flobecq | `flobecq` | `flobecq.explore` | 2 | `flobecq.fragment` |
| Ogy | `ogy` | `ogy.remember` | 3 | `ogy.fragment` |
| Finale | — | `line.finale` | — | all three |

- **Fires once, on success only.** Each component guards itself; the host should still
  de-duplicate by `FragmentId`. There is no failure state.
- **Stops report immediately** when solved; the fragment animation that follows is cosmetic,
  so an interrupted animation can't lose or duplicate a reward.
- **The finale reports when its reveal ends** (~3 s after the last piece). If the component is
  removed mid-reveal, it reports during disposal instead (once).
- `AlreadyCompleted` = progress restored by the host: the component shows its completed state
  and never raises the event. (Echoing a just-raised completion back is safe.)
- The finale only opens when `CollectedFragmentIds` contains all three ids; otherwise it shows
  which pieces are missing.
- `AssistanceUsed` is true if the player **requested any hint**, used "Show me the answer", or
  continued past a missing image. Waiting, wrong attempts and the accessible alternatives
  ("Hold to arrive", tap-to-place, keyboard) never count as assistance.

### Hints (player-controlled)
Nothing is revealed automatically — no timed highlights, no dimming of wrong choices. Each stop
and both finale steps have a "Need a hint?" button: 1st tap = subtle clue, 2nd = more specific
clue, 3rd = a brief highlight of the area (fades by itself; can be replayed), after which
"Show me the answer" is offered. After ~30 s without activity or 3 wrong attempts the button only
glows gently as a suggestion. Hints restart for each new goal.
- After `FinaleCompletedArgs`, the main app owns what happens next: cinematic reward, reward
  presentation, Lessines teaser.

### Replays and reopening — host responsibilities (important for the finale)
`OnReadyToContinue` behaviour is **unchanged** from v1: it fires once per component instance —
after the reward presentation for a fresh completion, or immediately when the host restores a
completed puzzle (`AlreadyCompleted = true`). Because a reopened finale therefore signals "ready"
again, the **host** must make sure the cinematic and rewards happen only once:

1. Pass your **own** completion state back as `AlreadyCompleted` — for the finale too. A completed
   puzzle then reopens in its restored state and never raises `OnCompleted` again. (Without it, a
   reopened finale is a brand-new game and reports a new completion — the duplicate event seen in
   the independent test came from the preview host not doing this; the preview is now fixed.)
2. Start the cinematic (Ogy video → Lessines teaser) **once per journey**, e.g. only if the finale
   was completed in this session and the cinematic hasn't played yet.
3. Keep de-duplicating rewards by `FragmentId` as a second safeguard.

```csharp
bool finaleDone;             // persisted with the journey
bool cinematicPlayed;        // persisted with the journey

bool completedThisVisit;     // reset on each entry to the finale
void HandleFinale(FinaleCompletedArgs args)
{
    completedThisVisit = !finaleDone;
    finaleDone = true;
}

void HandOver()              // FinalePuzzle.OnReadyToContinue
{
    // Keep the postcard mounted while the player reads the closing text.
    if (completedThisVisit && !cinematicPlayed) OfferCinematic(PlayOnce);
    else ShowJourneyNavigation();
}

void PlayOnce()              // host rechecks at playback time
{
    if (completedThisVisit && finaleDone && !cinematicPlayed)
    {
        cinematicPlayed = true;
        StartOgyCinematic();             // after the recognition moment, then Lessines teaser
    }
    else ShowJourneyNavigation();        // reopened / restored: no second cinematic or reward
}
```
```razor
<FinalePuzzle CollectedFragmentIds="@fragments" AlreadyCompleted="@finaleDone"
              OnCompleted="HandleFinale" OnReadyToContinue="HandOver" />
```

### Scrolling and focus (works inside your own scroll containers)
Mount the active component in a visible, laid-out container. On entry (including restored
progress) the puzzle checks its header once after rendering and focuses the title.
Keep the host from restoring the previous stop’s offset or taking focus afterwards.
If the host caches hidden panels, mount the puzzle when its panel becomes visible, e.g.
`@if (activeStop == "ogy") { <OgyPuzzle ... /> }` with the parameters above.
The host owns scrolling during any later panel animation.

During play only two events reposition the view. Inactivity and wrong answers never do.
1. **A requested visual hint** ("Show me where"): if the highlighted area isn't comfortably
   visible — including under sticky/fixed bars such as your app header — it is scrolled into view
   first (nearest scrollable ancestor or the page), then the highlight starts.
2. **A new stage** (next clue, next round, reveal → question, assembly, reward, restored postcard):
   if the new objective isn't in a comfortable position it is brought to the top of the visible
   area, and keyboard focus moves to it (`preventScroll`, so no extra jump).
Both respect `prefers-reduced-motion` (instant instead of smooth).

Zoom uses native scrolling. Reopening the same enlarged photograph resumes its last
view. After a keyboard placement, focus moves to a remaining fragment.

### Note for the video teammate (Ogy video)
`OnReadyToContinue` means the host may offer the next action. Keep the restored
postcard, earlier photograph and recognition text visible long enough to read before
switching to video. The example above uses a host-controlled continuation. Restored
readiness can fire immediately on every reopening. Only a fresh completion should
offer playback, and the host must persist the once-per-journey guard before starting it.
Align the station and horizon with the opening shot where possible.

The finale ends on `ogy-1-vue-du-chemin-de-fer.jpg`, which is the same viewpoint as the opening
of `resources/ai-renders/ogy-720p.mov` (station, telegraph pole, grazing sheep). Verified frame
by frame: the video **fades in from black over ~1 s**, is **black-and-white and 16:9**; the
postcard is sepia with its caption. A crossfade from the still into the video at ~1.0 s should
read as the postcard coming to life. The puzzle leaves the assembled postcard on screen (no
auto-dismiss) so the host can crossfade.

## Historical integrity

Only the seven supplied photographs are used (copied byte-for-byte from `resources/postcards/`
into `wwwroot/puzzles/img/`). Nothing is generated; files are never altered. Display-only
effects: CSS crops/clips (torn pieces, magnifier), blur for the Ogy "mist", and on the finale
board the dealer watermark strip along the bottom edge is cropped out of view.

| Player-facing statement | Basis |
|---|---|
| Captions ("Ellezelles. — La Gare.", "Ogy. — Tout le monde descend.", …) | Printed on the cards |
| Postmark "26 November 1906" (Ellezelles) | Legible postmark: *ELLEZELLES 26 NOVE 14-15 1906* |
| Cyclist on the tracks, name sign, Hôtel National + restaurant sign, locomotive at the platform, tall trees, sheep | Direct visual observations |
| Ogy: someone in a dark coat and cap on the platform; someone below the "OGY" name sign | Direct visual observations (checked at full resolution) |
| Ellezelles: several other people standing on the tracks facing the camera; the caption printed in red | Direct visual observations |
| Flobecq: a child holding a hoop (locomotive card); the same Hôtel National on two cards from different viewpoints | Direct visual observations (hotel name legible on both) |
| "More than a century ago" (1906 postmark) | Arithmetic from the legible postmark |
| The three stations share a round window high in the gable | Visual observation on all three cards (no claim about *why*) |
| "Everyone gets off" | Translation of the printed caption — **not** a claim that Ogy was the terminus |
| The torn postcard collected along the walk | **Fictional game device** |

**To verify with Olivier before claiming anything more:**
1. Was Ogy actually the end of the line, or is *Tout le monde descend* a period joke caption?
2. Were the three stations built to a standard design (would explain the shared window)?
3. The 8 June 1882 inauguration poster (Flobecq) — which line/villages it covers. It is
   **excluded** from the puzzle subsystem.

## Code layout

```
Puzzles/
  Contracts/   PuzzleCompletedArgs, FinaleCompletedArgs
  Content/     PuzzleIds (stable ids), PuzzleAssets (images + calibrated regions), PuzzleText (all wording)
  Logic/       Pure, testable state machines: DiscoveryState, MatchRoundsState, TrackRevealState,
               CommonThreadState, AssemblyState, HintLadder, CompletionGuard, TornPanorama, MistGeometry
  Model/       NormRect / NormPoint (normalised 0..1 image coordinates)
  Components/  PuzzleFrame (CSS custom properties), PhotoSurface, TornPieceView, FragmentCollection, HintBar, base class
  *.razor      The four puzzles
Pages/PuzzlesPreview.razor   /puzzles development harness (removable)
wwwroot/puzzles/puzzles.js   Pointer Events helpers (tap, rail tracking, drag, FLIP), loaded on demand
wwwroot/puzzles/img/         The seven approved photographs
```

- Text lives in `PuzzleText` (English + original French captions) for later localisation.
- Styling is scoped CSS. Puzzle visual properties are CSS custom properties on `.pz-frame`
  (`PuzzleFrame.razor.css`) — placeholders until the UI/UX teammate's design tokens exist.
- `PuzzleFrame` loads the scoped-CSS bundle through `<HeadContent>`, so `index.html` is untouched.
- Input: Pointer Events only (mouse, touch, pen), `touch-action` set on drag surfaces, no HTML5
  drag-and-drop. Alternatives: tap-to-place, keyboard (Tab/Enter/Space), "Hold to arrive",
  invisible keyboard targets on photographs, `prefers-reduced-motion` respected.

## Changelog

### v2 — `fix(puzzles): resolve hint interaction crash and refine mobile gameplay`
No breaking changes: the four puzzle components' parameters, `PuzzleCompletedArgs`,
`FinaleCompletedArgs`, `OnReadyToContinue` behaviour and fragment ids are unchanged.

**Fixes**
- **Crash (present in v1 `3aad615`):** tapping an object while its requested hint highlight was
  still showing gave two sibling elements the same render key and stopped the app ("An unhandled
  error has occurred"). Fixed with separate key spaces; regression-tested on every puzzle.
- A hint highlight is cancelled whenever the objective changes, so it can never carry over to (and
  give away) the next clue, round, person or piece.
- Requested visual hints are brought into view before they start (they could appear off-screen on
  phones); stage changes bring the new objective into view and move keyboard focus to it.
- Reward messages follow the pieces actually collected, in any order (Ogy no longer says "the last
  piece" when only two of three are recovered).
- Ellezelles: the men standing next to the cyclist no longer count as the cyclist.
- Preview host: reopening a completed finale is restored, not replayed; cinematic once per journey.

**Gameplay refinements**
- Ellezelles: clearer clues; observations point out a second real detail; the optional 1906
  postmark stays reachable after the reward ("Look again"); optional "Look closer" zoom.
- Flobecq: rounds go from easy to close comparison (locomotive → trees → a text-free crop of the
  Hôtel National's window); two-column table on phones with the magnifier and hint control pinned;
  any postcard can be opened full size ("Look closer").
- Ogy: rails visible through the mist before dragging; new instruction; either person visible on
  the postcard answers the observation question; optional zoom.
- Fragment collection: "Where was this postcard taken?" mystery and accurate piece descriptions;
  one optional "Talk about it" prompt per stop.
- Finale: the common-detail question no longer gives away "near the roofs" (the first hint does);
  ending "You've seen this station before…" with a reminder of the earlier Ogy view.

### v1 — `3aad615` initial integration version

## Known shell issue (not puzzle scope)
`wwwroot/css/app.css` was reduced to a single font rule during the template cleanup, which also
removed the rule that hides Blazor's error banner, so "An unhandled error has occurred" is always
visible. Without a real error it is just unstyled: Blazor activates the banner by setting an inline
`display: block`, which overrides the rule below — so restoring it does **not** hide genuine
errors. Fix for whoever maintains the app shell (add to `wwwroot/css/app.css`):

```css
#blazor-error-ui {
    display: none;
    position: fixed;
    bottom: 0;
    left: 0;
    width: 100%;
    z-index: 1000;
    box-sizing: border-box;
    padding: 0.6rem 1.25rem 0.7rem 1.25rem;
    background: lightyellow;
    box-shadow: 0 -1px 2px rgba(0, 0, 0, 0.2);
}
#blazor-error-ui .dismiss { cursor: pointer; position: absolute; right: 0.75rem; top: 0.5rem; }
```
