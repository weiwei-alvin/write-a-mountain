import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {WritingWorld} from '../world.mjs';
import {cinematicPose,prepareCinematic} from '../cinematic.mjs';

const hash=a=>createHash('sha256').update(ArrayBuffer.isView(a)?
  new Uint8Array(a.buffer):JSON.stringify(a)).digest('hex');
const strokes=paths=>paths.map(line=>line.map(([x,y,t])=>({x,y,t})));
const {standard,skew}=JSON.parse(readFileSync(new URL('./03.json',import.meta.url)));
const left=standard.map(line=>line.map(([x,y,t])=>[x*.76-.007,y,t]));
const free=[[[.15,.30,0],[.21,.54,250],[.25,.72,440],[.47,.77,700],[.77,.73,980]],
  [[.52,.13,1050],[.48,.37,1300],[.54,.68,1600]],[[.84,.29,1720],[.76,.48,1930],[.77,.73,2150]]];
const open=structuredClone(standard);
open[1].pop();
const water=strokes([[[.38,.2,0],[.38,.56,300]],[[.64,.22,400],[.64,.62,700]]]);
const results={};
for(const [name,lines] of Object.entries({standard,skew,left,free,open})){
  const w=new WritingWorld();
  w.mountain.push(...strokes(lines));
  const height=hash(w.raise()), plan=prepareCinematic(w.heights);
  let last=0;
  for(const t of [0,250,1150,1600,2400,3550,4000]){
    const pose=cinematicPose(plan,t);
    assert.ok(pose.scale>=last);
    if(t<=1150)assert.equal(pose.scale,.001);
    if(t>=3550)assert.equal(pose.scale,1);
    assert.equal(pose.done,t===4000);
    last=pose.scale;
  }
  w.continueWriting();
  w.water.push(...water);
  assert.ok(w.beginRain());
  const drops=hash(w.rain.drops);
  w.advanceFlow(5000);
  assert.equal(w.flow.tick,300);
  assert.equal(hash(w.heights),height);
  results[name]={height,drops,tick:w.flow.tick,depth:hash(w.flow.depth),
    absorbed:hash(w.flow.absorbed),budget:w.flow.budget()};
  assert.equal(drops,results.standard.drops);
}
assert.notEqual(results.open.depth,results.standard.depth);
console.log(JSON.stringify({water,results},null,2));
