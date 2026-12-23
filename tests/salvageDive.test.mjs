import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { fakeDom } from './helpers/fakeDom.mjs';
const dom = fakeDom();
const { createWalker } = await import('../js/onfoot/walker.js');
const { createSalvageDive } = await import('../js/island/moneyMakers/dive.js');
// Retired stations are historical low-level fixtures, never registered in the game.
const SITES = {dive:[{ id: 'wreck_a', x: 1135, z: 460, kind: 'chest', where: 'Dead Man\'s Cove wreck' }, { id: 'wreck_b', x: 1152, z: 448, kind: 'chest', where: 'Dead Man\'s Cove wreck' },
    { id: 'wreck_c', x: 1146, z: 468, kind: 'clam', where: 'Dead Man\'s Cove wreck' }, { id: 'lagoon_a', x: 680, z: 15, kind: 'clam', where: 'Lagoon' }, { id: 'lagoon_b', x: 690, z: 26, kind: 'clam', where: 'Lagoon' }]};
const F = await import('../js/island/foot.js');
const toF = F.CO.fromHarbor;
const sim = (oxygen=null) => {
  const world = { ground:(x,z)=>F.H(...toF(x,z)), water:(x,z)=>F.waterAt(...toF(x,z)), blocked:()=>false };
  const camera = new T.PerspectiveCamera(), canvas = dom.doc.createElement('canvas'), pirate = { object:new T.Group(), update(){} };
  const walker = createWalker({camera,canvas,world,pirate}), calls=[], messages=[];
  const ui = { visible:false, show(on){ this.visible=on; }, set(o,p,name,d){ Object.assign(this,{o,p,name,d}); } };
  const dive = createSalvageDive({ walker,world,pirate,camera,ui,oxygen,toast:m=>messages.push(m),gather:d=>calls.push(d.id) });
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

test('forced stop returns the actual Walker and its body to the current wave', () => {
  const site=SITES.dive[0];
  const {world,walker:w,dive:d,step,wait}=sim();
  const f=world.water;let swell=0;world.water=(x,z)=>{const y=f(x,z);return y==null?null:y+swell;};
  w.enter(site.x,site.z,0);const first=w.w.y;
  assert.equal(d.start(site),true);
  wait(()=>d.state.phase==='search');
  swell=.72;d.stop();
  assert.equal(w.w.body.swim,true);assert.equal(w.w.swim,true);
  assert.ok(Math.abs(w.w.y-(first+swell))<1e-7);
  assert.equal(w.w.y,w.w.body.y);
  step(1);assert.ok(Math.abs(w.w.y-(first+swell))<.02);
});

test('a subsequent ride, camera and jump request are not overwritten by abandoned dive cleanup', () => {
  const site=SITES.dive[0];
  const {walker:w,dive:d,wait,ui,calls}=sim();
  w.enter(site.x,site.z,0);assert.equal(d.start(site),true);wait(()=>d.state.phase==='search');
  const ride=()=> 'active',cam=()=>{};
  Object.assign(w.w,{ride,camHook:cam,ridePose:'ladder',jumpQ:true,x:w.w.x+.15});
  const x=w.w.x;
  assert.equal(d.actions(),null);
  assert.equal(w.w.ride,ride);assert.equal(w.w.camHook,cam);assert.equal(w.w.ridePose,'ladder');assert.equal(w.w.jumpQ,true);assert.equal(w.w.x,x);
  assert.equal(ui.visible,false);assert.deepEqual(calls,[]);
});

test('glint hints use current camera heading including left/right wrap', async () => {
  const {glintDirection}=await import('../js/island/moneyMakers/dive.js');
  assert.equal(glintDirection(0,2,0),'ahead');
  assert.equal(glintDirection(2,0,0),'right');
  assert.equal(glintDirection(-2,0,0),'left');
  assert.equal(glintDirection(0,-2,0),'behind');
  assert.equal(glintDirection(.015,-1,-Math.PI+.01),'ahead');
});

test('server oxygen snapshot replaces local salvage air timer and miss penalty',()=>{
 const site=SITES.dive[0];let receipt={airLeft:10,maxAir:10,drowning:false};
 const {walker:w,dive:d,ui,step,wait,calls}=sim(()=>receipt);
 w.enter(site.x,site.z,0);assert.equal(d.start(site),true);wait(()=>d.state.phase==='search');
 w.onKey({code:'KeyW',preventDefault(){}},true);wait(()=>!!d.actions().a);w.onKey({code:'KeyW',preventDefault(){}},false);
 d.actions().a.fn();d.actions().a.fn();
 assert.equal(d.state.stage,0);assert.equal(d.state.o2,100,'miss never invents a server oxygen loss');
 step(2200);assert.equal(d.state.on,true,'local wall clock does not force surfacing');
 receipt={airLeft:0,maxAir:10,drowning:true};step();assert.equal(d.state.o2,0);assert.match(ui.d.airLabel,/OUT OF AIR/);
 assert.equal(d.state.phase,'release');assert.deepEqual(calls,[]);
 d.stop();
});
