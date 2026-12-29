import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';

const ctx=new Proxy({}, {get:(_,k)=>k==='createRadialGradient'?()=>({addColorStop(){}}):()=>{}});
globalThis.document={createElement:()=>({getContext:()=>ctx})};
const {Group}=await import('three');
const {buildQuarters}=await import('../js/captainQuarters.js');
const {disposeShip}=await import('../js/ships.js');

function quarters({lite=true,shadows=false,wall=2.45,doorZ=-1.25}={}){
  const ship=new Group();
  const route={lower:{top:4.1},door:{z:doorZ,y:1.23,height:2.34}};
  buildQuarters(ship,route,{lite,shadows,wallAt:()=>wall,deckY:()=>1.2,aft:-8,split:-3.2});
  const group=ship.getObjectByName('captain-quarters');
  const meshes=[];
  group.traverse(m=>{if(m.isMesh)meshes.push(m);});
  assert.deepEqual(meshes.map(m=>m.name),['quarters.chart-display','quarters.fittings','quarters.glass','portLeaf','starboardLeaf']);
  return {ship,room:route.room,route,group,meshes};
}

test('same cabin reuses the finished buffers and keeps shadows and routes local to each ship',()=>{
  const a=quarters({lite:false,shadows:true});
  const windowX=a.room.windows[0].x;
  a.room.windows[0].x+=8;
  const b=quarters({lite:false});
  assert.notEqual(a.room,b.room);
  assert.notEqual(a.route.leaves[0].hinge,b.route.leaves[0].hinge);
  a.route.leaves[0].hinge.rotation.y=.4;
  assert.notEqual(a.route.plan.stair,b.route.plan.stair);
  assert.equal(b.route.leaves[0].hinge.rotation.y,0);
  assert.equal(b.route.cover,undefined);
  assert.equal(b.room.windows[0].x,windowX);
  assert.deepEqual(b.group.position.toArray(),[0,1.2,-8]);
  for(const [i,m] of a.meshes.entries()){
    const n=b.meshes[i];
    assert.notEqual(m,n);
    assert.equal(m.geometry,n.geometry);
    assert.equal(m.material,n.userData.cabinMaterial);
    assert.ok(m.userData.noMerge&&n.userData.sharedGeo);
    assert.equal(m.castShadow,m.name==='quarters.fittings');
    assert.equal(n.castShadow,false);
  }
  const low=quarters();
  assert.ok(low.meshes.find(m=>m.name==='quarters.fittings').geometry.index.count<b.meshes.find(m=>m.name==='quarters.fittings').geometry.index.count);
  for(const c of [a,b,low])disposeShip(c.ship);
});

test('two-layout cache evicts by recency and frees all shared batches only after the last ship exits',()=>{
  const a=quarters({wall:2.15}),b=quarters({wall:2.75});
  assert.notEqual(a.room.windows.length,b.room.windows.length);
  const twin=quarters({wall:2.15});
  const freed=[];
  for(const c of [a,b])for(const m of c.meshes)m.geometry.addEventListener('dispose',()=>freed.push(c));
  disposeShip(b.ship);
  assert.equal(freed.length,0);
  const shifted=quarters({wall:2.15,doorZ:-.85});
  assert.notEqual(shifted.meshes.find(m=>m.name==='quarters.fittings').geometry,a.meshes.find(m=>m.name==='quarters.fittings').geometry);
  assert.deepEqual(freed,Array(5).fill(b));
  const other=quarters({wall:2.35});
  disposeShip(a.ship);
  disposeShip(a.ship);
  assert.equal(freed.length,5);
  disposeShip(twin.ship);
  assert.deepEqual(freed,[...Array(5).fill(b),...Array(5).fill(a)]);
  disposeShip(shifted.ship);
  disposeShip(other.ship);
});
