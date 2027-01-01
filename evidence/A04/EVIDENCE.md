# A04 — one stroke changes where the water stays
Evidence-only candidate, January 1, 2027. Tested base `bda41c712e339c4d5073e141c4ee28a4220efb9c`; no source/runtime modification, no release or deployment. [Research in Traditional Chinese](RESEARCH.md).

## Controlled proof, not a general real-world prediction
- Fixed existing `tests/03.json` standard input; B only removes `cut[1].pop()`, the bottom segment. The exact three uprights and all remaining timestamps are unchanged.
- Identical four water strokes, exact rain schedule of 2,280 impacts (SHA-256 `2544720e435901193d0a539f62897d0b8dbe294b78e1cd8fe6556c9b73f309be`), 1 normalized rain unit, 256×256 grid, 60 simulation steps per second. Existing `WritingWorld.advanceFlow` performed every step; no added water, artificial terrain, or shader color substituted for water depth.
- A repeated run was bit-identical, including depth and absorption hashes at all eight sampled time points. Water budget error <1e-10.

| Simulated seconds | Full: surface water | No bottom: surface water | Full / no bottom lake cells (depth ≥0.01) |
|---:|---:|---:|---:|
| 4.6 | 86.08% | 81.83% | 4995 / 4979 |
| 10 | 77.34% | 52.70% | 4847 / 4142 |
| 30 | 75.23% | 1.22% | 4110 / 6 |
| 60 | 75.13% | 0.00% | 3991 / 0 |

Final A: 0.7512895995 surface, 0.0566925366 outflow, 0.1920178639 absorbed. B: 0 surface, 0.7877256369 outflow, 0.2122743631 absorbed. A two connected lakes (2037 and 1954 cells); B none. The depth cutoff .002 used by the original lake shader counts visible-depth vertices rather than rendered pixels. Values are model units.
- [Exact input, rain hashes and metrics](experiment.json), [60s binary grids/height/soil/drop arrays](final-grids.zip), [run log](experiment.log).
- [The original 10A/10B regression tests](baseline-tests.log), fresh pinned execution exit 0. 10A uniform-rain results and 10B stroke-driven baseline remain separate.
- [Fixed renderer snapshots](scroll-comparison.jpg), [time snapshots](time-comparison.jpg) and [depth/section](depth-section.jpg). Study renderer uses unchanged WebGL terrain, lake and material with the numerical outputs; it is not raw live-player footage. Topographical section is a measured chart, not a new game mode.
- [Actual mouse/browser cross-check](live-browser.jpg): actual CDP pointer events through the original flow, exact same 2280-drop schedules between the two runs. Different actual capture times, A tick 1817 (75.23%, 4103 lake cells) vs B tick 1834 (0.86%, zero lake cells). Original simulation UI depth map captured. No page errors. [Recorded input and observational data, common drop array stored once](live-results.json), [log](live-results.log). This independently corroborates the trend; not the source of the exact step-aligned 60s values.

## Evidence presentation
[30-second film draft](proof-film-draft.mp4) uses real gameplay on the pinned A02 main in the first 16s (edited speeds labeled), then true fixed simulation frames at 4.6, 10, 30 and 60 simulated seconds (labeled time-lapse snapshots), final matched render and play URL. No music, generated scenery or invented interpolation. [Edit and source timestamps](film-edit.json). [Actual gameplay source](raw-gameplay.mp4) is encoded at 24fps by holding captured frames at their original timestamps (15.42s output, 15.35s CDP observed span); see [manifest](record-manifest.json). The edited draft is exactly 30.000s, 1280×720, 720 frames, silent. The SwiftShader machine produced few frames during rain and does not prove frame rate. The user raised a separate concern about rainfall appearance; a separate visual investigation is not incorporated in this evidence branch.

## Reproduce
```sh
# repository root
node tests/10A.mjs
node tests/10B.mjs
# Stage pinned source outside the repo so research tooling never changes production.
mkdir -p /tmp/a04-repro/repo
git archive bda41c712e339c4d5073e141c4ee28a4220efb9c | tar -x -C /tmp/a04-repro/repo
cp evidence/A04/reproduce/a04-experiment.mjs /tmp/a04-repro/repo/
cp evidence/A04/reproduce/{render-study.py,live-study.py,record-play.py,study-boards.py,make-proof-film.py} /tmp/a04-repro/
cd /tmp/a04-repro/repo
node a04-experiment.mjs
```
This exports every sampled raw field to `../results` (little-endian height Float32, depth and absorbed Float64, 65,536 values each; drop arrays JSON). For the optional Playwright visual research scripts, configure the Chromium executable via `CHROME` (or adjust the research default `/tmp/chromium`), Python Playwright, Pillow, NumPy, and FFmpeg; run in stage root. `render-study.py` produces exact snapshot renders; `live-study.py` observes actual playing; `record-play.py` captures frames; `study-boards.py` and `make-proof-film.py` build the evidence. These are separate study scripts, not shipped UI. See provenance [research](RESEARCH.md). External reference imagery is excluded from the repository/film; use the linked primary sources.

## Gates not waived
Final selected submission SHA must regenerate the study and re-record the movie after final rendering changes. Actual UHD 710 30 FPS, native hidden tab recovery/17B on final code, physical phone, and three unprompted newcomers remain unverified. 16B wood adjudication is not completed, so this evidence does not feature or promise wood. No new runtime code means this evidence branch adds no game effect and does not claim an FPS improvement.
