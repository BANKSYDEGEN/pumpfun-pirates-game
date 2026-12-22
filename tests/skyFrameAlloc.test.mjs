import test from 'node:test';
import assert from 'node:assert/strict';
import {evalSky,evalSkyNow,skyPhase,isStormForced,clearPhase,runFrom,setPhase} from '../js/skyCycle.js';

test('query reuse follows actual URL changes and preserves the existing override priorities',()=>{
 const saved=globalThis.location, oldClass=globalThis.URLSearchParams, savedWindow=globalThis.window;
 let parses=0;
 globalThis.URLSearchParams=class extends oldClass {constructor(...args){super(...args);parses++;}};
 globalThis.location={search:'?foo=%3F&sky=SunSet'};
 try{
  clearPhase();
  globalThis.window={};
  const now=1445000;
  const first=evalSkyNow(0,now);
  assert.deepEqual(first,evalSky(.74,0,now));
  for(let j=0;j<30;j++){assert.equal(skyPhase(now),first.phase);assert.equal(isStormForced(),null);assert.deepEqual(evalSkyNow(0,now),first);}
  assert.equal(parses,1);
  globalThis.location.search='?sky=storm&sky=sunny';
  assert.equal(isStormForced(),1);assert.deepEqual(evalSkyNow(0,now),evalSky(.5,1,now));
  assert.equal(parses,2);
  globalThis.window.__pfpSkyPhase='sunrise';
  assert.deepEqual(evalSkyNow(0,now),evalSky(.26,1,now));
  assert.equal(parses,2);
  globalThis.window.__pfpSkyPhase='auto';globalThis.location.search='?sky=0.125';
  assert.deepEqual(evalSkyNow(.8,now),evalSky(.125,.8,now));
  assert.equal(parses,3);
  setPhase('storm');runFrom(.25,now);
  assert.deepEqual(evalSkyNow(.8,now),evalSky(.25,1,now));
  clearPhase();
  globalThis.location.search='';assert.deepEqual(evalSkyNow(0,now),evalSky(((now/1000)/1200%1+1)%1,0,now));
  assert.equal(parses,4);
 } finally{
  clearPhase();globalThis.URLSearchParams=oldClass;
  if(saved===undefined)delete globalThis.location;else globalThis.location=saved;
  if(savedWindow===undefined)delete globalThis.window;else globalThis.window=savedWindow;
 }
});

test('returned palette samples keep their former uniqueness and aliases',()=>{
 const a=evalSky(.5,.1,150), b=evalSky(.5,.1,150);
 assert.deepEqual(a,b);assert.strictEqual(a.fogColor,a.horiz);assert.strictEqual(a.keyColor,a.sunColor);
 assert.notStrictEqual(a.sunDir,a.keyDir);
 for(const k of ['zenith','mid','horiz','sunColor','moonColor','hemiSky','hemiGround','sunDir','moonDir','keyDir'])assert.notStrictEqual(a[k],b[k]);
 a.horiz.r=123;a.sunColor.g=777;a.hemiSky.r=589;a.moonColor.b=-12;
 assert.deepEqual(evalSky(.5,.1,150),b);
 const night=evalSky(.92,0,200);
 assert.strictEqual(night.keyColor,night.moonColor);
});
