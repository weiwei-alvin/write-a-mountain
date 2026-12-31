import {size,width} from './terrain.mjs';

// Build one paper-space rubbing per terrain. No screen-space randomness during orbit.
export function rub(canvas, heights) {
  const ctx = canvas.getContext('2d');
  const last = size-1;
  const scale = canvas.width/last;
  const relief = Float32Array.from(heights,(h,i)=>Math.max(0,h+.10*width*(Math.floor(i/size)/last-.5)));
  let seed = 619;
  const rand = () => ((seed = (Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  ctx.setTransform(scale,0,0,scale,0,0);
  ctx.fillStyle='#808080';
  ctx.fillRect(0,0,last,last);
  ctx.lineCap='round';
  // Bristles in a bundle share the same downhill path. Break their tips at different lengths.
  for (let k=0;k<6800;k++) {
    let x=rand()*last, y=rand()*last;
    if (relief[Math.round(y)*size+Math.round(x)]<.008) continue;
    const offset=1.25*(rand()-.5);
    const path=[];
    const len=3+rand()**2*13;
    for (let j=0;j<len;j++) {
      const col=Math.round(x),row=Math.round(y);
      if (col<1 || row<1 || col>=last || row>=last) break;
      const i=row*size+col;
      if (relief[i]<.002) break;
      const dx=relief[i-1]-relief[i+1], dy=relief[i-size]-relief[i+size];
      const angle=Math.atan2(dy,dx)+offset+ .48*Math.sin(x*.64+y*.46)+.52*(rand()-.5);
      const u=Math.cos(angle),v=Math.sin(angle);
      path.push([x,y,u,v]);
      x+=u; y+=v;
    }
    if (path.length<3) continue;
    const dark=rand()<.56;
    for (let bristle=0;bristle<5;bristle++) {
      const d=(bristle-2)*.36;
      ctx.beginPath();
      const end=path.length*(.6+.4*rand());
      for (let j=0;j<end;j++) {
        const [px,py,u,v]=path[j];
        const r=d*(1-j/end*.55)+.28*(rand()-.5);
        ctx.lineTo(px-v*r,py+u*r);
      }
      ctx.lineWidth=bristle===2 ? 1.35 : .14+.25*rand();
      ctx.strokeStyle=dark?'#101010':'#fff';
      ctx.globalAlpha=bristle===2 ? .27 : .35+.47*rand();
      ctx.stroke();
    }
  }
  // Small deposits of ink interrupt the long combed strokes.
  ctx.fillStyle='#141414';
  for (let k=0;k<2300;k++) {
    const x=rand()*last, y=rand()*last;
    if (relief[Math.round(y)*size+Math.round(x)]<.032) continue;
    for (let j=0;j<7;j++) {
      ctx.globalAlpha=.22+.56*rand();
      ctx.beginPath();
      ctx.ellipse(x+rand()*3,y+rand()*1.5,.22+rand()*.62,.15+rand()*.28,-.3,0,Math.PI*2);
      ctx.fill();
    }
  }
  ctx.globalAlpha=1;
}
