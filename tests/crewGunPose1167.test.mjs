import './helpers/threeRegister.mjs';
import test from 'node:test';import assert from 'node:assert/strict';
import * as T from 'three';
import {readFileSync} from 'node:fs';
import {exactGunRow,beginGunPose,stampGunPose,linkLowerGunClocks,gunPoseAge,expireGunPose} from '../js/crewGunPose.js';
import {moveCrewSeat} from '../js/crewNativeV7.js';
import {movePillyCrewSeat} from '../js/crewAiPilly.js';
const near=(v,w)=>assert.ok(Math.abs(v-w)<1e-5, [v,w]);
const clocks=()=>({uFireP:{value:12},uFireS:{value:13},uGap:{value:.07},uCapOff:{value:0},uDk:{value:new T.Vector4()},uDk2:{value:new T.Vector4()}});
const muzzle=(i,lower=false)=>{const m=new T.Object3D();m.userData={station:i,lowerGun:lower};return m;};
const actor=(i,sx=1,role=0)=>({seat:{o:[1,2,3],info:[role,sx,.34,i]},motion:{}});
test('actual upper/lower sparse timestamps are separate, idle until actual launch, opposite side isolated, repeat resets only known gun',()=>{
 const up=clocks(),low=clocks();linkLowerGunClocks(low,up);
 const a=muzzle(2),b=muzzle(2,true),c=muzzle(9);
 assert.ok(exactGunRow([a,b,c]));assert.equal(exactGunRow([muzzle(undefined)]),false);
 assert.equal(exactGunRow([muzzle(16)]),false);a.userData.boardingOpening=true;assert.equal(exactGunRow([a]),false);a.userData.boardingOpening=false;
 beginGunPose(up,'port',true);
 for(const u of [up,low])assert.ok(gunPoseAge(u,12.1,1,2)>90);
 assert.equal(stampGunPose(up,'port',a,12.2),true);
 near(gunPoseAge(up,12.4,1,2),.2);assert.ok(gunPoseAge(low,12.4,1,2)>90);
 stampGunPose(up,'port',b,12.3);stampGunPose(up,'port',c,12.4);near(gunPoseAge(low,12.6,1,2),.3);near(gunPoseAge(up,12.6,1,9),.2);
 assert.ok(gunPoseAge(up,12.6,1,5)>90);
 // Unrelated legacy starboard timing remains exact old formula.
 near(gunPoseAge(up,13.5,-1,2),.36);
 beginGunPose(up,'star',true);assert.ok(gunPoseAge(up,13.5,-1,2)>90);stampGunPose(up,'star',a,13.5);near(gunPoseAge(up,13.7,-1,2),.2);
 stampGunPose(up,'port',a,13.6);near(gunPoseAge(up,13.8,1,2),.2);near(gunPoseAge(low,13.8,1,2),1.5);
 beginGunPose(up,'port',false);near(gunPoseAge(up,12.6,1,2),.46);
 beginGunPose(up,'port',true);assert.ok(gunPoseAge(up,13.9,1,2)>90&&gunPoseAge(low,13.9,1,2)>90);
});
test('real human and Pilly pose functions use identical actual timestamp at both decks and keep absent station resting',()=>{
 const u=clocks(),l=clocks();linkLowerGunClocks(l,u);beginGunPose(u,'port',true);
 stampGunPose(u,'port',muzzle(10),12.2);stampGunPose(u,'port',muzzle(10,true),12.45);
 for(const fn of [moveCrewSeat,movePillyCrewSeat]){
  near(fn(actor(10),u,12.6).at,.4);near(fn(actor(10),l,12.6).at,.15);near(fn(actor(3),u,12.6).at,0);
  assert.equal(fn(actor(10),u,16).at,0);
 }
});
test('parked deckhands do not moonwalk, spin or appear in missing lanes on native/Pilly poses',()=>{
 for(const fn of [moveCrewSeat,movePillyCrewSeat]){
  const u=clocks(),a=actor(0,0,1);
  let yaw=fn(a,u,0).yaw;
  for(let t=0;t<5;t+=.1){const p=fn(a,u,t);assert.equal(p.z,3);assert.equal(p.yaw,yaw);assert.equal(p.clip,'idle');}
  a.seat.info[3]=-1;assert.equal(fn(a,u,3).hidden,true);
  a.seat.info[3]=3;assert.equal(fn(a,u,3).clip,'walk');
 }
});
test('actual launchBall calls cosmetic stamp only on live mounted exact socket, remaps old hull without changing launch vectors',()=>{
 const src=readFileSync(new URL('../js/main.js',import.meta.url),'utf8');
 const frag=src.slice(src.indexOf('function launchBall('),src.indexOf('function updateBalls('));
 const scene=new T.Scene(),ship=new T.Group(),oldShip=new T.Group();scene.add(ship);const up=clocks(),stamps=[];
 const m=muzzle(2,true),next=muzzle(9);m.position.set(4,2,1);next.position.set(5,3,2);oldShip.add(m);ship.add(next);ship.userData.muzzles={port:[next]};
 let now=20;const launch=new Function('scene','gunList','pillyBroadsidePlan','_mp','clearOfOwnHull','window','fx','sideDir','crewGunLaunch',frag+';return launchBall;')(
  scene,()=>[next],()=>null,new T.Vector3(),()=>{}, {},{muzzle(){}},()=>new T.Vector3(1,0,0),(s,side,gun)=>{stamps.push(gun);stampGunPose(up,side,gun,now);});
 const ball=(socket,exact=true)=>({muzzle:socket,owner:{mesh:ship},side:'port',gi:0,mesh:new T.Object3D(),v:new T.Vector3(4,5,6),crewExact:exact});
 const b=ball(m);launch(b);assert.deepEqual(b.v.toArray(),[4,5,6]);assert.deepEqual(b.mesh.position.toArray(),[5,3,2]);assert.deepEqual(stamps,[next]);near(gunPoseAge(up,20.1,1,9),.1);
 now=21;launch(ball(next,false));assert.equal(stamps.length,1);
 ship.userData.muzzles={};ship.remove(next);launch(ball(next));assert.equal(stamps.length,1);
});
test('fallback shader keeps exact baseline source and collision uses legacy recoil timing',()=>{
 const src=readFileSync(new URL('../js/crew.js',import.meta.url),'utf8');
 assert.doesNotMatch(src,/uniform (?:float|vec4) uGun/);
 assert.match(src,/linkLowerGunClocks\(mat.uniforms,upperMat.uniforms\)/);
 assert.match(src,/moveCrewSeat\(actor,u,u.uT.value,true,native\)/);
 assert.match(src,/max\(uFireP, uFireS\)/);
 const u=clocks();beginGunPose(u,'port',true);stampGunPose(u,'port',muzzle(9),12.1);
 near(moveCrewSeat(actor(9),u,12.5).at,.4);near(moveCrewSeat(actor(2),u,12.5,true,false).at,.36);
});
test('expiry waits through real and legacy fallback clocks, then removes CPU state without pose delta',()=>{
 const u=clocks(),l=clocks();linkLowerGunClocks(l,u);const keys=Object.keys(u).join();
 u.uFireP.value=20;u.uFireS.value=22;
 beginGunPose(u,'port',true,20);stampGunPose(u,'port',muzzle(9,true),20.5);
 expireGunPose(u,22.7);near(gunPoseAge(l,22.7,1,9),2.2);
 beginGunPose(u,'star',true,22.7);stampGunPose(u,'star',muzzle(9),22.8);
 const t=24,samples=()=>[moveCrewSeat,movePillyCrewSeat].flatMap(fn=>[u,l].flatMap(q=>[0,2,9,15].map(i=>fn(actor(i),q,t).at)));
 const before=samples();assert.ok(before.every(a=>a===0));expireGunPose(u,t);assert.deepEqual(samples(),before);
 near(gunPoseAge(u,24,1,9),24-20-9*.07);near(gunPoseAge(u,24,-1,9),1.2);
 expireGunPose(u,26);near(gunPoseAge(u,26,-1,9),26-22-9*.07);
 assert.equal(Object.keys(u).join(),keys);assert.ok(!Object.keys(u).some(k=>k.startsWith('uGun')));
});
test('rewind and legacy switch discard stale exact CPU state, not renderer uniforms',()=>{
 const u=clocks(),keys=Object.keys(u).join();beginGunPose(u,'port',true,20);stampGunPose(u,'port',muzzle(2),20.1);
 expireGunPose(u,1);near(gunPoseAge(u,20.2,1,2),20.2-12-2*.07);
 beginGunPose(u,'port',true,2);stampGunPose(u,'port',muzzle(2),2.1);beginGunPose(u,'port',false,2.2);
 near(gunPoseAge(u,2.2,1,2),2.2-12-2*.07);assert.equal(Object.keys(u).join(),keys);
});
test('audited patrol vertex and unchanged gun fragment sources; no GPU clock uniforms',async()=>{
 const {createHash}=await import('node:crypto');
 const {DECK_PATROL_GLSL}=await import('../js/crewPatrolMotion.js');
 const src=readFileSync(new URL('../js/crew.js',import.meta.url),'utf8');
 const sh=name=>{const a=src.indexOf('const '+name+' = '+String.fromCharCode(96)),b=src.indexOf(String.fromCharCode(96)+';\n',a);assert.ok(a>=0&&b>a);return src.slice(a+('const '+name+' = '+String.fromCharCode(96)).length,b);};
 const sha=s=>createHash('sha256').update(s).digest('hex');
 // v1195 intentionally changes only the patrol branch; pin its expanded
 // shader after the real Low/High V9 link and transform-feedback audit.
 const vert=sh('VERT');assert.ok(vert.includes('${DECK_PATROL_GLSL}'));
 assert.equal(sha(vert.replace('${DECK_PATROL_GLSL}',DECK_PATROL_GLSL)),'dcb919b263bcf557740996d8eb9dc2563e5a651c34960afcfe447915b03c627e');
 assert.equal(sha(sh('FRAG')),'59462a3cb46e397e7e9346113c0224282e6ddf3997635c521d7872a8a52184d6');
 assert.doesNotMatch(src,/gunPoseUniforms|uGunAt|uGunExact/);
});
