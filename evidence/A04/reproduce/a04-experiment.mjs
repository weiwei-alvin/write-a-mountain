import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {WritingWorld} from './world.mjs';
import {size, width} from './terrain.mjs';
import {rainVolume,cellArea,soilCapacity,flowHz} from './flow.mjs';
const out='../results';mkdirSync(out,{recursive:true});
const fixtures=JSON.parse(readFileSync('tests/03.json','utf8'));
const full=fixtures.standard,cut=structuredClone(full);cut[1].pop();
const water=[[[.5,.13,0],[.5,.8,250],[.45,.75,450]],[[.2,.4,600],[.4,.4,800],[.2,.7,1000]],[[.78,.28,1200],[.55,.5,1400]],[[.56,.4,1600],[.78,.72,1800]]];
const points=p=>p.map(s=>s.map(([x,y,t])=>({x,y,t})));
const hash=a=>createHash('sha256').update(ArrayBuffer.isView(a)?Buffer.from(a.buffer,a.byteOffset,a.byteLength):JSON.stringify(a)).digest('hex');
function summary(w){
 const d=w.flow.depth;let lakeCells=0,visibleCells=0,maxDepth=0,left=0,right=0;const mask=new Uint8Array(d.length);
 for(let i=0;i<d.length;i++){const y=Math.floor(i/size),x=i%size;assert.ok(Number.isFinite(d[i])&&d[i]>=0);maxDepth=Math.max(d[i],maxDepth);if(d[i]>=.002)visibleCells++;if(d[i]>=.01){lakeCells++;mask[i]=1;}if(y>=89&&y<=199&&x>59&&x<196&&x!==128){if(x<128)left+=d[i]*cellArea/rainVolume;else right+=d[i]*cellArea/rainVolume;}}
 const lakes=[];for(let i=0;i<mask.length;i++){if(!mask[i])continue;let stack=[i],cells=0,x0=size,x1=0,y0=size,y1=0;mask[i]=0;while(stack.length){const k=stack.pop(),x=k%size,y=Math.floor(k/size);cells++;x0=Math.min(x,x0);x1=Math.max(x,x1);y0=Math.min(y,y0);y1=Math.max(y,y1);for(const j of [k-size,k+size,...(x?[k-1]:[]),...(x<size-1?[k+1]:[])])if(mask[j]){mask[j]=0;stack.push(j);}}lakes.push({cells,x0,x1,y0,y1});}lakes.sort((a,b)=>b.cells-a.cells);
 const b=w.flow.budget(),error=Math.abs(b.rain-b.remaining-b.absorbed-b.outflow);assert.ok(error<1e-10);return {tick:w.flow.tick,seconds:w.flow.tick/flowHz,budget:b,error,visibleCells,lakeCells,maxDepth,valleyVolume:{left,right},lakeComponents:lakes,depthSHA:hash(d),soilSHA:hash(w.flow.absorbed)};
}
let referenceRain;
function run(name,fixture,save=true){
 const w=new WritingWorld();w.mountain.push(...points(fixture));w.raise();const h=hash(w.heights);w.continueWriting();w.water.push(...points(water));assert.ok(w.beginRain());const rain=hash(w.rain.drops);if(referenceRain)assert.equal(rain,referenceRain);else referenceRain=rain;
 const records=[];if(save){writeFileSync(out+'/'+name+'-height.f32',Buffer.from(w.heights.buffer));writeFileSync(out+'/'+name+'-drops.json',JSON.stringify(w.rain.drops));}
 for(const tick of [60,180,276,360,600,1200,1800,3600]){w.advanceFlow(tick*1000/flowHz);const row=summary(w);assert.equal(row.tick,tick);assert.equal(hash(w.heights),h);records.push(row);if(save&&[276,600,1800,3600].includes(tick)){writeFileSync(out+'/'+name+'-'+tick+'-depth.f64',Buffer.from(w.flow.depth.buffer));writeFileSync(out+'/'+name+'-'+tick+'-soil.f64',Buffer.from(w.flow.absorbed.buffer));}console.log(name,tick,'remaining',row.budget.remaining.toFixed(4),'out',row.budget.outflow.toFixed(4),'lake cells',row.lakeCells);}
 return {heightSHA:h,rainSHA:rain,dropCount:w.rain.drops.length,records};
}
const A=run('full',full),B=run('cut',cut);const repeat=run('repeat-full',full,false);assert.deepEqual(A,repeat);assert.notEqual(A.heightSHA,B.heightSHA);
const report={base:'bda41c712e339c4d5073e141c4ee28a4220efb9c',grid:size,worldWidth:width,rainVolume,cellArea,soilCapacity,flowHz,thresholds:{visible:0.002,lake:0.01},mountain:{full,cut},water,oneVariable:'cut[1].pop(): same three vertical strokes, omit final horizontal segment',rainSHA:referenceRain,deterministicReplay:true,cases:{full:A,cut:B}};
writeFileSync(out+'/experiment.json',JSON.stringify(report,null,2));
