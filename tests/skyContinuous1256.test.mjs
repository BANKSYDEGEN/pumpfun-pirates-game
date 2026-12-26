import test from 'node:test';
import assert from 'node:assert/strict';
import {evalSky,SKY_CYCLE_S} from '../js/skyCycle.js';
const fields=['zenith','mid','horiz','keyColor','keyDir','keyIntensity','exposure','cloudWarm','hemiIntensity','rainAlpha'];
const arr=x=>typeof x==='object'?Object.values(x):[x];
const delta=(a,b,k)=>Math.max(...arr(a[k]).map((v,j)=>Math.abs(v-arr(b[k])[j])));
test('steady sky motion, all storm levels, complete UTC cycle including midnight',()=>{
 for(const storm of [0,.25,.5,.97,1]){
  let last=evalSky(0,storm,0);
  for(let i=1;i<=SKY_CYCLE_S*60;i++){
   const s=evalSky(i/(SKY_CYCLE_S*60),storm,0);
   for(const k of fields)assert.ok(delta(s,last,k)<.003,`discontinuous ${k} at ${s.phase} storm ${storm}`);
   assert.ok(Math.abs(Math.hypot(s.keyDir.x,s.keyDir.y,s.keyDir.z)-1)<1e-9);
   last=s;
  }
  const start=evalSky(0,storm,0);
  for(const k of fields)assert.ok(delta(last,start,k)<1e-9);
 }
});
test('rain fades in without an abrupt first frame and remains dry below onset',()=>{
 let last=evalSky(.5,0,0);
 for(let i=1;i<=5000;i++){
  const storm=i/5000,s=evalSky(.5,storm,0);
  assert.ok(delta(s,last,'rainAlpha')<.001);
  if(storm<=.25)assert.equal(s.rainAlpha,0);
  assert.ok(s.rainAlpha>=last.rainAlpha-1e-12);
  last=s;
 }
 assert.ok(Math.abs(last.rainAlpha-.45)<1e-12);
});
