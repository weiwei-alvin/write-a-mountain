import assert from 'node:assert/strict';
import { size, terrain } from '../terrain.mjs';

const point = (x,y,t=0) => ({x,y,t});
const dot = [[point(.5,.5)]];
const cases = {
  blank: [],
  dot,
  long: [Array.from({length:10000}, (_,i) => point(i/9999,.5+.4*Math.sin(i/100),i))],
  hundred: Array.from({length:100}, (_,i) => {
    const x = (i%10+.5)/10, y = (Math.floor(i/10)+.5)/10;
    return [point(x,y), point(x+.02,y+.03,50)];
  }),
  bend: [[point(.2,.1),point(.2,.8,300),point(.8,.8,600)]],
  edge: [[point(0,0),point(0,0,1),point(1,1,100)]]
};
const base = terrain([]);
const fresh = terrain(dot);
for (const [name,strokes] of Object.entries(cases)) {
  const start = performance.now();
  const field = terrain(strokes);
  const ms = performance.now()-start;
  assert.equal(field.length, size*size);
  assert.ok(field.every(Number.isFinite));
  assert.deepEqual(field, terrain(strokes));
  const lift = field.map((v,i)=>v-base[i]);
  const at = (x,y) => lift[Math.round(y*(size-1))*size+Math.round(x*(size-1))];
  for (const stroke of strokes) for (const p of stroke) assert.ok(at(p.x,p.y)>0);
  if (name === 'bend') assert.ok(at(.2,.4)>at(.5,.8));
  assert.deepEqual(terrain([]), base);
  assert.deepEqual(terrain(dot), fresh);
  console.log(JSON.stringify({name,ms,finite:field.length,raised:lift.filter(v=>v>0).length,
    maxLift:Math.max(...lift),identical:true,rewrite:true}));
}
