import assert from 'node:assert/strict';
import {mistVisible, mistSeconds, mistOpacity} from '../mist.mjs';
assert.equal(mistVisible(false,true,1.2),false);
assert.equal(mistVisible(true,false,1.2),false);
assert.equal(mistVisible(true,true,0),false);
assert.equal(mistVisible(true,true,1.2),true);
assert.equal(mistSeconds(2000,1000,true),0);
assert.equal(mistSeconds(2000,1000,false),1);
assert.equal(mistSeconds(500,1000,false),0);
for (const h of [0,.35,.7,1.2,Math.PI/2]){
  const alpha=mistOpacity(h);
  assert.ok(alpha>=0&&alpha<=.18);
}
assert.equal(mistOpacity(0),0);
console.log('07 mist state, time and opacity: pass');
