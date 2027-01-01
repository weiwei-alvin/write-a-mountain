import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {WritingWorld} from '../world.mjs';
import {size} from '../terrain.mjs';
import {soilCapacity} from '../flow.mjs';
import {maxDepth,minMoisture} from '../seedlings.mjs';
import {treeStyle} from '../forest-style.mjs';
const standard=JSON.parse(readFileSync('tests/03.json')).standard;
export const water=[[[.5,.13],[.5,.8],[.45,.75]],[[.2,.4],[.4,.4],[.2,.7]],[[.78,.28],[.55,.5]],[[.56,.4],[.78,.72]]];
export const wood=[[[.19,.37],[.81,.37]],[[.5,.13],[.5,.86]],[[.5,.37],[.18,.76]],[[.5,.37],[.82,.76]]];
export const fixtures={standard:{water,wood},left:{water:water.slice(1,2),wood},right:{water:water.slice(2),wood}};
const dense=[];for(let y=.15;y<=.86;y+=.035)dense.push([[.08,y],[.92,y]]);
fixtures.stress={water:water.concat(dense),wood:wood.concat(dense)};
const pts=s=>s.map(l=>l.map(([x,y,t],i)=>({x,y,t:t??100*i})));
const range=(arr,k)=>[Math.min(...arr.map(a=>a[k])),Math.max(...arr.map(a=>a[k]))];
const result={};
for(const [name,f] of Object.entries(fixtures)){
 const w=new WritingWorld;w.mountain.push(...pts(standard));w.raise();w.continueWriting();w.water.push(...pts(f.water));w.beginRain();w.advanceFlow(6000);assert(w.beginWood());w.wood.push(...pts(f.wood));w.plant();
 const original=[w.heights.slice(),w.flow.depth.slice(),w.flow.absorbed.slice(),w.seedlings.slice()];
 const styles=w.seedlings.map(i=>treeStyle(i,w.heights[i],w.flow));
 assert(w.seedlings.every(i=>w.flow.absorbed[i]>=minMoisture && w.flow.depth[i]<maxDepth));
 assert.deepEqual(styles,w.seedlings.map(i=>treeStyle(i,w.heights[i],w.flow)));
 assert.deepEqual([w.heights,w.flow.depth,w.flow.absorbed,w.seedlings],original,'visual profile must not mutate simulation');
 result[name]={plants:w.seedlings.length,nearShore:styles.filter(s=>s.shore>0).length,height:range(styles,'height'),lean:range(styles,'lean'),spread:range(styles,'spread'),tone:range(styles,'tone'),forms:[...new Set(styles.map(s=>s.form))].sort()};
 assert(result[name].height[1]>result[name].height[0]);assert(result[name].lean[0]<0&&result[name].lean[1]>0);assert(result[name].forms.length>=2);
}
// Same cell, height and moisture: only proximity to water changes the visual profile.
const i=128*size+128, absorbed=new Float64Array(size*size).fill(.45*soilCapacity),depth=new Float64Array(size*size);
const far=treeStyle(i,.1,{absorbed,depth});depth[i+1]=maxDepth;const near=treeStyle(i,.1,{absorbed,depth});
assert(near.shore>far.shore);assert(near.tone<far.tone,'near-water crown should be visibly darker');assert(near.spread>far.spread,'near-water crown should be wider');assert.equal(near.form,far.form);assert.equal(near.lean,far.lean);
assert(result.standard.plants>result.left.plants&&result.standard.plants>result.right.plants);
assert.equal(result.standard.plants,71);assert.equal(result.stress.plants,589);
result.control={far,near};console.log(JSON.stringify(result,null,2));
