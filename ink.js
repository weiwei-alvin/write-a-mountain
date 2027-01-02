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
  const stroke = world.current.at(-1);
  let point;
  if(genesis && world.current===world.mountain){
    const uv=view.hit(event.clientX,event.clientY);
    if(!uv)return;
    point={...uv,t:event.timeStamp};
    view.point(uv.x,uv.y,true);
  }else{
    const rect=paper.getBoundingClientRect();
    point={x:(event.clientX-rect.left)/rect.width,y:(event.clientY-rect.top)/rect.height,t:event.timeStamp};
  }
  noteInkPoint(point,event.pointerType,event.pressure,event.type==='pointerup',stroke.at(-1));
  const previous = stroke.at(-1) ?? point;
  stroke.push(point);
  mark(ink,previous,point,stroke.at(-3));
}

paper.onpointerdown = event => {
  if (pointer !== null || event.button !== 0) return;
  if(genesis && phaseName()==='WORLD_IDLE')return;
  if(phaseName()==='LIFTING')finishTransition?.();
  if ((world.rain && world.current !== world.wood) || event.timeStamp > writeUntil) return;
  clearTimeout(idleTimer);
  // The working sheet remains available during the preview. Restore it
  // synchronously and use this same down event as the first sample.
  if (world.current === world.mountain) {
    if(!genesis||activeReveal||lateGraceAllowed)hideTerrain();
    if(genesis&&!onSheet(event))return;
  }
  if(genesis)root.dataset.ink='';
  pointer = event.pointerId;
  inputSurface().setPointerCapture(pointer);
  world.current.push([]);
  sample(event);
};

paper.onpointermove = event => {
  if(genesis && phaseName()==='WRITING' && pointer===null && event.pointerType!=='touch'){
    const uv=view.hit(event.clientX,event.clientY);
    if(uv && onSheet(event))view.point(uv.x,uv.y,false);
  }
  if (pointer !== event.pointerId) return;
  const batch = event.getCoalescedEvents?.();
  if (batch?.length) batch.forEach(sample);
  else sample(event);
};

