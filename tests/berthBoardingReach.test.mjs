import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {parkedPose,hullHalfBeam,BOARDING_PARK_GAP,PARK_GAP} from '../js/dock/parkPose.js';
import {isBerthTransfer} from '../js/dock/berthSync.js';
import {boardingPlankY} from '../js/shipAccess.js';
const berth=(id,edge,base,remote=false)=>({id,edge:{x:edge,z:0},away:{x:1,z:0},x:edge+base,z:0,yaw:0,remote});
const toy=(half,plank=true)=>{
 const mesh=new T.Group(),body=new T.Group();mesh.add(body);
 body.add(new T.Mesh(new T.BoxGeometry(half*2,1,6)));
 mesh.userData={body,beam:2,depth:3,deckY:1,walkInfo:{boardingBay:plank?{plank:{}}:null}};
 return {mesh};
};
test('physical hull sized berths close the same short dry gap without moving the pier or legacy hull',()=>{
 const west=berth('B1',0,7.75),east=berth('B11',100,16.5,true);
 for(const half of [3.9,4.8,6.5,11.65]){
  const ship=toy(half);
  for(const b of [west,east]){
   const p=parkedPose(ship,b);assert.ok(Math.abs(hullHalfBeam(ship)-half)<1e-6);
   assert.ok(Math.abs(p.x-b.edge.x-half-BOARDING_PARK_GAP)<1e-6);
  }
 }
 const legacy=toy(3.9,false);
 assert.equal(parkedPose(legacy,west).x,west.x);
 assert.equal(PARK_GAP,2);
});
test('inward remote berth transfer requires the receiver’s exact rendered hull, not an arbitrary near-dock position',()=>{
 const west=berth('B1',0,7.75),east=berth('B11',100,16.5,true),ship=toy(3.9);
 const packet=b=>({...parkedPose(ship,b),y:b.yaw,v:0,t:0,a:1,l:1,dk:b.id,ds:1});
 const p=packet(west),q=packet(east);
 assert.equal(isBerthTransfer([west,east],west.id,p,q,ship),true);
 assert.equal(isBerthTransfer([west,east],west.id,p,q),false);
 assert.equal(isBerthTransfer([west,east],west.id,p,{...q,x:q.x+.4},ship),false);
 assert.equal(isBerthTransfer([west,east],west.id,p,{...q,z:q.z+.3},ship),false);
 assert.equal(isBerthTransfer([west,east],west.id,p,{...q,v:1},ship),false);
});
test('visible timber slope is mirrored, continuous and clamps to its true anchor and nose',()=>{
 const p={start:1.4,end:3.8,y:1.3,rise:1.18};
 assert.equal(boardingPlankY(p,0),p.y);assert.equal(boardingPlankY(p,-p.end),p.y+p.rise);
 assert.equal(boardingPlankY(p,p.end+3),p.y+p.rise);
 assert.equal(boardingPlankY(p,2.6),boardingPlankY(p,-2.6));
 assert.ok(Math.abs(boardingPlankY(p,2.6)-(p.y+p.rise/2))<1e-9);
});

test('Celestial non-solid stardust does not move berth positions, but every solid ornament still does',()=>{
 const ship=toy(3.9);ship.mesh.userData.skinId='celestial';
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([20,1,0,20,1,0,20,1,0],3));
 g.setAttribute('corner',new T.Float32BufferAttribute([0,0,1,0,0,1],2));
 g.setAttribute('gl',new T.Float32BufferAttribute(new Float32Array(12),4));
 g.setAttribute('gcol',new T.Float32BufferAttribute(new Float32Array(9),3));
 ship.mesh.userData.body.add(new T.Mesh(g,new T.ShaderMaterial({transparent:true,depthWrite:false})));
 const ornament=new T.Mesh(new T.BoxGeometry(.5,.5,.5));ornament.position.set(4.1,1,0);ship.mesh.userData.body.add(ornament);
 assert.ok(Math.abs(hullHalfBeam(ship)-4.35)<1e-6);
 const other=toy(3.9);other.mesh.userData.skinId='leviathan';other.mesh.userData.body.add(new T.Mesh(g,new T.ShaderMaterial({transparent:true,depthWrite:false})));
 assert.equal(hullHalfBeam(other),20,'unrelated skin conservative envelope unchanged');
});

test('animated solid prestige ornaments use both actual authored LOD bounds and the existing conservative envelope',()=>{
 const low=toy(3.9),high=toy(3.9),geos=[new T.BoxGeometry(8,1,2),new T.BoxGeometry(9,1,2)];
 for(const [i,s] of [low,high].entries()){
   const u=s.mesh.userData;u.skinId='leviathan';
   const lift=new T.Group();lift.name='pvpLift';u.body.add(lift);
   lift.add(new T.Mesh(geos[i]));
   u.parkCanonicalParts=geos;u.parkCanonicalEffects=[[4.8,1,0,1,0,2,0]];
 }
 const a=hullHalfBeam(low),b=hullHalfBeam(high);
 assert.equal(a,b);assert.ok(a>=4.5);assert.ok(a>=4.8-1e-6);
 const b1=berth('B1',0,7.75);assert.deepEqual(parkedPose(low,b1),parkedPose(high,b1));
});

import {createDocking} from '../js/dock/docking.js';
test('hull-specific mooring keeps a server-confirmed stable berth during duplicate peer snapshots',()=>{
 const a=berth('B1',0,7.75),b=berth('B2',50,7.75);
 const ship=toy(3.9),d=createDocking({berths:[a,b],myId:'zzzzzz'});
 d.moor(ship,a,true);
 assert.equal(d.st.leased,true);assert.equal(d.berth.id,'B1');
 const p=parkedPose(ship,a);assert.equal(ship.x,p.x);
 assert.equal(d.onPeer('aaaaaa','B1',1),null);
 assert.equal(d.berth.id,'B1');assert.equal(ship.x,p.x);
 assert.equal(d.moveTo(ship,b,true),true);
 assert.equal(d.st.leased,true);assert.equal(d.berth.id,'B2');
 assert.equal(d.onPeer('aaaaaa','B2',1),null);
 d.release();assert.equal(d.st.leased,false);assert.equal(d.berth,null);
});
