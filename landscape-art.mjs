// Surface-only study. No world mutation, geometry displacement, rain or plant rules.
import {size,width} from './terrain.mjs';
const last=size-1;
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
const mix=(a,b,t)=>a+(b-a)*t;
const fade=t=>t*t*(3-2*t);
const hash=(x,y,s=0)=>{
  let v=(Math.imul(x|0,374761393)+Math.imul(y|0,668265263)+Math.imul(s|0,1274126177))|0;
  v=Math.imul(v^(v>>>13),1274126177);return ((v^(v>>>16))>>>0)/4294967295;
};
function noise(x,y,s) {
  const a=Math.floor(x),b=Math.floor(y),u=fade(x-a),v=fade(y-b);
  return mix(mix(hash(a,b,s),hash(a+1,b,s),u),mix(hash(a,b+1,s),hash(a+1,b+1,s),u),v);
}
export function createRelief(heights) {
  if(heights.length!==size*size)throw Error('Incorrect landscape grid');
  return Float32Array.from(heights,(h,i)=>Math.max(0,h+.10*width*(Math.floor(i/size)/last-.5)-1e-8));
}
const at=(a,x,y)=>a[Math.round(clamp(y,0,last))*size+Math.round(clamp(x,0,last))];
export function surfaceAt(relief,x,y) {
  const h=at(relief,x,y);
  const gx=(at(relief,x+3,y)-at(relief,x-3,y))/6;
  const gy=(at(relief,x,y+3)-at(relief,x,y-3))/6;
  const slope=Math.hypot(gx,gy);
  // A positive residual is a hollow; a negative residual is a ridge shoulder.
  const hollow=(at(relief,x+8,y)+at(relief,x-8,y)+at(relief,x,y+8)+at(relief,x,y-8))*.25-h;
  return {height:h,gx,gy,slope,hollow,angle:slope>1e-7?Math.atan2(-gy,-gx):0};
}
export function bakeRockWash(relief) {
  const tones=new Uint8Array(size*size);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const {height:h,slope,hollow,angle}=surfaceAt(relief,x,y);
    if(h<.00001){tones[y*size+x]=128;continue;}
    const broad=noise(x/20,y/19,17)-.5;
    const warp=(noise(x/11,y/15,19)-.5)*6;
    // Slanted, irregular mineral facets; not a repeated texture or displacement.
    const across=x*Math.cos(angle+.85)+y*Math.sin(angle+.85);
    const along=x*Math.cos(angle)+y*Math.sin(angle);
    const patch=noise((across+warp)/6.5,along/16,23)-.5;
    const small=noise((x+warp)/3.5,(y-warp)/5.5,29)-.5;
    const r=clamp(h/.045),steep=clamp(slope/.018);
    const hollowTone=clamp(hollow*8,-.32,.32);
    const ink=128+255*r*(.38*broad+.29*patch+.10*small-.45*hollowTone*steep);
    tones[y*size+x]=Math.round(clamp(ink,30,224));
  }
  return tones;
}
// Sparse, multi-scale, broken cun marks. Seed locations come only from real relief.
// All strokes follow the local downhill gradient, with controlled cross-slope deviations.
export function rockStrokeSeeds(relief) {
  const rows=[];
  for(let k=0;k<5400;k++){
    const x=1+hash(k,0,31)*(last-2),y=1+hash(k,1,31)*(last-2);
    const {height:h,slope,hollow,angle}=surfaceAt(relief,x,y);
    if(h<.018||slope<.0017)continue;
    const r=hash(k,2,31), broad=r<.19, fine=r>.72;
    const length=broad?8+13*hash(k,3,31):fine?2+4*hash(k,3,31):4+8*hash(k,3,31);
    const span=broad?1.4+1.3*hash(k,4,31):fine?.26+.4*hash(k,4,31):.72+.75*hash(k,4,31);
    const offset=(hash(k,5,31)-.5)*(broad?.95:1.5);
    // Shadow deposits predominate in hollows; broken paper lines on convex ribs.
    const dark=hash(k,6,31)<clamp(.68+hollow*5,.4,.9);
    const alpha=broad?.12+.16*hash(k,7,31):.20+.26*hash(k,7,31);
    rows.push({x,y,length,width:span,angle:angle+offset,offset,alpha,dark,seed:k});
  }
  return rows;
}
