# Write a Mountain · 落筆成山

**Write 山. The word becomes the mountain.**

山 (*shān*) means mountain. Write it on paper with your mouse or finger. Lift the pen, and the camera drops to the horizon. Your three strokes are three peaks.

Then write 水, water. Rain falls from your strokes and collects in the valleys. Write 木, tree, and a forest grows along the lines you drew, wherever the ground is wet.

You don't need to know Chinese. Your handwriting shapes everything that appears.

> **Status: in development for 12 Days of Astra.** The list below shows what works today. Unchecked items are plans.

<!-- When ticket 01 passes, add: **[Play in your browser](https://weiwei-alvin.github.io/write-a-mountain/)** -->
<!-- When ticket 12 passes, add one saved picture here: handwriting above, landscape below. -->

## What works today

- [ ] Write on paper with a mouse or finger
- [ ] Strokes rise into terrain
- [ ] 山 reads as three peaks from the horizon
- [ ] 水 brings rain, and lakes form in the valleys
- [ ] 木 grows trees on wet ground
- [ ] Save your handwriting and its landscape as one picture
- [ ] **See the simulation**: height and water depth

## Try this

*These steps describe the finished version. Check the list above first.*

1. Write 山 and wait for the camera to move.
2. Write 水. Watch where the water stops.
3. Start again. Leave out the bottom stroke of 山, then bring the rain back. That stroke was holding the lakes in place.

## How it works

**Strokes become land.** The design uses a 256 × 256 height grid. Vertical strokes rise into peaks. Horizontal strokes stay low, like foothills. Longer strokes grow taller, and slow writing adds a little more height.

**The word holds water.** 山 is open at the top, so rain would run straight out on flat ground. The land tilts gently toward the viewer, and the bottom stroke acts as a dam.

**Each word needs the one before it.** Mountains make valleys. Valleys hold water. Water lets trees grow.

**The same strokes should give the same world.** Terrain, water and trees run in one simulation core, separate from the graphics, so they can be tested without a browser.

There is no handwriting recognition. The game asks for one character at a time and uses whatever you write.

The water is a visual simulation. It is not a hydrology tool.

## Run it locally

Instructions will be added with the first playable build.

## Tests

The tests feed handwriting into the simulation core and check the world that comes out. They cover repeatable results, three separate peaks, two lakes, the water budget and trees that depend on water. Results will be listed here after they have been run.

## How it was made

Alvin Dai, a Mandarin teacher in Taiwan, is directing the project. The plan is for GPT-6.3 Astra to write the game code. The specification and work tickets were developed in conversation with Claude.

- [Specification](SPEC.md) (Traditional Chinese)
<!-- Add links to the tickets and the prompt log once they are in the repo. Label summaries as summaries. -->

All terrain, water, trees and sound are planned to be generated in code, with no external 3D models or recorded audio.

## Known limits

- Phones, frame rate and playtest results have not been verified yet.
- Unusual handwriting may not form three clear peaks or hold a lake.

## License

MIT. See the `LICENSE` file.
