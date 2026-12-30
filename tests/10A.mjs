import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {WritingWorld} from '../world.mjs';
import {size, width} from '../terrain.mjs';
import {flowHz, rainVolume, soilCapacity, uptakePerTick} from '../flow.mjs';

const {standard, skew} = JSON.parse(readFileSync(new URL('03.json', import.meta.url)));
const cut = structuredClone(standard);
cut[1].pop(); // Only remove the horizontal segment, keeping the upright and timing.
assert.deepEqual([size, flowHz, rainVolume, soilCapacity, uptakePerTick],
  [256, 60, 0.024, 0.002, 0.000005]);
const grid = () => new Float64Array(size * size);
const rain = grid();
const wetTicks = 240, ticks = 3600, threshold = 0.01;
for (let y = 82; y < 138; y++) {
  for (let x = 77; x < 179; x++) rain[y*size+x] = 1 / (56 * 102 * wetTicks);
}

function create(paths) {
  const world = new WritingWorld();
  world.mountain.push(...paths.map(s => s.map(([x,y,t]) => ({x,y,t}))));
  world.raise();
  return world;
}

const toUnits = (width / (size - 1)) ** 2 / rainVolume;
function measure(depth) {
  // Fixed windows between the three standard peak columns in test 03.
  const volumes = {left:0, right:0};
  const mask = new Uint8Array(depth.length);
  for (let i = 0; i < depth.length; i++) {
    const x = i % size, y = Math.floor(i / size);
    if (y >= 89 && y <= 199 && x > 59 && x < 196 && x !== 128) {
      volumes[x < 128 ? 'left' : 'right'] += depth[i] * toUnits;
    }
    mask[i] = depth[i] >= threshold;
  }
  // Count entire four-connected lakes before assigning them to a side.
  const unseen = mask.slice(), lakes = [];
  for (let i = 0; i < unseen.length; i++) {
    if (!unseen[i]) continue;
    const stack = [i];
    unseen[i] = 0;
    let cells = 0, minX = size, maxX = -1;
    while (stack.length) {
      const k = stack.pop(), x = k % size;
      cells++;
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      for (const n of [k-size, k+size, k-1, k+1]) {
        if (!unseen[n] || Math.abs(n % size - x) > 1) continue;
        unseen[n] = 0;
        stack.push(n);
      }
    }
    lakes.push({cells, minX, maxX});
  }
  lakes.sort((a,b) => a.minX - b.minX);
  return {volumes, lakes, mask};
}

function difference(a,b) {
  let xor = 0, union = 0;
  for (let i = 0; i < a.length; i++) {
    xor += a[i] ^ b[i];
    union += a[i] | b[i];
  }
  return {xor, union, fraction:union ? xor / union : 0};
}

function run(paths) {
  const world = create(paths);
  const original = world.heights.slice();
  let previous, maxError = 0;
  for (let t = 1; t <= ticks; t++) {
    world.stepFlow(t <= wetTicks ? rain : null);
    if (t % flowHz) continue;
    const {rain:input, remaining, outflow, absorbed} = world.flow.budget();
    const expected = Math.min(t / wetTicks, 1);
    assert.ok(Math.abs(input - expected) < 1e-10);
    const error = Math.abs(remaining + outflow + absorbed - expected) / expected;
    maxError = Math.max(maxError, error);
    assert.ok(error <= 0.01);
    if (t === ticks - flowHz) previous = measure(world.flow.depth);
  }
  assert.deepEqual(world.heights, original);
  const {depth, absorbed, tick} = world.flow;
  assert.equal(tick, ticks);
  assert.ok(depth.every(v => Number.isFinite(v) && v >= 0));
  assert.ok(absorbed.every(v => v >= 0 && v <= soilCapacity));
  const {volumes, lakes, mask} = measure(depth);
  const drift = difference(previous.mask, mask).fraction;
  const budget = world.flow.budget();
  assert.ok(drift < 0.01);
  return {depth, absorbed, mask, report:{volumes, lakes, budget, maxError, drift}};
}

// Dry ground, downhill transport, open edges (including a corner) and reset.
const probe = create([]);
probe.stepFlow();
assert.equal(probe.flow.budget().remaining, 0);
const pulse = grid(), center = 128*size + 128;
pulse[center] = .001;
probe.stepFlow(pulse);
assert.ok(probe.flow.depth[center+size] > probe.flow.depth[center-size]);
probe.reset();
assert.equal(probe.flow, null);
assert.throws(() => probe.stepFlow());
const invalid = create([]);
assert.throws(() => invalid.stepFlow([1]), RangeError);
const bad = grid();
bad[1] = NaN;
assert.throws(() => invalid.stepFlow(bad), RangeError);
assert.equal(invalid.flow.tick, 0);
const edge = create([]);
const boundary = grid();
for (const i of [0, 128, 128*size, 129*size-1, size*size-128]) boundary[i] = .0001;
edge.stepFlow(boundary);
const edgeBudget = edge.flow.budget();
assert.ok(edgeBudget.outflow > 0);
assert.ok(Math.abs(edgeBudget.absorbed - 5 * uptakePerTick * toUnits) < 1e-14);
assert.ok(Math.abs(edgeBudget.remaining + edgeBudget.absorbed + edgeBudget.outflow - .0005) < 1e-14);

const base = run(standard), open = run(cut), tilted = run(skew);
const replay = run(standard);
assert.deepEqual(replay, base);
const drop = side => 1 - open.report.volumes[side] / base.report.volumes[side];
const reduction = {left:drop('left'), right:drop('right')};
const removed = difference(base.mask, open.mask);
const changed = difference(base.mask, tilted.mask);
console.log(JSON.stringify({size, flowHz, wetTicks, ticks, threshold, edgeBudget,
  standard:base.report, cut:open.report, skew:tilted.report,
  reduction, removed, changed, identical:true}, null, 2));
const {lakes, volumes} = base.report;
assert.equal(lakes.length, 2);
assert.ok(lakes[0].maxX < 128 && lakes[1].minX > 128);
assert.ok(volumes.left > 0 && volumes.right > 0);
assert.ok(Math.max(reduction.left, reduction.right) >= .30);
assert.ok(removed.fraction >= .15 && changed.fraction >= .15);
assert.ok(tilted.report.lakes.length > 0);
