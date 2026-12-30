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

const rewrite = document.querySelector('button');
function clearPaper() {
  pointer = null;
  strokes.length = 0;
  ink.clearRect(0, 0, paper.width, paper.height);
}

rewrite.onclick = clearPaper;
// A tap just after a fast stroke can end without a synthesized click.
rewrite.addEventListener('touchend', event => {
  const touch = event.changedTouches[0];
  if (event.touches.length || document.elementFromPoint(touch.clientX, touch.clientY) !== rewrite) return;
  event.preventDefault(); // Avoid clearing a fresh stroke with a later click.
  clearPaper();
}, { passive: false });
