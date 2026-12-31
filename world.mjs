import {sow} from './seedlings.mjs';
import { Flow, flowHz } from './flow.mjs';
import { Rain, rainCells, hz } from './rain.mjs';
import { terrain } from './terrain.mjs';

// Only the mountain strokes own the height field. Later ink is a separate layer.
export class WritingWorld {
  mountain = [];
  water = [];
  wood = [];
  seedlings = [];

  beginWood() {
    if (!this.canAdvance || this.current !== this.water || !this.flow) return false;
    this.current = this.wood;
    return true;
  }

  plant() {
    if (this.current === this.wood) this.seedlings = sow(this.wood, this.flow);
    return this.seedlings;
  }
  current = this.mountain;
  heights = null;
  flow = null;

  raise() {
    if (this.current !== this.mountain) throw new Error('Only mountain strokes can raise terrain');
    this.flow = null;
    this.heights = terrain(this.mountain);
    return this.heights;
  }

  stepFlow(rainIncrement) {
    if (!this.heights) throw new Error('Raise terrain before simulating water');
    this.flow ??= new Flow(this.heights);
    this.flow.step(rainIncrement);
  }

  continueWriting() {
    if (!this.heights || !this.mountain.length || this.current !== this.mountain) return false;
    this.current = this.water;
    return true;
  }

  rain = null;

  beginRain() {
    if (this.current !== this.water || this.rain) return false;
    const cells = rainCells(this.water);
    if (!cells.length) return false;
    this.rain = new Rain(cells);
    return true;
  }

  #increment = null;

  // Replay every due tick in order, including dry steps after rain stops.
  advanceFlow(elapsedMs) {
    if (!this.rain || this.current === this.wood) return;
    if (hz !== flowHz) throw new Error('Rain and flow tick rates must match');
    if (!Number.isFinite(elapsedMs) || elapsedMs < 0) throw new RangeError('Invalid time');
    const target = Math.floor(elapsedMs * flowHz / 1000);
    const rain = this.rain;
    for (let t = (this.flow?.tick ?? 0) + 1; t <= target; t++) {
      const first = rain.arrived;
      rain.advanceTo(t);
      if (first === rain.arrived) {
        this.stepFlow();
        continue;
      }
      this.#increment ??= new Float64Array(this.heights.length);
      this.#increment.fill(0);
      for (let i = first; i < rain.arrived; i++) {
        const drop = rain.drops[i];
        this.#increment[drop.cell] += drop.amount;
      }
      this.stepFlow(this.#increment);
    }
  }

  get canAdvance() {
    return this.current === this.water && this.rain?.done === true;
  }

  reset() {
    this.#increment = null;
    this.flow = null;
    this.rain = null;
    this.wood.length = this.seedlings.length = 0;
    this.mountain.length = this.water.length = 0;
    this.current = this.mountain;
    this.heights = null;
  }
}
