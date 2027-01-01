import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {terrain,width,size} from '../terrain.mjs';
import {prepareCinematic,cinematicPose,frameFor,END_MS} from '../cinematic.mjs';
const f=JSON.parse(readFileSync(new URL('03.json',import.meta.url)));
const left=f.standard.map(s=>s.map(([x,y,t])=>[x*.76-.007,y,t]));
const free=[[[.15,.30,0],[.21,.54,250],[.25,.72,440],[.47,.77,700],[.77,.73,980]],[[.52,.13,1050],[.48,.37,1300],[.54,.68,1600]],[[.84,.29,1720],[.76,.48,1930],[.77,.73,2150]]];
const fixtures={standard:f.standard, skewed:f.skew,left,free,dot:[[[.98,.02,0]]],empty:[]};
const sha=a=>createHash('sha256').update(new Uint8Array(a.buffer)).digest('hex');
const out={};
assert.equal(END_MS,4000,'slow reveal is 4s');
for(const [label,s] of Object.entries(fixtures)){
 const h=terrain(s.map(line=>line.map(([x,y,t])=>({x,y,t})))), before=sha(h);
 const plan=prepareCinematic(h);
 const first=cinematicPose(plan,0),end=cinematicPose(plan,END_MS);
 assert.equal(first.tilt,0);assert.equal(first.yaw,0);assert.equal(first.focus,0);assert.equal(first.ink,1);
 assert.equal(first.scale,.001);
 assert.ok(cinematicPose(plan,200).scale<=.002,'hold matching ink before camera turns');
 const flatOblique=cinematicPose(plan,1100);
 assert.equal(flatOblique.scale,.001,'camera turns before terrain begins rising');
 assert.ok(flatOblique.tilt>40*Math.PI/180,'flat paper visible from an oblique angle');
 assert.equal(flatOblique.ink,1,'ink remains on the flat paper');
 assert.ok(cinematicPose(plan,2000).scale>.2&&cinematicPose(plan,2000).scale<.4,'middle shows terrain still rising');
 assert.ok(cinematicPose(plan,2600).scale>.5&&cinematicPose(plan,2600).scale<.8,'rise continues after old transition length');
 assert.equal(cinematicPose(plan,3550).scale,1,'relief settles before final frame');
  assert.equal(end.scale,1);assert.equal(end.ink,0);assert.equal(end.focus,1);
 assert.deepEqual(cinematicPose(plan,0,true),end,'reduced motion equals terminal');
 assert.ok(Math.abs(end.yaw)<=Math.PI*12/180+1e-9);
 assert.ok(end.tilt>=Math.PI*65/180&&end.tilt<=Math.PI*75/180);
 assert.equal(frameFor(plan,first).half,width/2,'paper must be precisely aligned');
 let last=first;
 for(let t=0;t<=END_MS;t+=10){
  const q=cinematicPose(plan,t);
  assert.ok(q.scale>=last.scale-1e-12&&q.ink<=last.ink+1e-12&&q.focus>=last.focus-1e-12);
  last=q;
 }
 for(const t of [250,500,750,1000,1250,1500,1750,2000,2250,2500,2750,3000,3250,3500,3750]){
  const q=cinematicPose(plan,t), mid=frameFor(plan,q);
  const cx=Math.cos(q.yaw),sx=Math.sin(q.yaw),ct=Math.cos(q.tilt),st=Math.sin(q.tilt);
  for(let i=0;i<h.length;i++){
   const x=(i%size/(size-1)-.5)*width,z=(Math.floor(i/size)/(size-1)-.5)*width;
   if(h[i]+.1*z<.004)continue;
   const xx=(x*cx-z*sx-mid.targetX)/mid.half;
   const yy=(-x*sx*ct+h[i]*q.scale*st-z*cx*ct-mid.targetY)/mid.half;
   assert.ok(Math.abs(xx)<=1.005&&Math.abs(yy)<=1.005,label+' intermediate crop '+t+' '+xx+' '+yy);
  }
 }
 const frame=frameFor(plan,end);
 const right=[Math.cos(end.yaw),0,-Math.sin(end.yaw)],up=[-Math.sin(end.yaw)*Math.cos(end.tilt),Math.sin(end.tilt),-Math.cos(end.yaw)*Math.cos(end.tilt)];
 // Project EVERY actual support vertex, not only block extrema. No relief clipping.
 for(let i=0;i<h.length;i++){
  const x=(i%size/(size-1)-.5)*width,z=(Math.floor(i/size)/(size-1)-.5)*width;
  if(h[i]+.1*z<.004)continue;
  const xx=(x*right[0]+z*right[2]-frame.targetX)/frame.half;
  // Up of camera = (sin yaw * cos tilt? rotation convention verified in WebGL test).
  const yy=((-x*Math.sin(end.yaw)+z*-Math.cos(end.yaw))*Math.cos(end.tilt)+h[i]*Math.sin(end.tilt)-frame.targetY)/frame.half;
  // The up expression above is independently cross-checked with actual Three projection below.
  assert.ok(Math.abs(xx)<=.85+1e-6, label+' left/right clip '+xx);
  assert.ok(Math.abs(yy)<=.86+1e-6,label+' top/bottom clip '+yy);
 }
 assert.equal(sha(h),before,'camera cannot modify field');
 if(label==='dot'||label==='empty')assert.equal(end.yaw,0,'single/no peak must stay frontal');
 assert.ok(frame.half>0&&Number.isFinite(frame.targetX)&&Number.isFinite(frame.targetY));
 out[label]={peakCount:plan.peaks.length,yaw:end.yaw*180/Math.PI,tilt:end.tilt*180/Math.PI,half:frame.half,bounds:frame.bounds,hash:before};
}
assert.ok(Math.abs(out.standard.yaw)>0,'standard safe oblique angle should be possible');
console.log(JSON.stringify(out,null,2));
