import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {confirmedDoubloonCount,showDoubloonDisplay,clearDoubloonDisplay,createCabinTreasure,DOUBLOON_KEY} from '../js/dock/cabinTreasure.js';
const room=()=>{const r=new THREE.Group();r.userData.D=11;return r;};
test('only a valid authoritative forge state can count held doubloons',()=>{
 for(const r of [null,{ok:false,stock:{[DOUBLOON_KEY]:1}},{ok:true,stock:{}},{ok:true,stock:{[DOUBLOON_KEY]:-1}},{ok:true,stock:{[DOUBLOON_KEY]:1.3}}])assert.equal(confirmedDoubloonCount(r),null);
 assert.equal(confirmedDoubloonCount({ok:true,stock:{[DOUBLOON_KEY]:27}}),27);
});
test('actual shallow mounted display scales to a bounded coin set, not collision or game stock',()=>{
 for(const low of [false,true]){
  const r=room();assert.equal(showDoubloonDisplay(r,27,low),true);
  const d=r.getObjectByName('cabin-doubloon-display');assert.equal(d.userData.shown,12);
  const box=new THREE.Box3().setFromObject(d);
  assert.ok(box.max.z<5.5&&box.min.z>5.3&&box.min.y>2.9&&box.max.y<3.6);
  assert.ok(box.min.x>-3.3&&box.max.x<-2.3);
  assert.equal(showDoubloonDisplay(r,27,low),true);assert.equal(r.children[0],d);
  assert.equal(showDoubloonDisplay(r,0,low),true);assert.equal(r.getObjectByName('cabin-doubloon-display'),undefined);
 }
});
test('stale read, changed captain and zero inventory never leave another captain’s display',async()=>{
 let r=room(),active=true,same=true,resolve;
 const t=createCabinTreasure({room:()=>r,active:()=>active,load:()=>new Promise(fn=>resolve=fn)});
 const pending=t.refresh();await Promise.resolve();
 r=room();resolve({count:3,same:()=>same});assert.equal(await pending,false);
 assert.equal(r.children.length,0);
 assert.ok(t.fromInventory(3,()=>same));assert.equal(r.children.length,1);
 same=false;t.tick();assert.equal(r.children.length,0);
 assert.equal(t.fromInventory(3,()=>same),false);
 same=true;assert.ok(t.fromInventory(1,()=>same));assert.ok(t.fromInventory(0,()=>same));assert.equal(r.children.length,0);
 active=false;assert.equal(t.fromInventory(3,()=>same),false);
 clearDoubloonDisplay(r);
});
