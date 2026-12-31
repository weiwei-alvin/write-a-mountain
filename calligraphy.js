// Replay the same paper-space coordinates on the writing canvas and the PNG.
const side=1440;
function radius(a,b) {
  if (!a) return 12;
  const speed=side*Math.hypot(b.x-a.x,b.y-a.y)/Math.max(1,b.t-a.t);
  return 6+8/(1+speed*.48);
}

export function mark(ctx,a,b,prev) {
  const x=a.x*side,y=a.y*side,dx=(b.x-a.x)*side,dy=(b.y-a.y)*side;
  const distance=Math.hypot(dx,dy);
  if(distance<.01 && a!==b) return;
  ctx.save();
  ctx.translate(x,y);
  ctx.rotate(Math.atan2(dy,dx));
  const alpha=ctx.globalAlpha;
  const left=radius(prev,a),right=radius(a,b);
  // The central wash follows the pen. Its soft rim widens at slower turns.
  function sweep(scale,opacity) {
    const r=left*scale,s=right*scale;
    ctx.globalAlpha=alpha*opacity;
    ctx.fillStyle='#202020';
    ctx.beginPath();
    ctx.arc(0,0,r,Math.PI*.5,Math.PI*1.5);
    ctx.quadraticCurveTo(distance*.38,-(r+s)*.54,distance,-s);
    ctx.arc(distance,0,s,-Math.PI*.5,Math.PI*.5);
    ctx.quadraticCurveTo(distance*.38,(r+s)*.46,0,r);
    ctx.fill();
  }
  if(distance<.01) {
    ctx.fillStyle='#202020';
    ctx.beginPath();
    ctx.ellipse(0,0,11,9,-.45,0,Math.PI*2);
    ctx.fill();
  } else {
    sweep(1.21,.15);
    sweep(1.04,.4);
    sweep(.91,.97);
    if(distance>2) {
      for(let k=0;k<6;k++) {
        const phase=Math.sin((x+y)*.53+k*27);
        const sign=k%2?1:-1;
        const edge=sign*(k<4?1.04:.78);
        const t=.66+.32*phase;
        ctx.globalAlpha=alpha*(.22+.14*phase);
        ctx.strokeStyle=k<4?'#171717':'#e2e2e2';
        ctx.lineWidth=.9+phase*.45;
        ctx.beginPath();
        ctx.moveTo(0,left*edge);
        ctx.quadraticCurveTo(distance*t*.5,(left+right)*.5*(edge+.18*phase),
          distance*t,(left+(right-left)*t)*edge);
        ctx.stroke();
      }
    }
  }
  ctx.restore();
}

export function write(ctx,strokes) {
  for(const stroke of strokes) stroke.forEach((p,i)=>mark(ctx,stroke[i-1]??p,p,stroke[i-2]));
}
