# A03 slow rise — camera first, mountain second
User 2027-01-01 19:11 Taipei asked that mountain rise slowly for drama; 19:15 clarified: after writing, turn the view, then raise the initially flat image gradually. Base exact previously published A03 candidate 28eb2bb9121f864334d2179df9a7f54704187935. Separate branch, no main merge or deployment.

The revised 4.0s analytic sequence:
- 0–0.25s: same actual ink, actual aligned near-flat WebGL mesh.
- 0.25–1.15s: camera tilts to about 53° while mesh scale remains .001 and original ink blend 1. A tiny yaw follows. This makes a visible flat oblique plane.
- 1.15–3.55s: same real mesh gradually rises, original ink fades while camera settles; midpoint is not final terrain.
- 3.55–4.0s: full height; final safe crop/oblique camera identical to previous A03 terminal.
- Original correction grace, Skip, reduced motion, input routing, final camera geometry and water overhead remain unchanged.
No additional world dynamics, rain or material changes. Prior iteration tested 4s but started the rise before the camera turn; user correction supersedes it, test explicitly red on that version, then green.
