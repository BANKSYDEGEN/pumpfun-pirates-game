import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
globalThis.location={hostname:'localhost',search:'?coast=1',href:'http://localhost/?coast=1'};
const {coastLayout}=await import('../js/dock/layout.js');
const {mapLadders,ladderCatalog,LADDER,climbPath,berthRecoveryLadders}=await import('../js/dock/ladders.js');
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
    assert.ok(L?.climbable,b.id);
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
