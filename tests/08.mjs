import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {WritingWorld} from '../world.mjs';
import {terrain} from '../terrain.mjs';

const cases = JSON.parse(readFileSync(new URL('03.json',import.meta.url)));
const world = new WritingWorld();
assert.equal(world.continueWriting(), false);
for (const [name,paths] of Object.entries(cases)) {
  const mountain = paths.map(s=>s.map(([x,y,t])=>({x,y,t})));
  world.mountain.push(...structuredClone(mountain));
  const expected = terrain(mountain);
  assert.deepEqual(world.raise(),expected);
  assert.ok(world.continueWriting());
  assert.equal(world.continueWriting(),false);
  const line = Array.from({length:10000},(_,i)=>({x:i/9999,y:.5+.4*Math.sin(i/100),t:2000+i}));
  for (const stroke of [[{x:.5,y:.5,t:1500}],line,...mountain]) {
    world.current.push(stroke);
    assert.deepEqual(world.heights,expected);
    assert.deepEqual(world.mountain,mountain);
  }
  assert.equal(world.current.length,5);
  assert.throws(()=>world.raise());
  assert.deepEqual(world.heights,expected);
  const differences = expected.filter((v,i)=>v!==world.heights[i]).length;
  world.reset();
  assert.equal(world.current,world.mountain);
  assert.equal(world.mountain.length,0);
  assert.equal(world.water.length,0);
  assert.equal(world.heights,null);
  assert.equal(world.continueWriting(),false);
  console.log(JSON.stringify({name,cells:expected.length,differences,reset:true}));
}
