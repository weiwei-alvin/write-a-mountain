import assert from 'node:assert/strict';
import {WritingWorld} from '../world.mjs';
import {size} from '../terrain.mjs';
import {fallTicks} from '../rain.mjs';
import {writeFileSync,mkdirSync} from 'node:fs';
const out=process.argv[2] || 'results-09';
mkdirSync(out,{recursive:true});
const cases={
  short:[[[.32,.41],[.37,.46]]],
  long:[[[.1,.12],[.87,.23],[.12,.55],[.9,.86],[.1,.89]]],
  water:[[[.5,.13],[.5,.8],[.45,.75]],[[.2,.4],[.4,.4],[.2,.7]],[[.78,.28],[.55,.5]],[[.56,.4],[.78,.72]]],
  dot:[[[.43,.33]]],
  outside:[[[.2,.3],[-.1,.5],[.8,1.2]]]
};
const point=([x,y],i)=>({x,y,t:i*100});
function distance(cell,paths){
  const x=cell%size,y=Math.floor(cell/size);
  let min=Infinity;
  for(const path of paths) for(let i=0;i<path.length;i++){
    const [a,b]=path[i-1]??path[i], [c,d]=path[i];
    const dx=(c-a)*(size-1), dy=(d-b)*(size-1);
    const rx=x-a*(size-1), ry=y-b*(size-1);
    const u=Math.min(1,Math.max(0,(rx*dx+ry*dy)/(dx*dx+dy*dy||1)));
    min=Math.min(min,Math.hypot(rx-u*dx,ry-u*dy));
  }
  return min;
}
const results={};
for(const [name,paths] of Object.entries(cases)){
  const w=new WritingWorld();
  w.mountain.push(...cases.water.map(s=>s.map(point)));
  const original=w.raise().slice();
  assert.ok(!w.beginRain() && w.continueWriting() && !w.beginRain());
  w.current.push(...paths.map(s=>s.map(point)));
  assert.ok(w.beginRain() && !w.beginRain());
  const rain=w.rain;
  const cells=[...new Set(rain.drops.map(d=>d.cell))];
  const offsets=cells.map(c=>distance(c,paths));
  const good=offsets.filter(v=>v<=1).length;
  const end=rain.drops.at(-1).start+fallTicks;
  for(let i=0;i<end;i++){
    rain.advanceTo(i);
    assert.equal(w.canAdvance,false);
  }
  rain.advanceTo(end);
  assert.equal(w.canAdvance,true);
  assert.deepEqual(w.heights,original);
  const total=rain.landed.reduce((a,b)=>a+b,0);
  assert.ok(Math.abs(total-1)<1e-10 && good/cells.length>=.95);
  assert.ok(cells.every(i=>rain.landed[i]>0));
  const replay=new rain.constructor(cells);
  replay.advanceTo(end+50);
  assert.deepEqual(replay.landed,rain.landed);
  writeFileSync(out+'/'+name+'.json',JSON.stringify({paths,cells,offsets,amounts:cells.map(i=>rain.landed[i])}));
  results[name]={cells:cells.length,good,maxOffset:Math.max(...offsets),total,drops:rain.drops.length,end};
  w.reset();
  assert.equal(w.rain,null);
  assert.equal(w.canAdvance,false);
}
results.relativeError=Math.abs(results.short.total-results.long.total)/results.short.total;
assert.ok(results.relativeError<=.01);
writeFileSync(out+'/report.json',JSON.stringify(results,null,2));
console.log(results);
