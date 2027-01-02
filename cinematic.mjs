// A03: a visual camera plan. Never modify the world height field.
import {size,width} from './terrain.mjs';
const max=size-1, step=width/max;
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const mix=(a,b,t)=>a+(b-a)*t;
const ease=x=>x*x*(3-2*x);
const between=(t,a,b)=>ease(clamp((t-a)/(b-a)));
export const END_MS=4000;
export const BURST_MS=2750;
export function burstPose(plan,elapsed,instant=false){
 const t=instant?BURST_MS:clamp(elapsed,0,BURST_MS);
 // The ink lies still after the gaze reaches ground level. Fast thrust,
 // then a shorter distance of gradual settling without a second bounce.
 const thrust=between(t,1600,2040);
 const settle=between(t,1840,2610);
 return {
  tilt:plan.tilt*(.78*between(t,240,1120)+.22*between(t,1600,2500)),
  yaw:plan.yaw*(.6*between(t,400,1120)+.4*between(t,1600,2660))||0,
  scale:mix(.001,1,.84*thrust+.16*settle),
  ink:1-between(t,1600,2040),focus:between(t,1600,2500),done:t>=BURST_MS
 };
}
const rad=v=>v*Math.PI/180;
const point=(i,field)=>({x:(i%size/max-.5)*width,y:field[i],z:(Math.floor(i/size)/max-.5)*width});
function relief(field,x,y){return field[y*size+x]+.1*(y/max-.5)*width;}
function heightAt(field,x,z){
 const u=(x/width+.5)*max,v=(z/width+.5)*max;
 if(u<0||v<0||u>max||v>max)return -Infinity;
 const x0=Math.floor(u),y0=Math.floor(v),x1=Math.min(max,x0+1),y1=Math.min(max,y0+1);
 return mix(mix(field[y0*size+x0],field[y0*size+x1],u-x0),mix(field[y1*size+x0],field[y1*size+x1],u-x0),v-y0);
}
function prominentPeaks(field,highest){
 if(highest<.04)return [];
 const candidates=[];
 for(let row=0;row<size;row++)for(let col=0;col<size;col++){
  const h=relief(field,col,row);
  if(h<Math.max(.035,highest*.36))continue;
  let summit=true;
  for(let dy=-1;dy<=1&&summit;dy++)for(let dx=-1;dx<=1;dx++){
   const x=col+dx,y=row+dy;
   if(x<0||x>max||y<0||y>max)continue;
   if(relief(field,x,y)>h+1e-8){summit=false;break;}
  }
  if(summit)candidates.push({index:row*size+col,h});
 }
 candidates.sort((a,b)=>b.h-a.h||a.index-b.index);
 const peaks=[];
 for(const c of candidates){
  const p=point(c.index,field);
  // Distinct lateral ridges, not a count of all local extrema along one stroke.
  if(peaks.some(q=>Math.abs(p.x-q.x)<.14||Math.hypot(p.x-q.x,p.z-q.z)<.22))continue;
  peaks.push(p);if(peaks.length===7)break;
 }
 return peaks.sort((a,b)=>a.x-b.x);
}
function visible(field,p,yaw,tilt){
 const slope=Math.cos(tilt)/Math.max(.01,Math.sin(tilt)),dx=Math.sin(yaw),dz=Math.cos(yaw);
 for(let d=step*2;d<width*1.5;d+=step*2){
  const sample=heightAt(field,p.x+d*dx,p.z+d*dz);
  if(!Number.isFinite(sample))return true;
  if(sample>p.y+d*slope+.018)return false;
 }
 return true;
}
function selectYaw(field,peaks){
 if(peaks.length<2)return 0;
 const front=peaks.filter(p=>visible(field,p,0,rad(70)));
 if(front.length<2)return 0;
 const gaps=(yaw)=>front.slice(1).map((p,i)=>(p.x-front[i].x)*Math.cos(yaw)-(p.z-front[i].z)*Math.sin(yaw));
 const baseline=Math.min(...gaps(0));
 if(baseline<.11)return 0;
 // A slight oblique reveal supplies a second visual plane only when the
 // actual separate summit anchors stay visible and in the same order.
 let best=0,score=-Infinity;
 for(const yaw of [rad(-12),rad(12),rad(-8),rad(8)]){
  const gap=Math.min(...gaps(yaw));
  if(gap<Math.max(.10,baseline*.85)||front.some(p=>!visible(field,p,yaw,rad(68))))continue;
  const s=gap+Math.abs(yaw)*.08;
  if(s>score+1e-6){best=yaw;score=s;}
 }
 return best;
}
export function prepareCinematic(field){
 if(!field||field.length!==size*size)throw new RangeError('Incorrect field');
 // One packed, conservative envelope per occupied 16×16 cell block gives
 // a small bound set for per-frame fitting, not a 65k vertex scan every frame.
 const blocks=[];
 let highest=0;
 for(let row=0;row<size;row+=16)for(let col=0;col<size;col+=16){
  let x0=Infinity,y0=Infinity,z0=Infinity,x1=-Infinity,y1=-Infinity,z1=-Infinity;
  for(let y=row;y<Math.min(size,row+16);y++)for(let x=col;x<Math.min(size,col+16);x++){
   const z=(y/max-.5)*width,wx=(x/max-.5)*width,h=field[y*size+x],r=h+.1*z;
   highest=Math.max(highest,r);
   if(r<.004)continue;
   x0=Math.min(x0,wx);x1=Math.max(x1,wx);z0=Math.min(z0,z);z1=Math.max(z1,z);
   // Include real foot/valley level as well as the actual relief.
   y0=Math.min(y0,h,-.1*z);y1=Math.max(y1,h,-.1*z);
  }
  if(Number.isFinite(x0))blocks.push([x0,y0,z0,x1,y1,z1]);
 }
 const peaks=prominentPeaks(field,highest),yaw=selectYaw(field,peaks);
 return {blocks,peaks,yaw,tilt:rad(yaw===0?70:68)};
}
export function cinematicPose(plan,elapsed,reduced=false){
 const t=reduced?END_MS:clamp(elapsed,0,END_MS);
 return {
  // Tilt the camera first, revealing the ink still flat on the sheet.
  tilt:plan.tilt*(.78*between(t,250,1150)+.22*between(t,1150,3300)),
  yaw:plan.yaw*(.60*between(t,400,1150)+.40*between(t,2600,END_MS))||0,
  // The ink rests on the paper before the actual mesh slowly rises.
  scale:mix(.001,1,between(t,1150,3550)),
  ink:1-between(t,1200,2700),
  focus:between(t,1550,END_MS),
  done:t>=END_MS
 };
}
export function frameFor(plan,{yaw,tilt,scale=1,focus=0}){
 const cy=Math.cos(yaw),sy=Math.sin(yaw),ct=Math.cos(tilt),st=Math.sin(tilt);
 const extent=width*.5*(Math.abs(cy)+Math.abs(sy));
 const stock=Math.max(extent,extent*ct+st);
 if(!plan?.blocks.length||focus<=0)return {half:stock,targetX:0,targetY:0,bounds:null};
 // Camera right and up axes for YXZ rotation(tilt - pi/2, yaw, 0).
 const right=[cy,0,-sy],up=[-sy*ct,st,-cy*ct];
 let xmin=Infinity,xmax=-Infinity,ymin=Infinity,ymax=-Infinity;
 function project(b,axis,maximize){
  const y0=b[1]*scale,y1=b[4]*scale;
  return axis[0]*((axis[0]>=0)===maximize?b[3]:b[0])+
    axis[1]*((axis[1]>=0)===maximize?y1:y0)+axis[2]*((axis[2]>=0)===maximize?b[5]:b[2]);
 }
 for(const b of plan.blocks){
  xmin=Math.min(xmin,project(b,right,false));xmax=Math.max(xmax,project(b,right,true));
  ymin=Math.min(ymin,project(b,up,false));ymax=Math.max(ymax,project(b,up,true));
 }
 const fitted=Math.max((xmax-xmin)/1.68,(ymax-ymin)/1.54,.47);
 const tx=(xmin+xmax)*.5,ty=(ymin+ymax)*.5-.08*fitted;
 // Interpolate the crop and the center together. Neither alters the field.
 return {half:mix(stock,fitted,focus),targetX:tx*focus,targetY:ty*focus,bounds:{xmin,xmax,ymin,ymax}};
}
