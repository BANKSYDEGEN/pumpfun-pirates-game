import test from 'node:test';
import assert from 'node:assert/strict';
import {moonDir,evalSky} from '../js/skyCycle.js';
test('moon follows continuous normalized arc without altering key intensity',()=>{
 let prev=moonDir(0);
 for(let i=1;i<=14400;i++){
  const out={},cur=moonDir(i/14400,out);
  assert.equal(cur,out);
  assert.ok(Math.abs(Math.hypot(cur.x,cur.y,cur.z)-1)<1e-10);
  assert.ok(Math.hypot(cur.x-prev.x,cur.y-prev.y,cur.z-prev.z)<.0013);
  prev=cur;
 }
 assert.equal(evalSky(.5,0).keyIntensity,1.85);assert.equal(evalSky(0,0).keyIntensity,.612);
});
