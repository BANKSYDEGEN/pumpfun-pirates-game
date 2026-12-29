import './helpers/threeRegister.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
const T=await import('three');
const {wildCrabs}=await import('../js/island/wildCrabs.js');
const {shells,shoreMesh,spans,buildFlock}=await import('../js/island/shoreLifeV9.js');
const {crabSites,visualCrabSites}=await import('../js/island/crabSites.js');
const {ISLAND_GOODS}=await import('../js/inventory/islandGoods.js');
const {contactField}=await import('../js/wildlifeContact.js');
test('50 visual crab anchors fit actual island elevations and preserve existing inventory IDs',async()=>{
 globalThis.location={search:'?coast=1'};
 const FM=await import('../js/island/foot.js');
 assert.equal(new Set(crabSites.map(s=>s.slot)).size,50);
 assert.deepEqual(visualCrabSites.map(s=>[s.slot,s.id]),crabSites.map(s=>[s.slot,s.id]));
 for(const {slot,id,x,y,z} of visualCrabSites){const actual=FM.H(...FM.CO.fromHarbor(x,z));assert.ok(actual>=.28&&Math.abs(actual-y)<=.62,slot);assert.equal(ISLAND_GOODS[id].src,'crab');}
});
for(const low of [true,false])test('real crab color batches, distance/foot cap, visual-only, and clear away from player '+low,()=>{
 const root=new T.Group(), world={blocked:()=>false,ground:()=>1};
 const crab=wildCrabs(root,world,{low});assert.equal(crab.pick,undefined);
 for(const id of Object.keys(shells)){
  const s=crabSites.find(s=>s.id===id);crab.tick(.1,{x:s.x,y:s.y,z:s.z},true);
  const batch=root.getObjectByName('wild_'+id);assert.ok(batch?.count>0,id);
  assert.ok(crab.visibleCount<=(low?6:14));
 }
 crab.tick(.1,{x:0,y:0,z:0},false);assert.equal(crab.visibleCount,0);
 world.blocked=()=>true;crab.tick(.1,crabSites[0],true);assert.equal(crab.visibleCount,0);
});
test('all shore species have finite geometry and reduced Low triangle counts, flock hides at distance',()=>{
 for(const id of [...Object.keys(shells),'gull','pelican']){
  const l=shoreMesh(id,1,{value:0},{low:true}),h=shoreMesh(id,1,{value:0});
  assert.ok(l.geometry.index.count<h.geometry.index.count*.55,id);
  assert.ok(l.geometry.attributes.position.array.every(Number.isFinite));
 }
 const flock=buildFlock(true,{value:0});flock.userData.tick(1,{x:0,y:1,z:0},()=>25);
 assert.ok(flock.visible);for(const m of flock.children)for(let i=0;i<m.count;i++)assert.ok(m.instanceMatrix.array[i*16+13]>=29);
 flock.userData.tick(2,{x:900,y:1,z:0},()=>25);assert.equal(flock.visible,false);
});
test('animal contacts follow core/tail, permit overlap escape, vanish after unload',()=>{
 const f=contactField();f.begin();f.record(0,-2,0,0,0,6.8,'shark');
 assert.equal(f.blocked(.15,-2.6,2.1),true);assert.equal(f.blocked(2,-2.6,0),false);assert.equal(f.blocked(0,-6,0),false);
 assert.equal(f.blocked(.3,-2.6,0,{x:0,y:-2.6,z:0}),false);f.begin();assert.equal(f.blocked(0,-2.6,0),false);
});
