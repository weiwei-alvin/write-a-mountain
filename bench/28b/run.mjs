import {mkdtempSync,readFileSync,writeFileSync,copyFileSync,rmSync,mkdirSync} from 'node:fs';
import {tmpdir,cpus} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {WritingWorld} from '../../world.mjs';
import {size} from '../../terrain.mjs';
import * as official from '../../flow.mjs';

const dir=process.argv[2]||'results-28b';
mkdirSync(dir,{recursive:true});
const save=(file,data)=>writeFileSync(join(dir,file),data);
const {standard}=JSON.parse(readFileSync(new URL('../../tests/03.json',import.meta.url)));
const cut=structuredClone(standard);
cut[1].pop();
assert.equal(size,256);
const fields=[standard,cut].map(paths=>{
  const world=new WritingWorld();
  world.mountain.push(...paths.map(s=>s.map(([x,y,t])=>({x,y,t}))));
  return world.raise();
});

// Keep the shipped module and its 256 grid unchanged. Run identical flow
// source in isolation, supplying only a different dimension for comparison.
async function comparison(){
  const tmp=mkdtempSync(join(tmpdir(),'flow28b-'));
  try {
    const file=join(tmp,'flow.mjs');
    copyFileSync(new URL('../../flow.mjs',import.meta.url),file);
    const terrain=new URL('../../terrain.mjs',import.meta.url);
    writeFileSync(join(tmp,'terrain.mjs'),"export {width} from '"+terrain.href+"'; export const size=128;");
    return await import(pathToFileURL(file));
  } finally {rmSync(tmp,{recursive:true});}
}
const rows=['grid,case,second,rain,remaining,outflow,absorbed,errorPercent'];
const summary={cpu:cpus()[0].model,node:process.version,grids:[]};
for(const [n,core] of [[256,official],[128,await comparison()]]){
  const ref=x=>Math.round(x*255/(n-1));
  const inputs=fields.map(h=>n===256?h:Float32Array.from({length:n*n},(_,i)=>
    h[ref(Math.floor(i/n))*256+ref(i%n)]));
  const rain=new Float64Array(n*n);
  let cells=0;
  for(let i=0;i<rain.length;i++){
    const x=ref(i%n),y=ref(Math.floor(i/n));
    if(x>=77&&x<179&&y>=82&&y<138){rain[i]=1;cells++;}
  }
  for(let i=0;i<rain.length;i++) rain[i]/=cells*240;
  const warm=new core.Flow(inputs[0]);
  for(let t=0;t<360;t++) warm.step(t<240?rain:null);

  function run(which){
    const flow=new core.Flow(inputs[which]);
    const name=which?'cut':'standard';
    let maxError=0;
    const ms=new Float64Array(3600);
    for(let t=0;t<3600;t++){
      const input=t<240?rain:null;
      const start=performance.now();
      flow.step(input);
      ms[t]=performance.now()-start;
      if((t+1)%60) continue;
      const b=flow.budget(),expected=Math.min(1,(t+1)/240);
      const err=100*Math.abs(b.remaining+b.outflow+b.absorbed-expected)/expected;
      assert.ok(Math.abs(b.rain-expected)<1e-10 && err<=1);
      maxError=Math.max(maxError,err);
      rows.push([n,name,(t+1)/60,b.rain,b.remaining,b.outflow,b.absorbed,err].join(','));
    }
    const depth=flow.depth;
    assert.ok(depth.every(v=>Number.isFinite(v)&&v>=0));
    const mask=Uint8Array.from(depth,v=>v>=.01);
    const lakes=[],valleys=[0,0];
    for(let i=0;i<depth.length;i++){
      const x=ref(i%n),y=ref(Math.floor(i/n));
      if(y>=89&&y<=199&&x>59&&x<196&&x!==128)
        valleys[+(x>128)]+=depth[i]*(core.cellArea/core.rainVolume);
      if(!mask[i]) continue;
      const stack=[i];mask[i]=0;
      let min=255,max=0,count=0;
      while(stack.length){
        const j=stack.pop(),col=ref(j%n);
        count++;min=Math.min(min,col);max=Math.max(max,col);
        for(const k of [j-1,j+1,j-n,j+n]){
          if(!mask[k]||Math.abs(k%n-j%n)>1) continue;
          mask[k]=0;stack.push(k);
        }
      }
      lakes.push({count,min,max});
    }
    lakes.sort((a,b)=>a.min-b.min);
    save(n+'-'+name+'-ms.json',JSON.stringify([...ms]));
    const stats=a=>{
      a.sort();
      return {median:(a[a.length/2-1]+a[a.length/2])/2,p95:a[Math.ceil(.95*a.length)-1]};
    };
    return {all:stats(ms.slice()),wet:stats(ms.slice(0,240)),maxError,lakes,valleys,budget:flow.budget()};
  }
  const full=run(0),open=run(1);
  const reduction=full.valleys.map((v,i)=>100*(1-open.valleys[i]/v));
  const result={n,cells,full,open,reduction};
  summary.grids.push(result);
  console.log(JSON.stringify(result));
}
save('budget.csv',rows.join('\n')+'\n');
save('summary.json',JSON.stringify(summary,null,2));
for(const {full,reduction} of summary.grids){
  assert.ok(full.lakes.length===2 && full.lakes[0].max<128 && full.lakes[1].min>128);
  assert.ok(Math.max(...reduction)>=30);
}
