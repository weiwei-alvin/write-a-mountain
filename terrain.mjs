// Pure height field in paper order: row zero is the far edge.
export const size = 256;
export const width = 2.6;
const last = size - 1;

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

  for (const stroke of strokes) {
    if (!stroke.length) continue;
    mark(stroke[0].x, stroke[0].y, 0.12);
    let length = 0;
    for (let i = 1; i < stroke.length; i++) {
      const a = stroke[i-1], b = stroke[i];
      length += Math.hypot(b.x - a.x, b.y - a.y);
    }
    const duration = stroke.at(-1).t - stroke[0].t;
    const slow = Math.min(1, Math.max(0, duration / (1000 * length || 1)));
    const scale = Math.min(0.64, 0.12 + 0.78 * length) * (1 + 0.3 * slow);
    for (let i = 1; i < stroke.length; i++) {
      const a = stroke[i-1], b = stroke[i];
      const dx = b.x - a.x, dy = b.y - a.y;
      const distance = Math.hypot(dx, dy);
      if (!distance) continue;
      const h = 0.08 + (scale - 0.08) * (0.1 + 0.9 * (dy / distance) ** 2);
      const steps = Math.ceil(distance * last);
      for (let j = 0; j <= steps; j++) mark(a.x + dx*j/steps, a.y + dy*j/steps, h);
    }
  }

  // Spread each occupied cell once, regardless of input sampling frequency.
  const radius = 21;
  for (let i = 0; i < ridge.length; i++) {
    if (!ridge[i]) continue;
    const x = i % size, y = Math.floor(i / size);
    for (let row = Math.max(0,y-radius); row <= Math.min(last,y+radius); row++) {
      for (let col = Math.max(0,x-radius); col <= Math.min(last,x+radius); col++) {
        const falloff = 1 - ((col-x)**2 + (row-y)**2) / radius**2;
        if (falloff <= 0) continue;
        const k = row * size + col;
        heights[k] = Math.max(heights[k], ridge[i] * falloff * falloff * falloff * falloff);
      }
    }
  }
  for (let i = 0; i < heights.length; i++) {
    heights[i] += (0.5 - Math.floor(i / size) / last) * width * 0.1;
  }
  return heights;
}
