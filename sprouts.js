import {size} from './terrain.mjs';

// At the overhead camera angle the paper and grid have identical extents.
export function drawSprouts(ctx, plants) {
  ctx.save();
  ctx.scale(ctx.canvas.width/(size-1),ctx.canvas.height/(size-1));
  ctx.lineCap='round';
  for (const i of plants) {
    const x=i%size, y=Math.floor(i/size);
    const up=y<5 ? 1 : -1;
    ctx.beginPath();
    ctx.moveTo(x,y);
    ctx.lineTo(x,y+up*3.2);
    ctx.strokeStyle='#f6f3df';
    ctx.lineWidth=1.65;
    ctx.stroke();
    ctx.strokeStyle='#203b29';
    ctx.lineWidth=.8;
    ctx.stroke();
    for (const side of [-1,1]) {
      ctx.beginPath();
      ctx.ellipse(x+side*1.02,y+up*(side===1?3.35:2.45),1.56,.83,side*up*.6,0,2*Math.PI);
      ctx.lineWidth=.42;
      ctx.strokeStyle='#f6f3df';
      ctx.stroke();
      ctx.fillStyle=side===1?'#638440':'#24472e';
      ctx.fill();
    }
  }
  ctx.restore();
}
