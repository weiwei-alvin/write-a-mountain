import { sheet } from './paper.js';
import { terrain } from './terrain.mjs';

const address = 'https://weiwei-alvin.github.io/write-a-mountain/';

function drawInk(ctx, strokes, center) {
  ctx.save();
  ctx.translate(center-178, 30);
  ctx.scale(356,356);
  ctx.lineCap = ctx.lineJoin = 'round';
  ctx.lineWidth = 24/1440;
  ctx.strokeStyle = ctx.fillStyle = '#202020';
  for (const stroke of strokes) {
    if (!stroke.length) continue;
    const first = stroke[0];
    ctx.beginPath();
    ctx.arc(first.x,first.y,ctx.lineWidth/2,0,2*Math.PI);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(first.x,first.y);
    for (const p of stroke) ctx.lineTo(p.x,p.y);
    ctx.stroke();
  }
  ctx.restore();
}

export function installSave(world, currentView) {
  const save = document.querySelector('#save');
  const dialog = document.querySelector('#picture');
  const image = dialog.querySelector('img');
  const link = dialog.querySelector('a');
  let revision = 0, preview;
  function clear() {
    revision++;
    dialog.close();
    image.removeAttribute('src');
    link.removeAttribute('href');
    save.disabled = false;
  }
  save.onclick = async () => {
    const id = ++revision;
    save.disabled = true;
    try {
      const {mountain,water} = structuredClone({mountain:world.mountain,water:world.water});
      const canvas = document.createElement('canvas');
      canvas.width = 1080;
      canvas.height = 1590;
      const ctx = canvas.getContext('2d');
      for (const y of [-690,390,1470]) ctx.drawImage(sheet,0,y,1080,1080);
      const live = currentView();
      if (mountain.length) {
        // Before Raise, preview only this snapshot without touching the live camera.
        if (!live && !preview) {
          const {createView} = await import('./view.js');
          if (id !== revision) return;
          preview = createView(document.createElement('canvas'));
        }
        const frame = document.createElement('canvas');
        frame.width = frame.height = live ? document.querySelector('#model').width : 960;
        (live ?? preview).capture(frame.getContext('2d'),live ? null : terrain(mountain));
        ctx.drawImage(frame,0,390,1080,1080);
      }
      drawInk(ctx,mountain,water.length ? 332 : 540);
      if (water.length) drawInk(ctx,water,748);
      ctx.fillStyle = '#766c5545';
      ctx.fillRect(64,1470,952,2);
      ctx.fillStyle = '#202b2b';
      ctx.font = '42px Georgia, serif';
      ctx.fillText('Write a Mountain',64,1542);
      ctx.textAlign = 'right';
      ctx.font = '24px sans-serif';
      ctx.fillText(address,1016,1538,560);
      const url = canvas.toDataURL('image/png');
      if (id !== revision) return;
      link.href = url;
      // Safari may ignore download without reporting an error. Keep a real image available.
      const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
        (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) ||
        /Version\/.*Safari/.test(navigator.userAgent);
      if (apple || !('download' in link)) {
        image.src = url;
        dialog.showModal();
      } else {
        link.click();
      }
    } catch (error) {
      console.error(error);
      if (id === revision) alert('Could not save the picture. Please try again.');
    } finally {
      if (id === revision) save.disabled = false;
    }
  };
  return clear;
}
