import {soilCapacity} from './flow.mjs';
import {size} from './terrain.mjs';
import {rainCells} from './rain.mjs';

export const minMoisture = soilCapacity * .10;
export const maxDepth = .002; // Exclude even the first visible lake surface.
const spacing = 6;

// Clip before rasterization so an off-paper tap never rounds onto an edge.
function clipped(strokes) {
  const lines = [];
  for (const stroke of strokes) for (let i=0; i<stroke.length; i++) {
    const a = stroke[i-1] ?? stroke[i], b = stroke[i];
    const dx=b.x-a.x, dy=b.y-a.y;
    let lo=0, hi=1;
    for (const [p,d] of [[a.x,dx],[a.y,dy]]) {
      if (!d) {
        if (!(p>=0 && p<=1)) hi=-1;
      } else {
        lo=Math.max(lo, (d>0 ? -p : 1-p)/d);
        hi=Math.min(hi, (d>0 ? 1-p : -p)/d);
      }
    }
    if (lo<=hi) lines.push([lo,hi].map(t=>({x:a.x+t*dx,y:a.y+t*dy})));
  }
  return lines;
}

export function sow(strokes, flow) {
  if (!flow) return [];
  const eligible = rainCells(clipped(strokes)).filter(i =>
    flow.absorbed[i] >= minMoisture && flow.depth[i] >= 0 && flow.depth[i] < maxDepth);
  const blocked = new Uint8Array(size*size);
  const plants = [];
  for (const i of eligible) {
    if (blocked[i]) continue;
    plants.push(i);
    const x=i%size, y=Math.floor(i/size);
    for (let row=Math.max(0,y-spacing+1); row<=Math.min(size-1,y+spacing-1); row++) {
      blocked.fill(1,row*size+Math.max(0,x-spacing+1),row*size+Math.min(size,x+spacing));
    }
  }
  // Relax spacing only. Never relax the soil or depth conditions.
  if (eligible.length>=3 && plants.length<3) {
    for (const i of eligible) {
      if (!plants.includes(i)) plants.push(i);
      if (plants.length===3) break;
    }
  }
  return plants;
}
