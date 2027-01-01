import {size} from './terrain.mjs';
import {createRelief,surfaceAt,bakeRockWash,rockStrokeSeeds} from './landscape-art.mjs';

// One terrain-space ink atlas per actual height field; no per-frame canvas work.
// Layer 1 broad pigment pools, layer 2 fractured downhill cun strokes, layer 3
// small broken ink deposits and paper threads. All are deterministic.
export function rub(canvas,heights) {
  const ctx=canvas.getContext('2d'),last=size-1,scale=canvas.width/last;
  const relief=createRelief(heights),tones=bakeRockWash(relief);
  const tile=document.createElement('canvas');
  tile.width=tile.height=size;
  const t=tile.getContext('2d'),pixels=t.createImageData(size,size);
  for(let i=0;i<tones.length;i++){
    const k=i*4,v=tones[i];pixels.data[k]=pixels.data[k+1]=pixels.data[k+2]=v;pixels.data[k+3]=255;
  }
  t.putImageData(pixels,0,0);
  ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=1;
  // Match cell-centre coordinates to the same UVs used by the terrain shader.
  ctx.drawImage(tile,0,0,canvas.width,canvas.height);
  ctx.setTransform(scale,0,0,scale,0,0);
  ctx.lineCap='round';ctx.lineJoin='round';
  const rand=(k,j)=>{let v=Math.imul(k+1,2654435761)^Math.imul(j+19,1597334677);v=Math.imul(v^(v>>>15),2246822519);return((v^(v>>>13))>>>0)/4294967295;};
  for(const mark of rockStrokeSeeds(relief)){
    let {x,y,length,width:w,angle,offset,alpha,dark,seed}=mark;
    const path=[];
    for(let j=0;j<length;j++){
      if(x<1||y<1||x>=last||y>=last)break;
      const surface=surfaceAt(relief,x,y);
      if(surface.height<.008||surface.slope<.0008)break;
      const target=surface.angle+offset+.32*(rand(seed,j)-.5);
      // Bend smoothly with terrain, limiting abrupt changes and broken strokes.
      angle+=Math.atan2(Math.sin(target-angle),Math.cos(target-angle))*.48;
      const step=.82+rand(seed,20+j)*.55;
      path.push([x,y,Math.cos(angle),Math.sin(angle)]);
      x+=Math.cos(angle)*step;y+=Math.sin(angle)*step;
    }
    if(path.length<3)continue;
    ctx.lineWidth=w;ctx.strokeStyle=dark?'#171914':'#ece7da';ctx.globalAlpha=alpha;
    // Interrupted ink patches; never comb entire ridge in parallel bristles.
    ctx.beginPath();
    for(let j=0;j<path.length;j++){
      const [px,py]=path[j];
      if(j===0||rand(seed,52+j)<.15)ctx.moveTo(px,py);else ctx.lineTo(px,py);
    }
    ctx.stroke();
    // A few offset dry-paper threads on broad strokes, rather than on all ridges.
    if(w>1.45 && rand(seed,92)>.34){
      ctx.globalAlpha=.19;ctx.lineWidth=.26+rand(seed,93)*.29;ctx.strokeStyle=dark?'#e3dac9':'#383d37';
      ctx.beginPath();
      const offset=(rand(seed,95)-.5)*w;
      for(let j=1;j<path.length;j++){
        const [px,py,u,v]=path[j];if(j===1||rand(seed,100+j)<.35)ctx.moveTo(px-v*offset,py+u*offset);else ctx.lineTo(px-v*offset,py+u*offset);
      }
      ctx.stroke();
    }
  }
  ctx.globalAlpha=1;ctx.setTransform(1,0,0,1,0,0);
}
