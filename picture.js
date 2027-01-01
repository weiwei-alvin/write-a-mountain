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
      const {mountain,water} = structuredClone({mountain:world.mountain,water:world.water});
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
        // Mount the live square as an inset print. No cropping, filters, or scene changes.
        ctx.drawImage(frame,48,390,984,984);
      }
      drawInk(ctx,mountain,water.length ? 332 : 540);
      if (water.length) drawInk(ctx,water,748);
      // Gallery-style colophon: quiet breathing room, a single vermilion accent,
      // and a legible address on its own line. The player's ink stays untouched.
      ctx.fillStyle = '#a44232';
      ctx.fillRect(64, 1431, 5, 91);
      ctx.fillStyle = '#242927';
      ctx.font = '46px Georgia, serif';
      ctx.fillText('Write a Mountain', 85, 1472);
      ctx.fillStyle = '#536058';
      ctx.font = '24px system-ui, sans-serif';
      ctx.fillText(address, 85, 1517, 920);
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
