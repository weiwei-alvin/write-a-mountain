# Write a Mountain · 落筆成山

**[Play in your browser](https://weiwei-alvin.github.io/write-a-mountain/)**

Write 山 (*shān*, mountain). Watch the strokes rise into peaks. Then write 水 (*shuǐ*, water) to make it rain.

<img src="evidence/13B/replay.png" width="410" alt="A Chrome screenshot of three ink peaks with two blue lakes held behind the bottom stroke of 山">

## Try it with a mouse

1. Draw the middle upright of 山. Start a second stroke on the left, go down and turn across the bottom. Add the right upright and wait for the camera to lower.
2. Choose **Continue**, draw 水 and pause. Watch where the rain collects. Choose **See the simulation** to view water depth.
3. Choose **Rewrite** and draw 山 again without the bottom line. After the rain, compare the two valleys with the picture above.

**Save** opens a picture preview. In desktop Chrome, check your downloads for `write-a-mountain.png`. If it is missing, choose **Download PNG** in the preview. **Close** returns to the scene.

You can draw any shape. The game uses the positions and timing of your strokes without recognizing or grading the characters.

## Why the bottom stroke matters

On a 256 × 256 grid, upright segments form ridges and horizontal segments form low banks. Longer, slower strokes rise higher. The ground slopes toward you, so the bottom of 山 can hold water back. The strokes of 水 distribute a fixed amount of rain. At 60 simulation steps per second, water moves between neighboring cells according to differences in surface height. Some soaks into the ground and some drains off the edges. Different handwriting can leave a valley dry.

**This simplified shallow-water model is a visual simulation. It is unsuitable for hydrological analysis.**

### One stroke changes where the water stays

[![Controlled side-by-side comparison: a mountain with two lakes and a mountain with no lakes](evidence/A04/scroll-comparison.jpg)](evidence/A04/EVIDENCE.md)

This controlled example uses the same three uprights, identical water strokes and identical 2,280 rain impacts; the only input change is the horizontal bottom segment of 山. After 3,600 simulation steps (60 simulated seconds), the intact example retained **75.1%** of the normalized rainfall on the surface, while the open example retained **0%**. This is a fixture-specific outcome, not a promise about every drawing. Both initially received and retained rain; the open valleys drained over time.

[30-second evidence draft](evidence/A04/proof-film-draft.mp4) · [Time snapshots](evidence/A04/time-comparison.jpg) · [Depth and cross-section](evidence/A04/depth-section.jpg) · [Actual browser cross-check](evidence/A04/live-browser.jpg) · [Exact inputs, per-cell output and reproduction](evidence/A04/EVIDENCE.md). The draft contains explicitly labeled edited gameplay and fixed simulated-time snapshots, not a continuous sixty-second real-time clip. It was recorded on the pinned A02 main and must be re-recorded on the final submission candidate.


## Run locally

From the repository root, start a static server with Python 3.

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Open [the local page](http://127.0.0.1:8000/) in a browser with WebGL 2. The repository includes Three.js. No build or package install is needed.

## Reproduce the core checks

Run these from the repository root in a second terminal with Node.js 24.

```sh
node tests/03.mjs /tmp/wam-03
node tests/08.mjs
node tests/09.mjs /tmp/wam-09
node tests/10A.mjs
node tests/10B.mjs
```

- [Terrain](evidence/10A/03.json) — the standard and slanted examples each produced three distinct peaks.
- [Writing 水](evidence/13B/08.jsonl) — all 65,536 terrain heights stayed unchanged in each of three examples.
- [Rain placement](evidence/13B/09.json) — all 1,451 source cells across five inputs fell within one cell of the strokes. Short and long inputs delivered the same total rain to within a relative difference of 1.63 × 10⁻¹⁴.
- [Fixed rainfall](evidence/10A/results.json) — the standard example held two lakes of 2,197 and 2,100 grid cells. Removing the bottom horizontal segment left both measured valleys dry after 3,600 steps.
- [Stroke-driven rain](evidence/18/10B-replay.json) — after 3,600 steps, irregular updates and a step-by-step replay produced identical water depths and absorption in every cell.

The [browser checks](evidence/lakes/EVIDENCE.md) and [Chrome download results](evidence/12/results.json) cover the rendered view and saved pictures. The [release checks](evidence/13B/EVIDENCE.md) describe the local Chrome session that produced the screenshot above.

## Who made it

Alvin Dai, a Mandarin teacher in Taiwan, directs the project. He developed the initial [specification](SPEC.md) and [work tickets](tickets/) in conversation with Claude. ChatGPT helped revise the competition plan and prepare task instructions. Codex assisted with implementation, testing, documentation and deployment.

The [prompt log](prompts/README.md) links to original user instructions in Traditional Chinese. It distinguishes those instructions from planning drafts and later summaries.

## What still needs verification

- Sustained 30 FPS during rain on Windows Chrome with Intel UHD Graphics 710. CPU timings alone cannot establish browser frame rate.
- Finger input and saving to Photos in Safari on a physical iPhone.
- Whether a first-time player starts drawing within ten seconds without guidance, and which controls they tap by accident.
- A fresh private-window playthrough of this release on GitHub Pages. The release check verified the configured URL, but the test network blocked direct access.

[MIT license](LICENSE) · [Three.js license](vendor/three-0.170.0/LICENSE)
