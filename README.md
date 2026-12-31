# Write a Mountain · 落筆成山

**[Play in your browser](https://weiwei-alvin.github.io/write-a-mountain/)**

Write 山 (*shān*, mountain). Watch the strokes rise into peaks. Then write 水 (*shuǐ*, water) to make it rain.

<img src="evidence/13A/mountain.png" width="410" alt="A Chrome screenshot of three ink peaks with two blue lakes held behind the bottom stroke of 山">

## Try it with a mouse

1. Trace the middle upright of 山. On the left, draw down and then across the bottom in one stroke. Finish with the right upright. You can pause after either of the first two strokes. After the third, wait for the camera to move. **Raise** also works with a single stroke.
2. Choose **Continue** and draw 水. Pause to start the rain. Drag to look around, or choose **See the simulation** to inspect the height and water depth at a point.
3. Choose **Save** to download a PNG in desktop Chrome. Then choose **Rewrite** and try leaving out the bottom stroke. Where does the water go this time?

You can draw any shape. The game uses the positions and timing of your strokes without recognizing or grading the characters.

## Why the bottom stroke matters

On a 256 × 256 grid, upright segments form ridges and horizontal segments form low banks. Longer, slower strokes rise higher. The ground slopes toward you, so the bottom of 山 can hold water back. The strokes of 水 distribute a fixed amount of rain. At 60 simulation steps per second, water moves between neighboring cells according to differences in surface height. Some soaks into the ground and some drains off the edges. Different handwriting can leave a valley dry.

**This simplified shallow-water model is a visual simulation. It is unsuitable for hydrological analysis.**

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
node tests/10A.mjs
node tests/10B.mjs
```

- [Terrain](evidence/10A/03.json) — the standard and slanted examples each produced three distinct peaks.
- [Fixed rainfall](evidence/10A/results.json) — the standard example held two lakes of 2,197 and 2,100 grid cells. Removing the bottom horizontal segment left both measured valleys dry after 3,600 steps.
- [Stroke-driven rain](evidence/18/10B-replay.json) — after 3,600 steps, irregular updates and a step-by-step replay produced identical water depths and absorption in every cell.

The [browser checks](evidence/lakes/EVIDENCE.md) and [Chrome download results](evidence/12/results.json) cover the rendered view and saved pictures. The screenshot above comes from a local Chrome run with mouse input.

## Who made it

Alvin Dai, a Mandarin teacher in Taiwan, directs the project. He developed the initial [specification](SPEC.md) and [work tickets](tickets/) in conversation with Claude. ChatGPT helped revise the competition plan and prepare task instructions. Codex assisted with implementation, testing, documentation and deployment.

The [prompt log](prompts/README.md) links to original user instructions in Traditional Chinese. It distinguishes those instructions from planning drafts and later summaries.

## What still needs verification

- Sustained 30 FPS during rain on Windows Chrome with Intel UHD Graphics 710. CPU timings alone cannot establish browser frame rate.
- Finger input and saving to Photos in Safari on a physical iPhone.
- Whether a first-time player starts drawing within ten seconds without guidance, and which controls they tap by accident.
- A fresh private-window playthrough of this release on GitHub Pages. The release check verified the configured URL, but the test network blocked direct access.

[MIT license](LICENSE) · [Three.js license](vendor/three-0.170.0/LICENSE)
