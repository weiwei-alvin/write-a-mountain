import {size, width} from './terrain.mjs';

// Visual units only. One normalized rain unit occupies this world volume.
export const rainVolume = 0.024;
export const cellArea = (width / (size - 1)) ** 2;
export const flowHz = 60;
export const soilCapacity = 0.002;
export const uptakePerTick = 0.000005;
const count = size * size;
const grid = () => new Float64Array(count);

// Damped shallow-water pipes. A signed flux belongs to the east or south
// face. Both cells use the same transfer, limited by the donor's supply.
export class Flow {
  tick = 0;
  depth = grid();
  absorbed = grid();
  rainfall = 0;
  outflow = 0;
  #east = grid();
  #south = grid();
  #limit = grid();
  #heights;

  constructor(heights) {
    this.#heights = heights;
  }

  // Input is a per-tick increment in normalized units, never cumulative.
  step(rain) {
    const d = this.depth, h = this.#heights;
    const east = this.#east, south = this.#south, limit = this.#limit;
    if (rain) {
      if (rain.length !== count) throw new RangeError('Wrong rainfall grid size');
      let total = 0;
      for (const amount of rain) {
        if (!(amount >= 0 && Number.isFinite(amount))) throw new RangeError('Invalid rainfall');
        total += amount;
      }
      this.rainfall += total;
      for (let i = 0; i < count; i++) d[i] += rain[i] * rainVolume / cellArea;
    }
    for (let i = 0; i < count; i++) {
      if (!d[i]) continue;
      const uptake = Math.min(d[i], uptakePerTick, soilCapacity - this.absorbed[i]);
      d[i] -= uptake;
      this.absorbed[i] += uptake;
    }
    for (let i = 0; i < count; i++) {
      const level = h[i] + d[i];
      if (i % size !== size - 1) {
        east[i] = flux(east[i], level - (h[i+1] + d[i+1]), d[i], d[i+1]);
      }
      if (i < count - size) {
        south[i] = flux(south[i], level - (h[i+size] + d[i+size]), d[i], d[i+size]);
      }
      // The west face is zero at row starts because the preceding east edge is closed.
      const demand = Math.max(0,east[i]) + Math.max(0,south[i])
        - (i ? Math.min(0,east[i-1]) : 0) - (i >= size ? Math.min(0,south[i-size]) : 0);
      limit[i] = demand > d[i] ? d[i] / demand : 1;
    }
    for (let i = 0; i < count; i++) {
      if (east[i]) {
        const q = east[i] * limit[east[i] > 0 ? i : i+1];
        east[i] = q;
        d[i] -= q;
        d[i+1] += q;
      }
      if (south[i]) {
        const q = south[i] * limit[south[i] > 0 ? i : i+size];
        south[i] = q;
        d[i] -= q;
        d[i+size] += q;
      }
      // All incident faces are settled. Remove roundoff and drain the
      // perimeter once, including corners, with no periodic wraparound.
      if (d[i] < 0) d[i] = 0;
      if (i < size || i >= count-size || i % size === 0 || i % size === size-1) {
        this.outflow += d[i] * cellArea / rainVolume;
        d[i] = 0;
      }
    }
    this.tick++;
  }

  budget() {
    const sum = field => field.reduce((a,b) => a+b, 0) * cellArea / rainVolume;
    return {rain: this.rainfall, remaining: sum(this.depth),
      outflow: this.outflow, absorbed: sum(this.absorbed)};
  }
}

function flux(previous, delta, a, b) {
  const q = 0.93 * previous + 0.18 * delta;
  return (q > 0 ? a : b) ? q : 0;
}
