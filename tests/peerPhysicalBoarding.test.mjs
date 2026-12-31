import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
const grad={addColorStop(){}};
const ctx=new Proxy({}, {get:(_,k)=>k==='getImageData'?(_,__,w,h)=>({data:new Uint8ClampedArray(w*h*4)}):k==='measureText'?()=>({width:10}):k==='createLinearGradient'||k==='createRadialGradient'?()=>grad:()=>{}});
globalThis.Image=class{set src(v){queueMicrotask(()=>this.onerror?.());}};
globalThis.document={createElement:()=>({width:64,height:64,style:{},getContext:()=>ctx}),documentElement:{classList:{contains:()=>false}},baseURI:'https://offline.invalid/'};
globalThis.location={hostname:'127.0.0.1',search:'',href:'http://127.0.0.1'};
globalThis.localStorage={getItem:()=>null};globalThis.addEventListener=()=>{};globalThis.window=globalThis;
globalThis.fetch=async()=>{throw Error('Local fixture only');};
const {KIT}=await import('../js/shipKit.js');KIT.ready=true;
const {compileRemoteSteps}=await import('../js/upgradeVisuals.js');
const {pvpSkin}=await import('../js/pvpSkins.js');
const {disposeShip}=await import('../js/ships.js');
const {mountDeckSurface}=await import('../js/dock/deckWalk.js');
const {makeBoarding,ropeWaterLanding,ropeRoute,climb,shoreBoardPose,shoreJumpContact,shipRailJump}=await import('../js/shipAccess.js');
const {PHYS}=await import('../js/onfoot/physics.js');
const world={ground:()=>-25,water:()=>0,waterAtHeight:()=>0,deckAt:()=>null,blocked:()=>false};
for(const hull of [0,1,2,3,4,5,6])test('remote hull '+hull+' has two genuine wet recovery ropes and exterior jump support',()=>{
 const work={},step=compileRemoteSteps({hull,cannons:hull?8:0,sails:6},{quality:'low',pvp:true,flagMap:new T.Texture(),skin:pvpSkin('classic')},work);
 while(!step.next().done){}
 const mesh=work.mesh,scene=new T.Scene();scene.add(mesh);mesh.position.set(18,.1,-27);mesh.rotation.y=.67;mesh.updateMatrixWorld(true);
 const deckFrame=mesh.userData.body.getObjectByName('pvpLift')||mesh.userData.body;
 const p=deckFrame.getWorldPosition(new T.Vector3()),sz=deckFrame.getWorldScale(new T.Vector3());
 const frame={x:p.x,y:p.y,z:p.z,yaw:.67,scale:sz.x,scaleY:sz.y,scaleZ:sz.z};
 const W={x:0,y:-PHYS.float,z:0,swim:true,body:{swim:true,air:false},yaw:0,camYaw:0,keys:{KeyW:true},speed:0};
 const surface=mountDeckSurface(mesh.userData,frame,()=>W),D={surface,frame,mesh,deckFrame};
 try{
  D.bridge=makeBoarding(D,null,world);assert.ok(D.bridge);assert.equal(D.bridge.ladders.length,2);
  for(const L of D.bridge.ladders){
    const landing=ropeWaterLanding(D,L,world);assert.ok(landing.valid&&!landing.dry);
    [W.x,W.y,W.z]=surface.global(landing.point.x,landing.point.y,L.R.z);
    W.swim=true;W.body.swim=true;
    let done=false;const obj=new T.Object3D();
    climb(D,W,obj,ropeRoute(D,L,landing),-L.side*Math.PI/2,()=>done=true,{manual:true,rope:true,automaticUp:true,wetWaterline:true});
    for(let i=0;W.ride&&i<500;i++)W.ride(.08);
    assert.equal(done,true);
    const [u,v]=surface.local(W.x,W.z);
    assert.ok(surface.deck.layers(u,v).some(x=>x.stage==='deck'));
    assert.ok(Math.abs(u-L.L.x)<.02&&Math.abs(v-L.L.z)<.02);
  }
  const pl=mesh.userData.walkInfo.boardingBay.plank;
  const [x,y,z]=surface.global(pl.rim+.5,pl.y,pl.z);
  const pose=shoreBoardPose(D);
  const hit=shoreJumpContact(D,{swim:false,body:{y:y+.5}},x,z,{side:1,railCleared:true},pose);
  assert.ok(hit&&['plank','deck'].includes(hit.stage));
  assert.equal(shoreJumpContact(D,{swim:false,body:{y:y-1}},x,z,{side:1},pose),null);
  D.bridge.remove();assert.equal(deckFrame.getObjectByName('ship-rope-boarding-ladders'),undefined);
 }finally{disposeShip(mesh);}
});
test('physical guest is presentation-only, old invite and own-ship paths remain separate',()=>{
 const s=readFileSync(new URL('../js/dock/index.js',import.meta.url),'utf8');
 assert.match(s,/D\.physicalGuest=true;D\.visit=\{id:D\.guestId\}/);
 assert.match(s,/if\(D\.physicalGuest\)return out\(null\)/);
 assert.match(s,/fnet\.netState\(deckWalk\?\{active:false\}:walker, fast\), vg:physicalGuestWire\(\)/);
 assert.match(s,/if\(deckWalk\?\.physicalGuest\)return false;return deckWalk\?\.atSea/);
 assert.match(s,/if\(deckWalk\.physicalGuest&&!peerGuestShip\(deckWalk\)\)/);
});
