import './helpers/threeRegister.mjs';
import * as THREE from 'three';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunList} from '../js/upgrades.js';
import {pillyBroadsidePlan,pillyVolley,pillyHullShare,decodePillyBroadside} from '../js/pillyBroadside.js';
import {rippleGap} from '../js/broadsideAim.js';
import {PILLY_FLEET_SOCKETS} from '../js/pillyFleetSockets.js';
const pvp=readFileSync(new URL('../js/pvp.js',import.meta.url),'utf8');
const section=(a,b)=>pvp.slice(pvp.indexOf(a),pvp.indexOf(b,pvp.indexOf(a)+a.length));
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
function ship(){
 const mesh=new THREE.Group(),u=mesh.userData,s=PILLY_FLEET_SOCKETS[6];
 u.fleetClass=5;u.walkInfo={lookoutClearance:true};u.muzzles={};u.lowerMuzzles={};
 for(const side of ['port','star'])for(const [rows,dst] of [[s.gun,u.muzzles],[s.lower,u.lowerMuzzles]]){
  dst[side]=rows.map(([x,y,z])=>{const o=new THREE.Object3D();o.position.set(side==='port'?x:-x,y,z);mesh.add(o);return o;});
 }
 mesh.updateMatrixWorld(true);
 return {pilly:{id:5},big:true,cannons:7,remote:true,alive:true,net:{id:'bot',kind:'bot'},x:20,z:20,yaw:0,mesh,dmgMul:1};
}
function receiveFixture(){
 const owner=ship(),pl={x:0,z:0},balls=[],plan=pillyBroadsidePlan(owner,'port');
 const packet={o:'bot',fleetAll:1,b:plan.legacy.map((g,i)=>[...g.position.toArray(),1,2,3,Math.round(i*rippleGap(plan.legacy.length)*100)/100,0,i])};
 let ready=true, tick=0;
 const src=section('  const fleetShotSeen=','  // [cannon-snake t2437u]');
 const onShot=new Function('shotOwner','K','balls','THREE','clamp','gunList','P','crewFire','fx','sfx','hostId','fleetHostReady','performance','decodePillyBroadside','pillyVolley','rippleGap',src+';return onShot')(
  id=>id==='bot'?owner:null,{getBall:()=>new THREE.Object3D()},balls,THREE,clamp,gunList,()=>pl,()=>{}, {muzzle(){}},{enemyBroadside(){}},'host',()=>ready,{now:()=>tick},decodePillyBroadside,pillyVolley,rippleGap);
 return {owner,balls,packet,onShot,ready:v=>ready=v,tick:v=>tick=v};
}
test('actual receiving handler: known host expansion, legacy fallback, replay and wrong host rejected',()=>{
 const f=receiveFixture();
 f.onShot(f.packet,'rival');assert.equal(f.balls.length,0);
 f.ready(false);f.onShot(f.packet,'host');assert.equal(f.balls.length,0);f.ready(true);
 f.onShot({...f.packet,b:f.packet.b.slice(0,6)},'host');assert.equal(f.balls.length,0);
 f.onShot(f.packet,'host');assert.equal(f.balls.length,18);
 assert.equal(new Set(f.balls.map(b=>b.muzzle)).size,18);
 assert.equal(f.balls.filter(b=>b.fleetShoreLethal).length,7);
 assert.equal(new Set(f.balls.map(b=>b.fleetVolley)).size,1);
 f.onShot(f.packet,'host');assert.equal(f.balls.length,18);
 f.tick(1001);f.onShot(f.packet,'host');assert.equal(f.balls.length,36);
 const {fleetAll,...old}=f.packet;f.onShot(old,'host');assert.equal(f.balls.length,43);
 assert(f.balls.slice(36).every(b=>!b.fleetVolley&&!b.visual));
});
test('actual sender retains old rows, old player packet and old host guard',()=>{
 const sent=[],pl={},owner=ship();owner.remote=false;
 const plan=pillyBroadsidePlan(owner,'port'),shot=plan.legacy.map((m,i)=>({p:m.position,v:{x:1,y:2,z:3},delay:i*rippleGap(plan.legacy.length),side:'port',i}));
 const fn=new Function('room','P','r2','myId','where','isHost',section('  function onFire(','  function onLocalFire')+';return onFire')(
  {send:(...args)=>sent.push(args)},()=>pl,n=>Math.round(n*100)/100,'self','harbor',true);
 fn(owner,shot,false);fn(owner,shot,true);assert.deepEqual(sent[0][1].b,sent[1][1].b);
 assert.equal(sent[0][1].fleetAll,undefined);assert.equal(sent[1][1].fleetAll,1);
 assert.equal(sent[1][1].b.length,7);
 fn(pl,shot,true);assert.equal(sent[2][1].fleetAll,undefined);
 owner.remote=true;fn(owner,shot,true);assert.equal(sent.length,3);
});
test('actual local hit path shares same old max damage and duplicate index cannot spend twice',()=>{
 const f=receiveFixture();f.onShot(f.packet,'host');
 const pl={alive:true,armor:.463},me={dead:false,protect:0},damage=[];
 const fn=new Function('P','where','spec','K','enemies','me','ballShore','inside','harborPvpCanHit','isSq','sqCanHit','shipIdOf','fx','pillyHullShare','localDamage','BALL_DMG','PVP_DMG_MUL','applyHit',section('  function ballStep(','  // [v171] BANKSY')+';return ballStep')(
  ()=>pl,'harbor',{}, {dock:{}},[],me,()=>false,()=>true,()=>true,()=>false,()=>true,()=>null,{hit(){},splash(){}},(v,i,a,d)=>pillyHullShare(v,i,a,d,()=>.5),(amt,by,p,owner,armored)=>{assert.equal(armored,true);damage.push(amt);},[6,10],1,()=>assert.fail('should use split budget'));
 const pos=new THREE.Vector3();
 for(const b of f.balls)assert.equal(fn(b,pos),true);
 assert.equal(damage.reduce((a,b)=>a+b,0),7*Math.max(1,Math.round(8*1.12*(1-.463))));
 const prior=damage.length;fn(f.balls[0],pos);assert.equal(damage.length,prior);
});
