import {size} from './terrain.mjs';

const last = size - 1;
export const hz = 60;
export const fallTicks = 36;
const releaseTicks = 240;

// Sample segments independently. Never bridge a pen lift or clamp outside
// portions onto the edge of the paper.
export function rainCells(strokes) {
  const cells = new Set();
  for (const stroke of strokes) {
    for (let i = 0; i < stroke.length; i++) {
      const a = stroke[i-1] ?? stroke[i], b = stroke[i];
      const dx = (b.x-a.x)*last, dy = (b.y-a.y)*last;
      const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy))));
      for (let j = 0; j <= steps; j++) {
        const x = Math.round(a.x*last + dx*j/steps);
        const y = Math.round(a.y*last + dy*j/steps);
        if (x>=0 && y>=0 && x<size && y<size) cells.add(y*size+x);
      }
    }
  }
  return [...cells];
}

export class Rain {
  tick = 0;
  landed = new Float64Array(size*size);
  constructor(cells) {
    if (!cells.length) throw new Error('Rain needs a stroke');
    // Exactly one normalized visual unit, divided over occupied cells.
    const repeats = Math.min(24, Math.ceil(2048/cells.length));
    const count = repeats*cells.length;
    this.drops = Array.from({length:count}, (_,i)=>({
      cell: cells[i%cells.length],
      start: Math.floor(((i*0.61803398875)%1)*releaseTicks),
      amount: 1/count
    })).sort((a,b)=>a.start-b.start);
    this.arrived = 0;
  }
  get done() { return this.arrived === this.drops.length; }
  advanceTo(tick) {
    this.tick = Math.max(this.tick,Math.floor(tick));
    // Process every impact even if the renderer skipped multiple frames.
    while (!this.done && this.drops[this.arrived].start+fallTicks<=this.tick) {
      const drop = this.drops[this.arrived++];
      this.landed[drop.cell] += drop.amount;
    }
  }
}
