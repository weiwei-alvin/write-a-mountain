// Pure height field in paper order: row zero is the far edge.
export const size = 256;
export const width = 2.6;
const last = size - 1;

const radius = 38;
const diameter = 2 * radius + 1;
// Reuse radial weights for every ridge cell.
const weights = Float32Array.from({length: diameter ** 2}, (_,i) => {
  const r = Math.hypot(i % diameter - radius, Math.floor(i / diameter) - radius);
  return Math.max(0, 1 - r / radius) ** 2;
});

export function terrain(strokes) {
  const ridge = new Float32Array(size * size);
  const heights = new Float32Array(size * size);

  function mark(x, y, h) {
    const col = Math.round(x * last);
    const row = Math.round(y * last);
    if (col < 0 || col > last || row < 0 || row > last) return;
    const index = row * size + col;
    ridge[index] = Math.max(ridge[index], h);
  }

  // Accumulate length and elapsed time only until the next change of axis.
  // A long foot must not increase the height of the upright before it.
  function drawRun(segments, length, duration, vertical) {
    if (!length) return;
    const slow = Math.min(1, duration / (1000 * length));
    const scale = vertical
      ? 0.12 + 0.68 * (1 - Math.exp(-1.65 * length))
      : 0.08 + 0.055 * (1 - Math.exp(-2 * length));
    let along = 0;
    for (const {a, dx, dy, distance} of segments) {
      const steps = Math.ceil(distance * last);
      const direction = vertical ? 0.65 + 0.35 * (dy / distance) ** 2 : 1;
      for (let j = 0; j <= steps; j++) {
        const fraction = j / steps;
        // Taper towards both ends of an upright instead of raising a flat wall.
        const u = (along + distance * fraction) / length;
        const profile = vertical ? 0.32 + 0.68 * Math.sin(Math.PI * u) : 1;
        const h = scale * direction * profile * (1 + 0.3 * slow);
        mark(a.x + dx*fraction, a.y + dy*fraction, h);
      }
      along += distance;
    }
  }

  for (const stroke of strokes) {
    if (!stroke.length) continue;
    let run = [], length = 0, duration = 0, vertical;
    for (let i = 1; i < stroke.length; i++) {
      const a = stroke[i-1], b = stroke[i];
      const dx = b.x - a.x, dy = b.y - a.y;
      const distance = Math.hypot(dx, dy);
      if (!distance) continue;
      const upright = Math.abs(dy) >= Math.abs(dx);
      if (run.length && upright !== vertical) {
        drawRun(run, length, duration, vertical);
        run = [];
        length = duration = 0;
      }
      vertical = upright;
      run.push({a, dx, dy, distance});
      length += distance;
      duration += Math.max(0, b.t - a.t);
    }
    if (run.length) drawRun(run, length, duration, vertical);
    else mark(stroke[0].x, stroke[0].y, 0.12);
  }

  // Spread each occupied cell once, regardless of input sampling frequency.
  for (let i = 0; i < ridge.length; i++) {
    if (!ridge[i]) continue;
    const x = i % size, y = Math.floor(i / size);
    for (let row = Math.max(0,y-radius); row <= Math.min(last,y+radius); row++) {
      const offset = (row-y+radius) * diameter + radius-x;
      for (let col = Math.max(0,x-radius); col <= Math.min(last,x+radius); col++) {
        const k = row * size + col;
        heights[k] = Math.max(heights[k], ridge[i] * weights[offset+col]);
      }
    }
  }
  for (let i = 0; i < heights.length; i++) {
    heights[i] += (0.5 - Math.floor(i / size) / last) * width * 0.1;
  }
  return heights;
}
