import { WritingWorld } from './world.mjs';

// A separate world for both the stroke trace and the rendered frames. No access to player data.
export function example() {
  const world = new WritingWorld();
  for (const path of [
    [[.50,.12,0],[.50,.78,360]],
    [[.23,.35,520],[.23,.78,755],[.77,.78,1050]],
    [[.77,.35,1210],[.77,.81,1460]]
  ]) world.mountain.push(path.map(([x,y,t])=>({x,y,t})));
  return world;
}
