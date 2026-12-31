import {drawSprouts} from './sprouts.js';
import { sheet } from './paper.js';
import { terrain } from './terrain.mjs';

const address = 'https://weiwei-alvin.github.io/write-a-mountain/';

function drawInk(ctx, strokes, center, side=356) {
  ctx.save();
  ctx.translate(center-side/2, 208-side/2);
  ctx.scale(side,side);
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
  const status = dialog.querySelector('p');
  let revision = 0, preview;
  function clear() {
    revision++;
    dialog.close();
    image.hidden = link.hidden = true;
    image.removeAttribute('src');
    link.removeAttribute('href');
    save.disabled = false;
  }
  dialog.onclose = () => {
    if (!dialog.open) clear();
  };
  save.onclick = async () => {
    clear();
    const id = ++revision;
    save.disabled = true;
    try {
      status.textContent = 'Preparing your picture…';
      dialog.showModal();
      const {mountain,water,wood,seedlings} = structuredClone({mountain:world.mountain,water:world.water,wood:world.wood,seedlings:world.seedlings});
      const canvas = document.createElement('canvas');
      canvas.width = 1080;
      canvas.height = 1590;
      // Let the dialog paint before rendering the captured strokes.
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      if (id !== revision || !dialog.open) return;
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
        if (seedlings.length) drawSprouts(frame.getContext("2d"),seedlings);
        ctx.drawImage(frame,0,390,1080,1080);
      }
      if (wood.length) {
        [mountain,water,wood].forEach((lines,i)=>drawInk(ctx,lines,200+i*340,310));
      } else {
        drawInk(ctx,mountain,water.length ? 332 : 540);
        if (water.length) drawInk(ctx,water,748);
      }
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
      if (!dialog.open || !url.startsWith('data:image/png')) throw Error('PNG export failed');
      image.src = url;
      await image.decode();
      if (id !== revision || !dialog.open) return;
      image.hidden = false;
      link.href = url;
      link.hidden = !('download' in link);
      // A browser may silently block automatic downloads. Always leave the original PNG accessible.
      const touch = matchMedia('(pointer: coarse)').matches || /iPhone|iPad|iPod|Android/.test(navigator.userAgent)
        || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
      if (touch) {
        status.textContent = 'Touch and hold the picture to save it to Photos, or download it to Files.';
      } else if (link.hidden || /Version\/.*Safari/.test(navigator.userAgent)) {
        status.textContent = 'Right-click the picture and choose Save Image As.';
      } else {
        status.textContent = 'Check your browser’s downloads for write-a-mountain.png. If it’s missing, download it below.';
        link.click();
      }
    } catch (error) {
      console.error(error);
      if (id === revision) status.textContent = 'Could not prepare the picture. Close and try Save again.';
    } finally {
      if (id === revision) save.disabled = false;
    }
  };
  return clear;
}
