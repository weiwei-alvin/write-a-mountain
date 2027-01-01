import {size,width} from './terrain.mjs';
import {soilCapacity} from './flow.mjs';
import {maxDepth} from './seedlings.mjs';

// Drawing parameters only: never change a seedling's cell, eligibility or age.
export function treeRandom(cell) {
  let seed=Math.imul(cell+1,2654435761);
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
}

export function treeStyle(cell,height,flow) {
  const x=cell%size,z=Math.floor(cell/size);
  let shore=0;
  for(let row=Math.max(0,z-6);row<=Math.min(size-1,z+6);row++)
    for(let col=Math.max(0,x-6);col<=Math.min(size-1,x+6);col++)
      if(flow.depth[row*size+col]>=maxDepth) shore=Math.max(shore,1-Math.hypot(x-col,z-row)/7);
  const wet=Math.min(1,Math.max(0,.58*flow.absorbed[cell]/soilCapacity+.42*shore));
  const rnd=treeRandom(cell);
  const delay=.38*rnd(), form=Math.floor(rnd()*3);
  const exposure=Math.min(1,Math.max(0,height+.1*(z/(size-1)-.5)*width)/.68);
  // Narrow pines, open broad crowns, and wind-bent clumps; no new roots.
  const scale=[1.16,.90,.99][form];
  const h=(.069+.086*rnd()+.030*wet)*(1-.43*exposure)*scale;
  const lean=(rnd()-.5)*[.31,.44,.69][form],bend=(rnd()-.5)*[.23,.40,.59][form];
  const tone=(.75+.40*rnd())*(1-.52*wet-.23*shore);
  const spread=[.25,.40,.34][form]+.14*rnd()+.15*wet+.06*shore;
  const angle=rnd()*Math.PI*2;
  const count=6+Math.floor(rnd()*4+wet*3);
  return {delay,form,height:h,lean,bend,tone,spread,angle,count,wet,shore};
}
