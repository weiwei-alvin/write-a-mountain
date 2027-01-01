# A03 slow-rise candidate — turn the camera, then raise the ink
Base prior independent candidate `28eb2bb9121f864334d2179df9a7f54704187935`; no main merge or deployment. User clarified at 19:15 Taipei that after writing the camera must turn, then the flat strokes should gradually rise. A previous 4s draft started rising too early and was superseded. [Plan](PLAN.md). No source change except cinematic timing; terminal camera, world, correction/Skip/reduced behavior are unchanged.

## Same stroke, more visible transformation
[Actual fixed analytic frames](camera-first-board.jpg), rendered through the old and new real WebGL renderer at matching planned instants. No synthetic mountain or inserted film. These are analytic sample instants, not measured real-time video.

| Time | Prior A03 mesh height | Revised height | Revised camera |
|---|---:|---:|---:|
| 0.0 s | 0.1% | 0.1% | paper aligned |
| 1.1 s | 94.7% | 0.1% | tilted 52.6°, original ink blend = 1 |
| 2.0 s | 100% | 28.8% | slowly revealing relief |
| 2.6 s | 100% | 65.4% | still growing |
| 3.3 s | 100% | 97.0% | almost at final |
| 4.0 s | 100% | 100% | exact old terminal camera |

2.5s → 4.0s planned timeline. [Phase numeric results](phase-results.json), test harness `tests/A03-slow-phase.py`.

## Actual gameplay tests
- Fresh `tests/A03.mjs` RED on old 2.5s ([red.log](red.log)); RED on the superseded first 4s attempt because it rose before camera turn ([red-sequence.log](red-sequence.log)); revised implementation GREEN, checks 6 actual terrain fixtures, no height-field mutations or cropping, flat oblique before rising, smooth monotone height, identical reduced motion terminal ([green.log](green.log)).
- Actual Chromium standard, skewed, left, free all retain identical raw strokes, SHA of terrain, and terminal camera vs previous A03 final tests. First WebGL pixel ink within 2px precision and recall 100% on all 4 fixed cases; index topology restored at terminal. Actual Skip/reduced, post-render grace corrections (including delayed dispatch), rapid Rewrite, drag takeover, Continue to water all passed, no errors. [Interaction results](interaction-results.json).
- Actual CDP touch in both reduced/normal modes verified fourth stroke in grace; landscape rotation, stale cancellation, CDP frozen/active and Rewrite pass. Native hidden not observed. [Device results](device-results.json).
- [Actual standard screen recording](actual-standard.mp4): original browser control pathway, actual 58 captured screen images, 12 observed reveal draws over 4.035s; click to Continue 6.587s including startup and software render delay. First delayed moving frame at 1.346s = 2% height and approx 53° camera; following actual frames ~15.5%,24%,33.5%,46.8%,66.3%,83.7%,91.7%,100%. No interpolation, real screens with actual timestamps. [Record results](record-results.json).
- On cloud instrumented interaction, actual click to Continue 6.63–7.83s. The planned four seconds and the observed actual experience are not the same metric. Cloud SwiftShader dropped frames; no physical 30 FPS or fluid-cinema claim.

## Open final gates
The previous A03 candidate had one relative stability pass, but this timing revision needs its own candidate soak and actual hardware, real newcomer and physical phone validation; 17B must rerun on the final selected source after any change. Existing main is still A02; it may be retained if this candidate does not pass. Rain aesthetics are a separate prototype, not included in this change.

- All 10 Node regressions on final source exited 0 (02/03/08/09/10A/10B/15/16A/A02/A03). [Core results](core-results.txt).

- New candidate 5-minute soak: 302.71s, stable water/72 trees and recovery/rewrite; median 15.5→13.0 (16.13% loss), relative gate FAIL; absolute software FPS under 30. [Full results and limits](SOAK.md). Previous section does not supersede this new run.
