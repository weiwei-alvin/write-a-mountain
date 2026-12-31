# 13B release review · 事後摘要

The test subject was a clean archive of main at `aadc46d`. This review changes documentation and evidence only. The package specification, START instructions and tickets [13](../../tickets/13-public-story.md) and [17](../../tickets/17-living-world.md) were checked. No separate 17B acceptance record was found. This review covers the independently reproducible mountain and water build only. It does not certify 17B, 05B or 10C.

## Reproduction

The [README](../../README.md) gives the commands used. All five Node.js 24.22.3 runs exited successfully.

| Run | Observed result |
| --- | --- |
| [03](../10A/03.json) | Seven checks passed. Standard and slanted strokes each produced three peaks. |
| [08](08.jsonl) | Three resets passed. Zero changed terrain cells out of 65,536 per input. |
| [09](09.json) | 1,451 of 1,451 source cells within one cell. Short versus long relative rain difference 1.621 × 10⁻¹⁴. |
| [10A](../10A/results.json) | At step 3,600 on a 256 × 256 grid at 60 Hz, lake areas were 2,197 and 2,100 cells. Without the bottom horizontal segment both were zero. |
| [10B](../18/10B-replay.json) | Step 3,600 water and absorption matched cell by cell. Maximum relative water budget error was 1.91 × 10⁻¹⁴. |

Reports 03, 10A and 10B matched the linked JSON files byte for byte using cmp.

## Browser and publication

Linux Chrome 159.0.8154.112, SwiftShader, reduced motion, 1280 × 790. The Python server returned HTTP 200 locally. Automated mouse input drew three strokes, selected Continue and drew four water strokes. The [model screenshot](replay.png) shows three peaks and two pools after rain. The depth grid appeared and Rewrite restored the paper. No page exceptions or HTTP responses of 400 or higher occurred. This run measured neither frame rate nor physical touch input.

GitHub Pages was configured for the play link in the README. The network proxy denied the direct connection with HTTP 403. A public private-window playthrough, UHD 710 rain performance, physical iPhone tests and first-time player observations remain unverified.

## Provenance

The [index](../../prompts/README.md) separates user instructions from planning drafts and retrospective summaries. The 17 older prompt files were compared with the retained commit. The [13B text](../../prompts/13B.md) preserves the supplied wording. No redaction was needed. The [path audit](paths.json) lists relative Markdown links and embedded image sources checked against tracked files and directories.
