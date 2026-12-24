import './helpers/threeRegister.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from 'three';
import {fakeDom} from './helpers/fakeDom.mjs';

const dom=fakeDom({search:'?coast=1'});
const gradient={addColorStop(){}};
const ctx2d=new Proxy({}, {get:(_,k)=>k==='createLinearGradient'||k==='createRadialGradient'?()=>gradient:k==='getImageData'?()=>({data:new Uint8ClampedArray(64)}):k==='measureText'?()=>({width:4}):()=>{}});
const create=dom.doc.createElement;dom.doc.createElement=t=>Object.assign(create(t),{getContext:()=>ctx2d});
globalThis.localStorage={getItem:()=>null,setItem(){}};
globalThis.Image=class{set src(v){this.onerror?.();}};
globalThis.fetch=async()=>{throw Error('Local asset fixture only');};
const {KIT}=await import('../js/shipKit.js');KIT.ready=true;
const {compilePreview}=await import('../js/upgradeVisuals.js');
const {pvpSkin}=await import('../js/pvpSkins.js');
const {createShipSwimHull}=await import('../js/dock/shipSwimHull.js');
const {createWalker}=await import('../js/onfoot/walker.js');
const {createCanoe,SAIL,islandSpawnRing}=await import('../js/dock/canoe.js');
const F=await import('../js/island/foot.js'), CO=await import('../js/island/coast.js');
const {insideSafeZoneH}=await import('../js/island/safeZones.js');
const layout={FM:F,harborToFoot:CO.fromHarbor};
// Start the seated canoe using the existing cinematic fixture API. The
// removed helm action no longer launches or seats a captain by teleport.
const deploy=(canoe,ctx)=>{const {s,docking}=ctx;const ok=canoe.tutDeploy(s,docking,{x:s.x,z:s.z,yaw:s.yaw});canoe.state.script=false;return ok;};

for(const low of [true,false])test(`real ${low?'Low':'High'} canoe refuses blocked swim exit, seeks clear side and rechecks moving hull`,()=>{
 for(const config of ['clear','starboard','port','both','moving']){
 const canvas=dom.doc.createElement('canvas'),camera=new T.PerspectiveCamera(),scene=new T.Scene(),pirate={object:new T.Group(),update(){}};
 const world={ground:(x,z)=>F.H(...CO.fromHarbor(x,z)),water:(x,z)=>F.waterAt(...CO.fromHarbor(x,z)),blocked:()=>false};
 const walker=createWalker({camera,canvas,world,pirate,touch:low,low,canExplore:()=>true});
 const ship={x:0,z:0,yaw:0,alive:true,sinking:0,anchor:true,speed:0,sail:0,turn:0,mesh:{userData:{beam:10,len:32}}};
 [ship.x,ship.z]=islandSpawnRing(24,SAIL.r*.7).find(([x,z])=>world.ground(x,z)<-12&&!insideSafeZoneH(x,z));
 const docking={mode:'sea',berths:[]},controls={enabled:true},hull=createShipSwimHull(),peers=new Map;
 const canoe=createCanoe({scene,layout,walker,pirate,world,waveY:(x,z)=>world.water(x,z)||0,low,touch:low,canvas,
   swimHullAt:(x,z)=>{hull.prepare(ship,peers,x,z);return (x,y,z)=>hull.blocked(x,y,z);}});
 let exit=null;
 const ctx={s:ship,docking,walker,controls,walkerExit(){walker.exit();},goSwimAt(x,z,yaw){walker.enter(x,z,yaw);exit=[x,walker.w.y,z];return true;}};
 assert.ok(deploy(canoe,ctx));
 const run=(n)=>{for(let i=0;i<n;i++)canoe.tick(1/60,{s:ship,joy:walker.w.joy,camera,controls,pirateObj:pirate.object});};
 canoe.onKey({code:'KeyW'},true);run(220);canoe.onKey({code:'KeyW'},false);run(110);
 const c=canoe.state, right=[Math.cos(c.cyaw),-Math.sin(c.cyaw)],forward=[Math.sin(c.cyaw),Math.cos(c.cyaw)],water=world.water(c.cx,c.cz);
 const at=(a,b=0)=>[c.cx+right[0]*a+forward[0]*b,water-F.FOOT_SWIM.float,c.cz+right[1]*a+forward[1]*b];
 const visibleExit=()=>{
   const p=canoe.prompts({s:ship,onFoot:false,W:walker.w,docking});
   return [p?.a,p?.b,p?.c].some(a=>a?.tag==='leaveCanoeSwim');
 };
 const early=visibleExit(),hits=[];
 assert.equal(early,true,'clear-water prompt');
 for(const s of (config==='clear'?[]:config==='starboard'?[1]:config==='port'?[-1]:[1,-1])){
   const mesh=compilePreview({hull:s===1?2:6,cannons:8,sails:6,range:6,armor:6,reload:6},{pvp:true,quality:low?'low':'high',skin:pvpSkin(s===1?'classic':'golden'),flagMap:new T.Texture()});
   scene.add(mesh);mesh.rotation.y=c.cyaw;const peer={mesh,alive:true};
   for(let u=1.5;u<12;u+=.025){
     const [x,,z]=at(s*u);mesh.position.set(x,.08,z);mesh.updateMatrixWorld(true);Object.assign(peer,{x,z});
     hull.prepare(peer,null,c.cx,c.cz);
     if(hull.blocked(...at(s*.67))||![.55,-.55,1.55,-1.55].every(b=>hull.blocked(...at(s*1.75,b))))continue;
     peers.set('adjacent'+s,{ship:peer,berth:{x,z}});
     if(config==='moving'){mesh.position.addScaledVector(new T.Vector3(right[0],0,right[1]),s*15);peer.x=mesh.position.x;peer.z=mesh.position.z;mesh.updateMatrixWorld(true);}
     hits.push({side:s,u});break;
   }
 }
 assert.equal(peers.size,config==='clear'?0:['starboard','port'].includes(config)?1:2,'real fitted neighbor geometry exists');
 const shown=visibleExit();
 // Existing HUD action was offered before the neighbor moved into place.
 // Action-side placement repeats the tests and must not strand the rider.
 if(config==='moving'){
   assert.equal(shown,true);
   for(const {ship,berth} of peers.values()){
     ship.mesh.position.set(berth.x,.08,berth.z);Object.assign(ship,berth);ship.mesh.updateMatrixWorld(true);
   }
 }
 const ok=canoe.act('leaveCanoeSwim',ctx);
 hull.prepare(ship,peers,c.cx,c.cz);
 const overlap=!!exit&&hull.blocked(...exit);
 const exitLocal=exit&&((exit[0]-c.cx)*right[0]+(exit[2]-c.cz)*right[1]);
 const denied=config==='both'||config==='moving';
 assert.equal(shown,config!=='both');
 assert.equal(ok,!denied);assert.equal(overlap,false);
 if(config==='starboard')assert.ok(exitLocal<0);
 if(config==='port'||config==='clear')assert.ok(exitLocal>0);
 assert.equal(canoe.mode,denied?'canoe':'afloat');
 if(denied){
   // The same action becomes available again without resetting the canoe.
   peers.clear();
   assert.equal(visibleExit(),true);
   assert.equal(canoe.act('leaveCanoeSwim',ctx),true);
 }
 assert.ok(walker.w.swim,'standard surface swimmer handover');
 assert.equal(canoe.act('boardCanoeWater',ctx),true,'ordinary recovery still works');
 }
});
