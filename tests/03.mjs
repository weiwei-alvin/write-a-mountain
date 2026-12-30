import {terrain, size, width} from '../terrain.mjs';
import {readFileSync, writeFileSync, mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';

const out = process.argv[2] || 'results-03';
mkdirSync(out,{recursive:true});
const inputs = JSON.parse(readFileSync(new URL('03.json',import.meta.url)));
const last = size-1;
const angle = 10*Math.PI/180;
const base = terrain([]);
// Orthographic projection from +Z. Subtract the empty sloping plane's silhouette.
function skyline(field, relief) {
  const line = Array(size).fill(-Infinity);
  for (let i=0; i<field.length; i++) {
    const z = width*(Math.floor(i/size)/last-.5);
    const v = field[i]*Math.cos(angle)-z*Math.sin(angle);
    if (v > line[i%size]) {
      line[i%size] = v;
      if (relief) relief[i%size] = (field[i]-base[i])*Math.cos(angle);
    }
  }
  return line;
}
const floor = skyline(base);
const results = {};
for (const [name,strokes] of Object.entries(inputs)) {
  const field = terrain(strokes.map(s=>s.map(([x,y,t])=>({x,y,t}))));
  const relief = [];
  const h = skyline(field,relief).map((v,i)=>v-floor[i]);
  writeFileSync(out+'/'+name+'.csv','x_world,height_above_base,local_relief\n'+
    h.map((v,i)=>[(i/last-.5)*width,v,relief[i]].join(',')).join('\n')+'\n');
  // Find local maxima over the entire width. Merge shoulders if their
  // intervening saddle is shallower than 15% of the lower maximum.
  const peaks = [];
  function valley(a,b) {
    const low = Math.min(h[a],h[b]);
    const bottom = Math.min(...h.slice(a,b+1));
    // Conservative check: use the local inclined base directly below the
    // lower visible peak, including the portion hidden by the far edge.
    const localBaseHeight = relief[h[a] <= h[b] ? a : b];
    return {bottom,depth:low-bottom,ratio:(low-bottom)/low,
      localBaseHeight,localRatio:(low-bottom)/localBaseHeight};
  }
  for (let i=1; i<last; i++) {
    if (h[i]<=0 || h[i]<=h[i-1] || h[i]<h[i+1]) continue;
    while (peaks.length && valley(peaks.at(-1),i).ratio<.15 && h[peaks.at(-1)]<h[i]) peaks.pop();
    if (!peaks.length || valley(peaks.at(-1),i).ratio>=.15) peaks.push(i);
  }
  results[name] = {
    peaks:peaks.map(i=>({col:i,x:(i/last-.5)*width,height:h[i]})),
    valleys:peaks.slice(1).map((b,i)=>valley(peaks[i],b))
  };
}

const lift = (field,i) => field[i]-base[i];
const p = (x,y,t=0)=>({x,y,t});
function line(length,time) {
  const field = terrain([[p(.5,.1),p(.5,.1+length,time)]]);
  return Math.max(...field.map((_,i)=>lift(field,i)));
}
const bend = terrain([[p(.2,.2),p(.2,.8,300),p(.8,.8,600)]]);
const at = (x,y) => lift(bend,Math.round(y*last)*size+Math.round(x*last));
const onlyUpright = terrain([[p(.2,.2),p(.2,.8,300)]]);
const [left,center,right] = results.standard.peaks;
const metrics = {
  vertical:at(.2,.4),isolated:lift(onlyUpright,102*size+51),horizontal:at(.5,.8),
  short:line(.3,150),long:line(.7,350),longer:line(.8,400),
  fast:line(.5,0),slow:line(.5,1000),slower:line(.5,3000),
  slope:(base[0]-base.at(-1))/width,
  shift:Math.abs(results.shifted.peaks[1]?.x-center?.x)/width
};
const checks = {
  peaks:Object.values(results).every(r=>r.peaks.length===3 && r.valleys.every(v=>v.ratio>=.15 && v.localRatio>=.15)),
  centerHighest:center?.height>Math.max(left?.height,right?.height),
  shift:metrics.shift>=.1,
  turn:metrics.vertical===metrics.isolated && metrics.vertical>metrics.horizontal*2 && metrics.horizontal>0,
  length:metrics.longer>metrics.long && metrics.long>metrics.short,
  time:metrics.slow>metrics.fast && metrics.slow/metrics.fast<=1.30001 && metrics.slower===metrics.slow,
  slope:Math.abs(metrics.slope-.1)<1e-6
};
const report = JSON.stringify({results,metrics,checks},null,2);
writeFileSync(out+'/report.json',report);
console.log(metrics,checks);
assert.ok(Object.values(checks).every(Boolean));
