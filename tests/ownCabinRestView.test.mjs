import './helpers/threeRegister.mjs';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createPlayerView} from '../js/playerView.js';
import test from 'node:test';
import {createRest} from '../js/dock/bedDesk.js';
import {quartersRestSpot} from '../js/dock/quartersRest.js';
import {quartersPlan} from '../js/shipAccess.js';
test('physical captain bed and desk retain a fitted flat-screen first-person view and still stand',()=>{
  const el=()=>({addEventListener(){},setAttribute(){},closest(){return null},dataset:{}});
  const elements=new Map();
  globalThis.document={getElementById(id){if(!elements.has(id))elements.set(id,el());return elements.get(id);},addEventListener(){}};
  globalThis.addEventListener=()=>{};
  globalThis.localStorage={getItem(k){return k==='pfp_perspective_1'?'{"first":true}':null;}};
  const room={room:{half:2.1,length:3.7,z:-8,floor:1.4,height:2.30},door:{z:-4.02,closed:false}};
  room.plan=quartersPlan(room);
  const w={active:true,pitch:0,camYaw:0,yaw:0,body:{},keys:{}}, pirate={object:new THREE.Group()};
  let now=0;
  const rest=createRest({walker:{w},pirate,getOrigin:()=>({x:0,y:0,z:0}),now:()=>now});
  let cameraSamples=0, q=null, isOwn=true, suspended=false;
  const camera=new THREE.PerspectiveCamera(); camera.position.set(-3,4,5);
  const viewEye=new THREE.Vector3();
  const frame=new THREE.Group(); frame.position.set(100,0,50); frame.rotation.y=.63; frame.scale.set(1.16,1.05,1.302); frame.updateMatrixWorld();
  const dock={walker:{w},pirate,deckWalking:true,viewRestEye(out){if(!q||!rest.posed)return false;cameraSamples++;frame.localToWorld(out.fromArray(q.eye));return true;},get ownCabinRestEye(){return isOwn&&!!rest.state?.spot.cabinRest;},get viewSuspended(){return suspended;},get posed(){return rest.posed;}};
  const v=createPlayerView({game:{state:'playing'},scene:new THREE.Scene(),camera,renderer:{xr:{}},canvas:el(),player:()=>({alive:true,mesh:frame}),dock:()=>dock,blocked:()=>false,spectating:()=>false,disabled:()=>false,key:()=>''});
  v.begin(1/60);assert.equal(v.requested,true);assert.equal(v.firstPerson,true);
  for(const tag of ['bed','desk']){
   q=quartersRestSpot(room,tag,.12,room.plan.z+1.3);
   const p=([x,y,z])=>({x,y,z,yaw:q.yaw});
   assert.ok(rest.begin(tag,{pose:p(q.anchor),seats:[p(q.anchor)],stand:p(q.stand),cabinRest:q}));
   w.cabinRestPitch=q.pitch;
   const before=cameraSamples;
   v.begin(1/60);
   assert.equal(v.requested,true);
   assert.equal(v.firstPerson,true);
   {
     assert.ok(cameraSamples>before);
     const prior=camera.position.clone();
     v.apply(); frame.localToWorld(viewEye.fromArray(q.eye));
     assert.ok(camera.position.distanceTo(viewEye)<1e-7, 'actual resting rendered eye');
     assert.equal(elements.get('pv-dot').hidden,true);
     v.beforeDraw(); assert.equal(pirate.object.visible,false);
     v.restore(); assert.equal(pirate.object.visible,true); assert.ok(camera.position.distanceTo(prior)<1e-9);
     suspended=true;v.begin(1/60);assert.equal(v.firstPerson,false);suspended=false;
     isOwn=false;v.begin(1/60);assert.equal(v.firstPerson,false);isOwn=true;
     w.down=true;v.begin(1/60);assert.equal(v.firstPerson,false);w.down=false;
     v.begin(1/60);assert.equal(v.firstPerson,true);assert.equal(w.pitch,q.pitch);
     v.cycleView();v.begin(1/60);assert.equal(v.requested,false);assert.equal(v.firstPerson,false);assert.ok(rest.posed);
     v.cycleView();v.cycleView();v.cycleView();v.begin(1/60);
     assert.equal(v.requested,true);assert.equal(v.firstPerson,true);assert.equal(w.pitch,q.pitch);
   }
   assert.equal(rest.prompt()?.label,'GET UP');
   if(tag==='bed'){now+=.4;w.keys.KeyW=true;assert.ok(rest.update());w.keys.KeyW=false;}
   else assert.ok(rest.end());
   delete w.cabinRestPitch;assert.equal(rest.posed,false);assert.deepEqual([w.x,w.y,w.z],q.stand);
   v.begin(1/60);assert.ok(v.firstPerson);
  }
});
