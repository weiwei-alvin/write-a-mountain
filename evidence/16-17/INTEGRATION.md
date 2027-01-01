# 16A + 17A integration into main

2027-01-01, Taipei. Owner explicitly requested both tickets merged and pushed, then specified main (15:47). This authorizes main integration, not a claim that physical 16B or 17B acceptance has passed.

Parents: 16A `9b7846cad46bfb5aace525fd7e986a29d66fd3a3`, 17A `0c6a63ef0b057185dec5e6c0fd902c6954e88d93`; common main base `45036a99b9d3c13854c8303438f56ddc9a84dc19`. Clean merge, no conflicts. 17A adds only seven evidence/prompt/test files to 16A's exact production tree. No extra gameplay or art modifications; independent fog 07 and P2 interface branches are not included.

Fresh regression of merged checkout:
- Node 24: individual scripts `02, 03, 08, 09, 10A, 10B, 15, 16A` all exit 0 (8 scripts).
- Actual game HTTP entry point via Chromium Headless Shell 158.0.8127.0 (SwiftShader), `tests/p1-live.py` exit 0, HTTP 200, zero errors. Mouse path mountain → rain → wood → orbit (480 -> 960) → write more → save → rewrite → dry area. PNG opened and verified 1080×1590.
- [16A rendering and benchmark](../16A/EVIDENCE.md) and [17A five-minute stability](../17A/EVIDENCE.md) retained; 17A was previously run on exact 16A production code and separate mountain/water baseline. The merged production assets are byte-identical to 16A, but the five-minute soak was not separately rerun on this merged commit before push.

Still outstanding: physical UHD 710 sustained 30 FPS, real tab visibility transition, iPhone Safari, first-time player understanding, and exact public deployed SHA/playthrough. 16B remains an owner performance/readiness decision; 17B must test the exact version chosen and rerun after any code change. If rollback is needed, confirm the actual submitted commit before preparing a new non-forced restoration commit. Prior baseline is recorded above, not asserted to be the submitted version. Neither fog 07 nor P2 is silently merged.