paper.onpointerup = event => {
  if (pointer !== event.pointerId) return;
  sample(event);
  pointer = null;
  if(genesis && world.current===world.mountain){
    const uv=view.hit(event.clientX,event.clientY);
    if(uv)view.point(uv.x,uv.y,false);
  }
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
  if(genesis)delete root.dataset.ink;
  releaseInput();
  hideTerrain();
  pointer = null;
  clearPicture();
  world.reset();
  view?.reset();
  ink.clearRect(0, 0, paper.width, paper.height);
  if(genesis){view.invalidate();held();}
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
const skip = document.querySelector('#skip');
const next = document.querySelector('#continue');
const guide = document.querySelector('section span');
const section = document.querySelector('section');
section.style.backgroundImage = `url(${sheet.toDataURL()})`;
section.style.backgroundSize = "100% 100%";
const title = document.querySelector('h1');
const writingTitle = title.innerHTML;
const finishHint = document.querySelector('#finishHint');
const orbitHint = document.querySelector('#orbitHint');
let view, idleTimer, graceTimer, graceFrame=0;
const clearPicture = installSave(world, () => model.hidden ? null : view);
let revision = 0, activeReveal=null,lateGraceAllowed=false;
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

function held(){
  model.hidden=false;
  model.classList.add('immersive');
  view.present(1,false,paper);
}
function hideTerrain() {
  revision++;
  finishTransition?.();
  phase('WRITING');
  section.classList.remove('grove');
  next.textContent='Continue';
  finishHint.hidden = true;
  maps.invalidate();
  activeReveal=null;lateGraceAllowed=false;skip.hidden=true;
  clearTimeout(idleTimer);
  clearTimeout(graceTimer);cancelAnimationFrame(graceFrame);graceFrame=0;
  writeUntil = Infinity;
  view?.stop();
  model.hidden = true;
  if(genesis && view)held();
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
  phase('EXPLORE');
  if(genesis)root.dataset.quiet='';
  activeReveal=null;skip.hidden=true;clearTimeout(graceTimer);cancelAnimationFrame(graceFrame);graceFrame=0;
  paper.hidden = true;
  model.classList.add('orbit');
  title.textContent = strokes.length ? 'shān · mountain' : '';
  orbitHint.hidden = false;
  next.hidden = !strokes.length;
}

function ensureView(createView){
    view ??= createView(model,event=>{
      // A slow render may deliver a pointerdown *after* the timer although
      // the actual event occurred within the correction interval. Honour
      // the original timestamp and route the SAME event to the paper.
      if(lateGraceAllowed && world.current===world.mountain && event.timeStamp<=writeUntil){
        paper.onpointerdown(event);
        if(pointer===event.pointerId)return true;
      }
      lateGraceAllowed=false;return false;
    });
}
async function reveal(automatic) {
  if(genesis && !strokes.length)return;
  if (pointer !== null || world.current !== world.mountain || activeReveal) return;
  clearTimeout(idleTimer);
  finishHint.hidden = true;
  const current = ++revision;
  const state={ready:false,finished:false,skipRequested:false};
  activeReveal=state;
  raise.hidden = true; skip.hidden=false;
  title.textContent = 'Still writing?';
  try {
    const [{createView}] = await Promise.all([
      import('./view.js'),
      automatic ? new Promise(resolve => setTimeout(resolve, 300)) : null
    ]);
    if (current !== revision || activeReveal!==state) return;
    ensureView(createView);
    if(genesis && !state.skipRequested && !motion.matches){
      phase('LOWERING');
      model.hidden=false;
      await transition(2350,true);
      if(current!==revision || activeReveal!==state)return;
    }
    phase('REVEALING');
    const heights = world.raise();
    maps.raised();
    // Retain the correction window even when the visible surface is 3D.
    view.show(heights, () => {
      if(current!==revision||activeReveal!==state)return;
      state.finished = true;
      if(state.ready && (state.skipRequested || performance.now()>=writeUntil))enableOrbit();
    },paper,state.skipRequested);
    model.hidden = false;
    state.ready=true;lateGraceAllowed=!state.skipRequested;
    // Grace begins only after the first rendered frame has a paint opportunity.
    // Before that opportunity, the actual writing surface is still the target.
    writeUntil = state.skipRequested?performance.now():Infinity;
    if(state.skipRequested){
      if(!state.finished)view.finishReveal();
      if(activeReveal===state&&state.finished)enableOrbit();
      return;
    }
    graceFrame=requestAnimationFrame(()=>{
      graceFrame=0;
      if(activeReveal!==state||current!==revision)return;
      writeUntil=performance.now()+1000;
      graceTimer=setTimeout(()=>{
        if(activeReveal!==state||current!==revision)return;
        if(state.finished)enableOrbit();
        else {
          // Once the correction window expires, drag the 3D terrain to
          // take over immediately instead of waiting for the cinema.
          paper.hidden=true;
          model.classList.add('orbit');
          orbitHint.hidden=false;
          title.textContent='';
        }
      },1000);
    });
  } catch (error) {
    if (current !== revision) return;
    hideTerrain();
    title.textContent = 'Cannot load 3D. Check WebGL 2.';
    console.error(error);
  }
}

activate(raise, () => reveal(false));
activate(skip, () => {
  if(phaseName()==='LIFTING')return finishTransition?.();
  const state=activeReveal;
  if(!state||pointer!==null)return;
  state.skipRequested=true;lateGraceAllowed=false;
  if(!state.ready){finishTransition?.();return;}
  clearTimeout(graceTimer);cancelAnimationFrame(graceFrame);graceFrame=0;writeUntil=performance.now();
  if(!state.finished)view?.finishReveal();
  if(activeReveal===state&&state.finished)enableOrbit();
});
activate(next, () => {
  if (next.hidden || pointer!==null) return;
  lateGraceAllowed=false;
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
    phase(wood?'WRITING_WOOD':'WRITING_WATER');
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
  phase('RAIN');
  title.textContent = 'Raining…';
  view.rainfall(world.rain, world.heights, ms => {
    world.advanceFlow(ms);
    maps.refresh();
    return world.flow?.depth;
  }, () => {
    if (!world.canAdvance) return;
    phase('EXPLORE');
    title.textContent = 'shuǐ · water';
    next.hidden = false;
    model.classList.add('orbit');
    orbitHint.hidden = false;
  });
}

const root=document.documentElement;
const phaseName=()=>root.dataset.phase;
const genesis=phaseName()==='WORLD_IDLE';
const motion=matchMedia('(prefers-reduced-motion: reduce)');
const pick=document.querySelector('#pick');
let finishTransition, tap;
function phase(name){
  if(!genesis)return;
  delete root.dataset.quiet;
  root.dataset.phase=name;

  pick.hidden=name!=='WORLD_IDLE';
}
function transition(duration,lowering){
  const token=revision;
  const start=performance.now();
  let frame;
  return new Promise(resolve=>{
    function finish(){
      if(finishTransition!==finish)return;
      cancelAnimationFrame(frame);
      finishTransition=null;
      if(token===revision){
        view.present(1,lowering);
        if(!lowering){
          skip.hidden=true;
          phase('WRITING');
        }
      }
      resolve();
    }
    function animate(){
      if(token!==revision || finishTransition!==finish)return;
      const t=(performance.now()-start)/duration;
      if(t>=1 || motion.matches)return finish();
      view.present(t,lowering);
      frame=requestAnimationFrame(animate);
    }
    finishTransition=finish;
    animate();
  });
}
function lift(){
  if(phaseName()!=='WORLD_IDLE'||!view)return;
  releaseInput();
  phase('LIFTING');
  skip.hidden=false;
  transition(2100,false);
}
function inputSurface(){
  return genesis && model.classList.contains('immersive')?model:paper;
}
function releaseInput(){
  for(const id of [tap?.id,pointer]){
    if(id!=null && inputSurface().hasPointerCapture(id))inputSurface().releasePointerCapture(id);
  }
  pointer=tap=null;
  view?.releaseDrag();
}
function interrupt(){
  releaseInput();
  finishTransition?.();
  view?.finishReveal();
}
function onSheet(e){
  const uv=view?.hit(e.clientX,e.clientY);
  return uv && uv.x>=0 && uv.x<=1 && uv.y>=0 && uv.y<=1;
}
async function openWorld(){
  try{
    ensureView((await import('./view.js')).createView);
    model.classList.add('immersive');
    view.present(0,false,paper);
    addEventListener('resize',()=>view.resize());
    model.hidden=false;
    phase('WORLD_IDLE');
  }catch(error){
    delete root.dataset.phase;
    title.textContent='Cannot load 3D. Check WebGL 2.';
    console.error(error);
    return;
  }
  pick.onclick=lift;
  // Only the visible WebGL surface captures input while the sheet is in
  // the world. The 2D source is a texture, never a screen-sized input layer.
  for(const type of ['pointerdown','pointermove','pointerup','pointercancel','lostpointercapture']){
    model.addEventListener(type,e=>{
      if(!model.classList.contains('immersive')||paper.hidden)return;
      e.stopImmediatePropagation();
      if(phaseName()==='WORLD_IDLE')pickEvent(e);
      else paper['on'+type](e);
    },true);
  }
  function pickEvent(e){
    if(e.type==='pointercancel'||e.type==='lostpointercapture'){
      if(e.pointerId===tap?.id)tap=null;
      return;
    }
    if(e.type==='pointermove'){
      if(e.pointerId===tap?.id && Math.hypot(e.clientX-tap.x,e.clientY-tap.y)>10)releaseInput();
      return;
    }
    if(e.type==='pointerup'){
      if(e.pointerId!==tap?.id)return;
      tap=null;
      lift();
      return;
    }
    if(phaseName()!=='WORLD_IDLE')return;
    if(!e.isPrimary || tap){releaseInput();return;}
    if(e.button!==0)return;
    tap={id:e.pointerId,x:e.clientX,y:e.clientY};
    model.setPointerCapture(tap.id);
  }
  addEventListener('keydown',e=>{
    if(e.repeat || document.querySelector('dialog[open]'))return;
    if(e.key==='Enter' && phaseName()==='WORLD_IDLE')lift();
    if(e.key!=='Escape')return;
    if(phaseName()==='LIFTING'){
      revision++;
      finishTransition?.();
      skip.hidden=true;
      phase('WORLD_IDLE');
      view.present(0);
    }else if(activeReveal)hideTerrain();
  });
  addEventListener('blur',interrupt);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)interrupt();});
  motion.addEventListener('change',()=>{if(motion.matches){finishTransition?.();view.finishReveal();}});
}
if(genesis){
  // A click restores the toolbar. Orbit drags leave the composition alone.
  let start;
  model.addEventListener('pointerdown',e=>{start=[e.clientX,e.clientY]});
  model.addEventListener('click',e=>{
    if(phaseName()==='EXPLORE' && model.classList.contains('immersive') && start &&
       Math.hypot(e.clientX-start[0],e.clientY-start[1])<5)
      root.toggleAttribute('data-quiet');
  });
  addEventListener('keydown',e=>{
    if(e.key==='Tab'||e.key==='Escape')delete root.dataset.quiet;
  });
  openWorld();
}
else offerDemo(section);
