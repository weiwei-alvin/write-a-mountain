import { Rain, rainCells } from './rain.mjs';
import { terrain } from './terrain.mjs';

// Only the mountain strokes own the height field. Later ink is a separate layer.
export class WritingWorld {
  mountain = [];
  water = [];
  current = this.mountain;
  heights = null;

  raise() {
    if (this.current !== this.mountain) throw new Error('Only mountain strokes can raise terrain');
    this.heights = terrain(this.mountain);
    return this.heights;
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

  get canAdvance() {
    return this.rain?.done === true;
  }

  reset() {
    this.rain = null;
    this.mountain.length = this.water.length = 0;
    this.current = this.mountain;
    this.heights = null;
  }
}
