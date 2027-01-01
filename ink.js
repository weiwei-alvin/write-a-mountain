import {mark,write} from './calligraphy.js';
import {noteInkPoint} from './ink-style.mjs';
import { offerDemo } from './demo.js';
import { installSave } from './picture.js';
import { simulationView } from './simulation.js';
import { sheet } from './paper.js';
import { WritingWorld } from './world.mjs';

const world = new WritingWorld();
const maps = simulationView(world);

const paper = document.querySelector('canvas');
const ink = paper.getContext('2d');
// Normalized paper coordinates and milliseconds from the page time origin.
export const strokes = world.mountain;
let pointer = null;

function sample(event) {
  const rect = paper.getBoundingClientRect();
  const stroke = world.current.at(-1);
  const point = {
    x: (event.clientX - rect.left) / rect.width,
    y: (event.clientY - rect.top) / rect.height,
    t: event.timeStamp
  };
  noteInkPoint(point,event.pointerType,event.pressure,event.type==='pointerup',stroke.at(-1));
  const previous = stroke.at(-1) ?? point;
  stroke.push(point);
  mark(ink,previous,point,stroke.at(-3));
}

paper.onpointerdown = event => {
  if (pointer !== null || event.button !== 0) return;
  if ((world.rain && world.current !== world.wood) || event.timeStamp > writeUntil) return;
  clearTimeout(idleTimer);
  // The paper remains the pointer target below the preview. Restore it
  // synchronously and use this same down event as the first sample.
  if (world.current === world.mountain) hideTerrain();
  pointer = event.pointerId;
  paper.setPointerCapture(pointer);
  world.current.push([]);
  sample(event);
};

paper.onpointermove = event => {
  if (pointer !== event.pointerId) return;
  const batch = event.getCoalescedEvents?.();
  if (batch?.length) batch.forEach(sample);
  else sample(event);
};

paper.onpointerup = event => {
  if (pointer !== event.pointerId) return;
  sample(event);
  pointer = null;
  if (world.current === world.wood) {
    guide.hidden = true;
    if (world.plant().length) {
      paintWood();
      view.plant(world);
    }
    return;
  }
  idleTimer = setTimeout(onWritingPause, 1500);
};

function onWritingPause() {
  if (world.current !== world.mountain) return startRain();
  // Only gate the automatic camera. Raise works with any stroke count.
  if (strokes.length < 3) {
    finishHint.hidden = false;
    return;
  }
  reveal(true);
}

paper.onpointercancel = paper.onlostpointercapture = event => {
  if (pointer === event.pointerId) pointer = null;
};

const rewrite = document.querySelector('#rewrite');
function clearPaper() {
  hideTerrain();
  pointer = null;
  clearPicture();
  world.reset();
  view?.reset();
  ink.clearRect(0, 0, paper.width, paper.height);
}

// A tap just after a fast stroke can end without a synthesized click.
function activate(button, action) {
  button.onclick = action;
  button.addEventListener('touchend', event => {
    const touch = event.changedTouches[0];
    if (event.touches.length || document.elementFromPoint(touch.clientX, touch.clientY) !== button) return;
    event.preventDefault();
    action();
  }, { passive: false });
}

activate(rewrite, clearPaper);

const model = document.querySelector('#model');
const raise = document.querySelector('#raise');
const next = document.querySelector('#continue');
const guide = document.querySelector('section span');
const section = document.querySelector('section');
section.style.backgroundImage = `url(${sheet.toDataURL()})`;
section.style.backgroundSize = "100% 100%";
const title = document.querySelector('h1');
const writingTitle = title.innerHTML;
const finishHint = document.querySelector('#finishHint');
const orbitHint = document.querySelector('#orbitHint');
let view, idleTimer, graceTimer;
const clearPicture = installSave(world, () => model.hidden ? null : view);
let revision = 0;
let writeUntil = Infinity;

