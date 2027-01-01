import {brushProfile,inkSide} from './ink-style.mjs';

// Paint a drop-sized footprint, a damp irregular lip and split longitudinal bristles.
// Unlike a white overlay, all gaps leave the underlying sheet (or prior ink) untouched.
const side=inkSide;
const mix=(a,b,t)=>a+(b-a)*t;
const pigment='#181818';
function random(x,y,s) {
  let n=(Math.imul(x|0,374761393)+Math.imul(y|0,668265263)+Math.imul(s|0,1274126177))|0;
  n=Math.imul(n^(n>>>13),1274126177);
  return ((n^(n>>>16))>>>0)/4294967295;
}
// Paper-space correlated irregularity: neighbouring samples share the same
// edge field rather than acquiring a new random seam at every input event.
function field(x,y,s,scale=22){
  const px=x/scale,py=y/scale,ix=Math.floor(px),iy=Math.floor(py);
  const u=px-ix,v=py-iy,fx=u*u*(3-2*u),fy=v*v*(3-2*v);
  return mix(mix(random(ix,iy,s),random(ix+1,iy,s),fx),
    mix(random(ix,iy+1,s),random(ix+1,iy+1,s),fx),fy);
}
// One tiny pigment tile per canvas context, not per stroke or sample. Fine
// pigment-density variation is anchored to paper with no actual erasing/painting white.
// Opaque wet pigment avoids darker overlap rings at sampling boundaries.
const patterns=new WeakMap();
function inkPattern(ctx,x,y,angle){
  let pattern=patterns.get(ctx);
  if(!pattern){
    const tile=document.createElement('canvas');tile.width=tile.height=96;
    const g=tile.getContext('2d'),data=g.createImageData(96,96);
    for(let iy=0;iy<96;iy++)for(let ix=0;ix<96;ix++){
      const i=(iy*96+ix)*4,n=random(ix,iy,221),fib=field(ix,iy,228,3);
      data.data[i]=data.data[i+1]=data.data[i+2]=Math.round(19+7*n+(fib>.90?8:0));
      data.data[i+3]=255;
    }
    g.putImageData(data,0,0);pattern=ctx.createPattern(tile,'repeat');patterns.set(ctx,pattern);
  }
  if(pattern?.setTransform && globalThis.DOMMatrix)
    pattern.setTransform(new DOMMatrix().rotate(-angle*180/Math.PI).translate(-x,-y));
  return pattern??pigment;
}
function footprint(ctx,r,wet,alpha,angle=-.37) {
  // One continuous ink gradient avoids nested concentric vector rings.
  ctx.save();ctx.rotate(angle);ctx.scale(1,.78);
  const g=ctx.createRadialGradient(0,0,r*.48,0,0,r*1.13);
  g.addColorStop(0,'#181818');g.addColorStop(.58,'#181818');
  g.addColorStop(.88,'rgba(24,24,24,.42)');g.addColorStop(1,'rgba(24,24,24,0)');
  ctx.fillStyle=g;ctx.globalAlpha=alpha*wet;
  ctx.beginPath();ctx.arc(0,0,r*1.13,0,Math.PI*2);ctx.fill();ctx.restore();
}
export function mark(ctx,a,b,previous) {
  const x=a.x*side,y=a.y*side,dx=(b.x-a.x)*side,dy=(b.y-a.y)*side;
  const distance=Math.hypot(dx,dy);
  const style=brushProfile(a,b,previous);
  if(distance<.01 && a!==b && !style.dwell)return;
  const prev=previous?brushProfile(previous,a):brushProfile(a,a);
  ctx.save();
  ctx.translate(x,y);
  ctx.rotate(distance>.01?Math.atan2(dy,dx):0);
  const alpha=ctx.globalAlpha;
  const left=prev.radius,right=style.radius,dry=style.dryness;
  if(distance<.01) {
    const radius=a===b?style.radius:Math.min(35,style.radius*(.82+.44*Math.sqrt(style.dwell)));
    footprint(ctx,radius,a===b?1:.72,alpha);
    ctx.restore();
    return;
  }

  const wet=1-dry,cs=dx/distance,sn=dy/distance;
  const wetPigment=inkPattern(ctx,x,y,Math.atan2(dy,dx));
  // Polygonal wet edge and continuous bristles. Edge jitter is generated in
  // paper coordinates; bounded sampling costs at most 80 points per strip.
  function strip(offset,width,opacity,seed,roughness=1.0,paint=pigment) {
    const steps=Math.min(79,Math.max(1,Math.ceil(distance/4)));
    function edgeAt(i,sign){
      const t=i/steps,along=distance*t,px=x+cs*along,py=y+sn*along,r=mix(left,right,t);
      const sway=(field(px,py,seed,36)-.5)*.13*r;
      const f=field(px,py,seed+11,13);
      const fine=(random(px,py,seed+21)-.5)*.65;
      const w=Math.max(.34,width*r*(.94+.22*f)+roughness*fine);
      return [along+((i===0)?-.65:(i===steps?.65:0)),offset*r+sway+sign*w];
    }
    ctx.globalAlpha=alpha*opacity;
    // All grooves are exposed underlying paper, not light/white overpainting.
    ctx.fillStyle=paint;
    ctx.beginPath();
    for(let i=0;i<=steps;i++){const q=edgeAt(i,-1);i?ctx.lineTo(...q):ctx.moveTo(...q);}
    for(let i=steps;i>=0;i--)ctx.lineTo(...edgeAt(i,1));
    ctx.closePath();ctx.fill();
  }
  const transition=Math.max(0,Math.min(1,(dry-.24)/.71));
  const solid=1-transition*transition*(3-2*transition);
  if(solid>.015){
    strip(0,1.05,.12*wet,8,.65);
    strip(0,.91,solid,8,1.2,wetPigment);
    if(solid>.75){
      // Retain connectivity through turns; pressure/lift alter the radius.
      ctx.globalAlpha=alpha*solid;ctx.fillStyle=wetPigment;
      ctx.beginPath();ctx.ellipse(distance,0,right*.58,right*.85,0,0,Math.PI*2);ctx.fill();
    }
  }
  if(dry>.24){
    // Bristles bunch naturally; broad groups and thin wisps carry ink.
    // An individual group may narrow almost to a hair but tracks the same
    // local paper field across all samples. Different seed/width, no equal bars.
    const groups=[[-.86,.037],[-.74,.065],[-.58,.115],[-.38,.048],[-.25,.087],
      [-.06,.067],[.13,.11],[.31,.045],[.45,.095],[.64,.055],[.77,.035]];
    for(let i=0;i<groups.length;i++){
      const [offset,w]=groups[i];
      strip(offset,w,Math.min(1,.70+transition*.44),31+i*37,.7);
    }
  }
  // Very small capillary tongues at the two edges; restricted to the current
  // stroke footprint. The source paper microscopy informs size hierarchy,
  // but no external bitmap is copied into the game.
  const count=Math.min(90,Math.max(1,Math.ceil(distance/5.5)));
  ctx.lineCap='round';
  ctx.strokeStyle=pigment;
  for(let i=0;i<count;i++){
    const t=(i+.21+.49*random(x,y,41+i))/count;
    const r=mix(left,right,t), along=distance*t;
    for(const sign of [-1,1]){
      const n=random(x+along,y+sign*17,108+i);
      if(n<.21+.32*dry)continue;
      const edge=sign*r*(.88+.16*n);
      const length=.4+2.3*n*(.65+.35*wet);
      ctx.globalAlpha=alpha*(.08+.22*wet)*n;
      ctx.lineWidth=.40+.65*n;
      ctx.beginPath();
      ctx.moveTo(along,edge);
      ctx.lineTo(along+(n-.5)*3,edge+sign*length);
      ctx.stroke();
    }
  }
  ctx.restore();
}
export function write(ctx,strokes) {
  for(const stroke of strokes)stroke.forEach((p,i)=>mark(ctx,stroke[i-1]??p,p,stroke[i-2]));
}
