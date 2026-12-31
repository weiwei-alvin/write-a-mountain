import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {WritingWorld} from '../world.mjs';
import {fallTicks} from '../rain.mjs';
import {flowHz} from '../flow.mjs';
const {standard}=JSON.parse(readFileSync(new URL('03.json',import.meta.url)));
const water=[[[.5,.13],[.5,.8],[.45,.75]],[[.2,.4],[.4,.4],[.2,.7]],[[.78,.28],[.55,.5]],[[.56,.4],[.78,.72]]];
function create(){
  const w=new WritingWorld();
  const add=paths=>w.current.push(...paths.map(s=>s.map(([x,y,t],i)=>({x,y,t:t??i*100}))));
  add(standard);
  w.raise();
  w.continueWriting();
  add(water);
  w.beginRain();
  return w;
}
const ref=create(), live=create();
const original=live.heights.slice();
const byTick=new Map();
for(const drop of ref.rain.drops){
  const tick=drop.start+fallTicks;
  if(!byTick.has(tick)) byTick.set(tick,new Float64Array(original.length));
  byTick.get(tick)[drop.cell]+=drop.amount;
}
let maxError=0;
for(let t=1;t<=3600;t++){
  ref.stepFlow(byTick.get(t));
  if(t%60===0){
    const b=ref.flow.budget();
    maxError=Math.max(maxError,Math.abs(b.remaining+b.absorbed+b.outflow-b.rain)/b.rain);
  }
}
for(const ms of [0,10,50,52,52,700,2700,4500,4680,6100,30000,60000]){
  live.advanceFlow(ms);
  assert.equal(live.flow?.tick??0,Math.floor(ms*flowHz/1000));
}
assert.deepEqual(live.heights,original);
assert.deepEqual(live.flow.depth,ref.flow.depth);
assert.deepEqual(live.flow.absorbed,ref.flow.absorbed);
assert.deepEqual(live.flow.budget(),ref.flow.budget());
assert.ok(Math.abs(live.flow.rainfall-1)<1e-10 && maxError<=.01);
console.log(JSON.stringify({ticks:live.flow.tick,identical:true,maxError,budget:live.flow.budget()},null,2));
live.reset();
live.advanceFlow(65000);
assert.equal(live.flow,null);