function paintWood() {
  section.classList.add('grove');
  ink.clearRect(0,0,paper.width,paper.height);
  ink.save();
  ink.globalAlpha=.22;
  write(ink,world.wood);
  ink.restore();
  next.textContent='View forest';
  next.hidden=false;
}

function hideTerrain() {
  section.classList.remove('grove');
  next.textContent='Continue';
  finishHint.hidden = true;
  maps.invalidate();
  revision++;
  clearTimeout(idleTimer);
  clearTimeout(graceTimer);
  writeUntil = Infinity;
  view?.stop();
  model.hidden = true;
  model.classList.remove('orbit');
  paper.hidden = false;
  raise.hidden = false;
  next.hidden = true;
  section.classList.remove('overlay');
  guide.hidden = false;
  if (guide.textContent !== '山') guide.textContent = '山';
  orbitHint.hidden = true;
  if (title.innerHTML !== writingTitle) title.innerHTML = writingTitle;
}

function enableOrbit() {
  paper.hidden = true;
  model.classList.add('orbit');
  title.textContent = strokes.length ? 'shān · mountain' : '';
  orbitHint.hidden = false;
  next.hidden = !strokes.length;
}

async function reveal(automatic) {
  if (pointer !== null || world.current !== world.mountain) return;
  clearTimeout(idleTimer);
  finishHint.hidden = true;
  const current = ++revision;
  raise.hidden = true;
  title.textContent = 'Still writing?';
  try {
    const [{createView}] = await Promise.all([
      import('./view.js'),
      automatic ? new Promise(resolve => setTimeout(resolve, 300)) : null
    ]);
    if (current !== revision) return;
    view ??= createView(model);
    model.hidden = false;
    let finished = false;
    const heights = world.raise();
    maps.raised();
    view.show(heights, () => {
      finished = true;
      if (performance.now() >= writeUntil) enableOrbit();
    });
    // Start the grace period only once the first frame has been rendered.
    writeUntil = performance.now() + 1000;
    graceTimer = setTimeout(() => {
      if (finished) enableOrbit();
      else title.textContent = '';
    }, 1000);
  } catch (error) {
    if (current !== revision) return;
    hideTerrain();
    title.textContent = 'Cannot load 3D. Check WebGL 2.';
    console.error(error);
  }
}

activate(raise, () => reveal(false));

activate(next, () => {
  if (next.hidden || pointer!==null) return;
  if (world.current === world.wood) {
    maps.close();
    if (!paper.hidden) {
      paper.hidden=true;
      title.textContent='mù · tree';
      next.textContent='Write more';
      orbitHint.hidden=false;
      model.classList.add('orbit');
      view.look();
    } else {
      model.classList.remove('orbit');
      orbitHint.hidden=true;
      next.hidden=true;
      view.overhead(()=>{
        title.innerHTML='Write <b lang="zh-Hant">木</b>.';
        paintWood();
        paper.hidden=false;
      });
    }
    return;
  }
  const wood = world.current === world.water;
  if (!(wood ? world.beginWood() : world.continueWriting())) return;
  maps.close();
  next.hidden = true;
  model.classList.remove('orbit');
  orbitHint.hidden = true;
  title.textContent = '';
  view.overhead(() => {
    ink.clearRect(0, 0, paper.width, paper.height);
    section.classList.add('overlay');
    guide.textContent = wood ? '木' : '水';
    title.innerHTML = `Write <b lang="zh-Hant">${guide.textContent}</b>.`;
    writeUntil = Infinity;
    paper.hidden = false;
  }, wood ? world : null);
});

function startRain() {
  if (pointer !== null || !world.beginRain()) return;
  paper.hidden = true;
  section.classList.remove('overlay');
  guide.hidden = true;
  title.textContent = 'Raining…';
  view.rainfall(world.rain, world.heights, ms => {
    world.advanceFlow(ms);
    maps.refresh();
    return world.flow?.depth;
  }, () => {
    if (!world.canAdvance) return;
    title.textContent = 'shuǐ · water';
    next.hidden = false;
    model.classList.add('orbit');
    orbitHint.hidden = false;
  });
}

offerDemo(section);
