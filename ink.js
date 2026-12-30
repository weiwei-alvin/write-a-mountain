const paper = document.querySelector('canvas');
const ink = paper.getContext('2d');
ink.lineCap = 'round';
ink.lineWidth = 24;
ink.strokeStyle = '#202020';
ink.fillStyle = ink.strokeStyle;

// Normalized paper coordinates and milliseconds from the page time origin.
export const strokes = [];
let pointer = null;

function sample(event) {
  const rect = paper.getBoundingClientRect();
  const stroke = strokes.at(-1);
  const point = {
    x: (event.clientX - rect.left) / rect.width,
    y: (event.clientY - rect.top) / rect.height,
    t: event.timeStamp
  };
  const previous = stroke.at(-1) ?? point;
  stroke.push(point);
  if (previous === point) {
    ink.beginPath();
    ink.arc(point.x * paper.width, point.y * paper.height, ink.lineWidth / 2, 0, 2 * Math.PI);
    ink.fill();
    return;
  }
  ink.beginPath();
  ink.moveTo(previous.x * paper.width, previous.y * paper.height);
  ink.lineTo(point.x * paper.width, point.y * paper.height);
  ink.stroke();
}

paper.onpointerdown = event => {
  if (pointer !== null || event.button !== 0) return;
  pointer = event.pointerId;
  paper.setPointerCapture(pointer);
  strokes.push([]);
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
};

paper.onpointercancel = paper.onlostpointercapture = event => {
  if (pointer === event.pointerId) pointer = null;
};

const rewrite = document.querySelector('#rewrite');
function clearPaper() {
  hideTerrain();
  pointer = null;
  strokes.length = 0;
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
const title = document.querySelector('h1');
const writingTitle = title.innerHTML;
let view;
let revision = 0;

function hideTerrain() {
  revision++;
  view?.stop();
  model.hidden = true;
  paper.hidden = false;
  raise.hidden = false;
  title.innerHTML = writingTitle;
}

activate(raise, async () => {
  if (pointer !== null) return;
  const current = ++revision;
  raise.hidden = true;
  title.textContent = 'Loading…';
  try {
    const { createView } = await import('./view.js');
    if (current !== revision) return;
    view ??= createView(model);
    pointer = null;
    paper.hidden = true;
    model.hidden = false;
    title.textContent = 'Drag to rotate';
    view.show(strokes);
  } catch (error) {
    if (current !== revision) return;
    hideTerrain();
    title.textContent = 'Cannot load 3D. Check WebGL 2.';
    console.error(error);
  }
});
