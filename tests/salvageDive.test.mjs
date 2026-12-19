import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { fakeDom } from './helpers/fakeDom.mjs';
const dom = fakeDom();
const { createWalker } = await import('../js/onfoot/walker.js');
const { createSalvageDive } = await import('../js/island/moneyMakers/dive.js');
const { SITES } = await import('../js/island/moneyMakers/index.js');
const F = await import('../js/island/foot.js');
const toF = F.CO.fromHarbor;
const sim = () => {
  const world = { ground:(x,z)=>F.H(...toF(x,z)), water:(x,z)=>F.waterAt(...toF(x,z)), blocked:()=>false };
  const camera = new T.PerspectiveCamera(), canvas = dom.doc.createElement('canvas'), pirate = { object:new T.Group(), update(){} };
  const walker = createWalker({camera,canvas,world,pirate}), calls=[], messages=[];
  const ui = { visible:false, show(on){ this.visible=on; }, set(o,p,name,d){ Object.assign(this,{o,p,name,d}); } };
  const dive = createSalvageDive({ walker,world,pirate,camera,ui,toast:m=>messages.push(m),gather:d=>calls.push(d.id) });
  const step=(n=1)=>{ for(let i=0;i<n;i++)walker.update(1/60); };
  const wait=(f,n=2200)=>{ while(!f()&&n-->0)step(); assert.ok(f(),'timed out at '+dive.state.phase); };
  return { world,camera,walker,dive,ui,calls,messages,step,wait };
};
const flush = () => new Promise(resolve=>setImmediate(resolve));

for(const site of SITES.dive) test(site.id + ': actual walker descends, searches, opens salvage once, and returns to swimming', async () => {
  const {world, camera, walker:w,dive:d,ui,calls,step,wait}=sim();
  w.enter(site.x,site.z,0);
  const water = world.water(w.w.x,w.w.z);
  assert.ok(water - world.ground(w.w.x,w.w.z)>2.5);
  assert.equal(d.start(site),true);
  assert.equal(d.actions().a,null,'no mash-to-skip descent');
  wait(()=>d.state.phase==='search');
  assert.ok(w.w.y<water-4 && camera.position.y<water, 'camera and body go underwater');
  assert.equal(d.actions().a,null,'must move to search the wreck');
  if(site.kind==='chest') w.onKey({code:'KeyW',preventDefault(){}},true);
  else Object.assign(w.w.joy,{on:true,x:0,y:-1}); // touch and pad share the walker stick
  wait(()=>!!d.actions().a);
  w.onKey({code:'KeyW',preventDefault(){}},false); w.w.joy.on=false;
  d.actions().a.fn();
  const before=d.state.o2;
  d.actions().a.fn(); // deliberate miss at start of the first band
  assert.equal(d.state.stage,0); assert.equal(d.state.o2,before-8);
  for(let i=0;i<(site.kind==='chest'?3:2);i++) {
    wait(()=>Math.abs(ui.d.cursor-ui.d.center)<0.023);
    d.actions().a.fn();
  }
  assert.equal(d.state.phase,'surface');
  assert.deepEqual(calls,[],'no claim until the diver surfaces');
  wait(()=>!d.state.on); await flush();
  assert.deepEqual(calls,[site.id]); assert.equal(w.w.ride,undefined); assert.equal(ui.visible,false);
  assert.equal(w.w.body.swim,true); assert.ok(Math.abs(w.w.x-site.x)<1e-5 && Math.abs(w.w.z-site.z)<1e-5);
  step(12); assert.deepEqual(calls,[site.id]);
});

test('early cancel, oxygen loss, and forced exit never claim salvage or leak a camera/ride hook', async() => {
  const site=SITES.dive[0];
  const {walker:w,dive:d,ui,calls,messages,step,wait}=sim();
  w.enter(site.x,site.z,0);
  for(const mode of ['cancel','out of breath','leave']) {
    assert.equal(d.start(site),true);
    if(mode==='cancel') { step(12); d.actions().b.fn(); wait(()=>!d.state.on); }
    if(mode==='out of breath') { step(2100); assert.ok(messages.some(m=>m.includes('OUT OF BREATH'))); }
    if(mode==='leave') { step(90); d.stop(); }
    assert.equal(w.w.camHook,undefined); assert.equal(w.w.ride,undefined); assert.equal(ui.visible,false);
  }
  await flush(); assert.deepEqual(calls,[]);
});
