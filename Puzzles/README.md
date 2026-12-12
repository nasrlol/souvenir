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
| 1 · Ellezelles — *Discover* | `<EllezellesPuzzle>` | One clue at a time on the 1906 postcard: someone with a bicycle, then the station's name (an early find is accepted). Bonus: the postmark. | `ellezelles.fragment` (left piece) |
| 2 · Flobecq — *Explore* | `<FlobecqPuzzle>` | A magnified detail with no written description: tap the postcard it comes from (3 rounds; matched card expands and the detail lights up). | `flobecq.fragment` (right piece) |
| 3 · Ogy — *Remember* | `<OgyPuzzle>` | Follow the rails to the platform (dragging clears the mist; "Hold to arrive" alternative), then: "everyone gets off — but the station isn't empty": find someone on the platform (bonus: someone below the name sign). | `ogy.fragment` (centre piece) |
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

### Note for the video teammate (Ogy video)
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

## Known shell issue (not puzzle scope)
`wwwroot/css/app.css` was reduced to a single font rule during the template cleanup, which also
removed `#blazor-error-ui { display: none; … }`. Blazor's error banner ("An unhandled error has
occurred") is therefore always visible. It is **not** a runtime error: Blazor activates the banner
by setting an inline `display` style, which is absent (verified). Restoring that one rule in the
shared stylesheet fixes it — owner: whoever maintains the app shell.
