import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
globalThis.location={hostname:'localhost',search:'?coast=1',href:'http://localhost/?coast=1'};
const {coastLayout}=await import('../js/dock/layout.js');
const {mapLadders,ladderCatalog,LADDER,climbPath,berthRecoveryLadders,createLadders}=await import('../js/dock/ladders.js');
const {addBerthRecoveryArt,createHarborDeckLookup}=await import('../js/dock/world.js');
const {Kit}=await import('../js/island/kit.js');
const layout=await coastLayout();
const stations=mapLadders(layout.berthRescue,{});
const deckAt=createHarborDeckLookup(layout.decks);
const near=(a,b)=>Math.abs(a-b)<1e-6;

test('all fourteen berth recovery ladders align to the original marker and open water face',()=>{
  assert.equal(stations.length,14);
  assert.equal(new Set(stations.map(s=>s.id)).size,14);
  for(const b of layout.berths){
    const L=stations.find(s=>s.berth===b.id);
    assert.ok(L?.climbable && L.upOnly,b.id);
    assert.deepEqual([L.landX,L.landZ,L.yTop],[b.ashore.x,b.ashore.z,b.ashore.y]);
    const dx=L.x-b.ashore.x,dz=L.z-b.ashore.z;
    assert.ok(near(dx*L.outZ-dz*L.outX,0),b.id+' in line');
    assert.ok(near((L.x-b.edge.x)*L.outX+(L.z-b.edge.z)*L.outZ,.2),b.id+' outside physical edge');
    assert.ok(near(deckAt(L.landX,L.landZ),L.yTop),b.id+' walkable');
    assert.equal(deckAt(L.grabX,L.grabZ),null,b.id+' grab in water');
    assert.ok(Number.isFinite(deckAt(L.landX,L.landZ,true)),b.id+' no roof cut');
    assert.deepEqual(climbPath(L,L.grabX,-1.1,L.grabZ,1),{x:L.landX,z:L.landZ,y:L.yTop,phase:'over'});
  }
  assert.deepEqual(berthRecoveryLadders([{away:{x:0,z:0}}]),[]);
  assert.equal(layout.east.ladders.length,6,'original Crimson ladders unchanged');
  assert.equal(ladderCatalog({PV:layout.FM.PV}).length,27,'original Harbor ladders unchanged');
});

test('one static shared material batch places real rungs at B5/B10/Crimson and leaves dock collision unchanged',()=>{
  const kit=new Kit(), sea=layout.FM.FOOT_SWIM.seaY;
  for(const L of stations)addBerthRecoveryArt(kit,L,sea);
  assert.equal(kit.b.size,1);
  const shape=kit.build({toon:new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})},{}).children[0];
  shape.updateMatrixWorld(true);
  assert.ok(shape.geometry.attributes.position.count/3 < 5500);
  for(const L of stations){
    const ray=new T.Raycaster(new T.Vector3(L.x+L.outX,sea-.36,L.z+L.outZ),new T.Vector3(-L.outX,0,-L.outZ),0,1.15);
    assert.ok(ray.intersectObject(shape).length,L.id+' real middle rung');
    assert.ok(near(Math.hypot(L.grabX-L.x,L.grabZ-L.z),LADDER.grabOff));
    assert.equal(deckAt(L.grabX,L.grabZ,true),null,'no new roof at the ladder');
  }
});

test('every marked recovery ladder rejects a dry or falling pirate, then lifts a deliberate swimmer automatically',()=>{
  const world={ground:(x,z)=>deckAt(x,z)??-10,water:(x,z)=>deckAt(x,z)==null?0:null,blocked:()=>false,layer(){}};
  for(const b of layout.berths){
    const w={active:true,ride:null,keys:{},joy:{on:false,x:0,y:0},body:{air:false,swim:false,wade:0},drags:new Map()};
    const lad=createLadders({world,layout,walker:{w},pirate:{object:{userData:{}}}});
    const L=lad.list.find(x=>x.berth===b.id);
    assert.ok(L.climbable&&L.upOnly,b.id);
    Object.assign(w,{x:L.landX,y:L.yTop,z:L.landZ,camYaw:L.climbYaw+Math.PI,keys:{KeyW:true}});
    assert.equal(lad.climb(L,true),false,b.id+' explicit top mount rejected');
    lad.tick(1/30);assert.equal(w.ride,null,b.id+' deck walk');
    w.jumpQ=true;lad.tick(1/30);assert.equal(w.ride,null,b.id+' deck jump');
    Object.assign(w,{x:L.grabX,y:-.2,z:L.grabZ,camYaw:L.climbYaw,jumpQ:false});
    Object.assign(w.body,{air:true,swim:false});
    lad.tick(1/30);assert.equal(w.ride,null,b.id+' falling');
    Object.assign(w.body,{air:false,swim:true});w.y=-1.07;
    lad.tick(1/30);assert.equal(w.ride,null,b.id+' splash cooldown');
    w.keys={};
    for(let i=0;i<60;i++)lad.tick(1/30);
    assert.equal(w.ride,null,b.id+' contact without input');
    w.keys={KeyW:true};lad.tick(1/30);assert.ok(w.ride,b.id+' deliberate inward approach');
    w.keys={}; // release all input, the recovery is automatic
    for(let i=0;i<120&&w.ride;i++)w.ride(1/30);
    assert.equal(w.ride,null,b.id+' finished');assert.deepEqual([w.x,w.y,w.z],[L.landX,L.yTop,L.landZ],b.id+' exact landing');
  }
});
