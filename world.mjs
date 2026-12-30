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

  reset() {
    this.mountain.length = this.water.length = 0;
    this.current = this.mountain;
    this.heights = null;
  }
}
