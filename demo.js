import { example } from './example.mjs';

// The demonstration never receives the player's world, renderer or save canvas.
export function offerDemo(section) {
  const lifetime = new AbortController();
  let frame, expiry, layer;
  const timer = setTimeout(start,2000);
  function dismiss() {
    lifetime.abort();
    clearTimeout(timer);
    clearTimeout(expiry);
    cancelAnimationFrame(frame);
    layer?.remove();
  }
  // Let the very same event reach the paper (including its original coordinates).
  for (const type of ['pointerdown','keydown','click','wheel']) {
    document.addEventListener(type,dismiss,{capture:true,passive:true,signal:lifetime.signal});
  }
  function start() {
    if (document.hidden) return dismiss();
    const world = example();
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const trace = document.createElement('canvas');
    trace.width = trace.height = 720;
    const label = document.createElement('p');
    label.textContent = 'Demo · Draw anywhere to start';
    layer = document.createElement('div');
    layer.id = 'demo';
    layer.setAttribute('aria-hidden','true');
    layer.append(trace,label);
    section.append(layer);
    expiry = setTimeout(dismiss,7800);
    const ctx = trace.getContext('2d');
    ctx.scale(720,720);
    ctx.lineWidth = 1/60;
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.strokeStyle = '#343935';

    // Rendered by tests/render-29B.py from the same example and official camera.
    // Load the small static view first. Slow connections can skip the sequence.
    const peaks = new Image(), frames = new Image();
    peaks.src = './demo-peaks.webp';
    if (!reduced) frames.src = './demo-frames.webp';
    const startTime = performance.now();
    let previous = -1;
    function paint() {
      const elapsed = performance.now()-startTime;
      if (previous === -1) {
        traceInk(ctx,world.mountain,reduced ? 1460 : elapsed);
        if (reduced || elapsed >= 1460) previous = -2;
      }
      const t = (elapsed - 1600)/3000;
      const ready = frames.complete && frames.naturalWidth && !reduced;
      if ((reduced && elapsed>=600) || t>=1 || (!ready && t>=0)) {
        if (peaks.complete && peaks.naturalWidth) {
          ctx.drawImage(peaks,0,0,1,1);
          layer.dataset.phase='peaks';
          return;
        }
      }
      if (ready && t>=0) {
        const i = Math.min(35, Math.round(35*t));
        if (previous !== i) {
          const side = frames.naturalWidth/6;
          ctx.drawImage(frames,i%6*side,Math.floor(i/6)*side,side,side,0,0,1,1);
          previous = i;
        }
        if (i===35 && !peaks.naturalWidth) {
          layer.dataset.phase='peaks';
          return;
        }
      }
      frame=requestAnimationFrame(paint);
    }
    paint();
  }
}

function traceInk(ctx,paths,elapsed) {
  ctx.clearRect(0,0,1,1);
  for (const path of paths) {
    ctx.beginPath();
    ctx.moveTo(path[0].x,path[0].y);
    for (let i=1;i<path.length;i++) {
      const a=path[i-1], b=path[i];
      if (elapsed<a.t) break;
      const t=Math.min(1,(elapsed-a.t)/(b.t-a.t));
      ctx.lineTo(a.x+t*(b.x-a.x),a.y+t*(b.y-a.y));
    }
    ctx.stroke();
  }
}
