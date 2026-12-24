import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
const gradient={addColorStop(){}};
const ctx=new Proxy({}, {get:(_,k)=>k==='createLinearGradient'||k==='createRadialGradient'?()=>gradient:k==='getImageData'?()=>({data:new Uint8ClampedArray(64)}):k==='measureText'?()=>({width:4}):()=>{}});
globalThis.document={createElement:()=>({getContext:()=>ctx}),documentElement:{classList:{contains:()=>false}}};
globalThis.location={hostname:'127.0.0.1',search:'',href:'http://127.0.0.1'};
globalThis.localStorage={getItem:()=>null};globalThis.addEventListener=()=>{};
globalThis.window=globalThis;const {readFileSync}=await import('node:fs');const glb=readFileSync(new URL('../assets/pirates/items/v7/pet_pilly.glb',import.meta.url));
globalThis.ProgressEvent=class{constructor(_,init){Object.assign(this,init)}};
document.baseURI='https://offline.invalid/';
globalThis.fetch=async req=>{if(String(req.url||req).endsWith('pet_pilly.glb'))return new Response(glb,{headers:{'content-length':String(glb.length)}});throw Error('Local geometry fixture only.');};
globalThis.Image=class{set src(v){this.onerror?.();}};
const {KIT}=await import('../js/shipKit.js');
KIT.ready=true; // Exercise the authored player structure; optional hero art renders procedural defaults.
const {compilePreview,TRAITS}=await import('../js/upgradeVisuals.js');
const {pvpSkin}=await import('../js/pvpSkins.js');
const {makeBoarding}=await import('../js/shipAccess.js');
const {deckSurfaces,mountDeckSurface}=await import('../js/dock/deckWalk.js');
const {disposeShip}=await import('../js/ships.js');
const {gunList}=await import('../js/upgrades.js');

const {crewLodOf,prepareLowerGunners,setLowerGunnersVisible,applyShipCrewRoster,setCrewQuality}=await import('../js/crew.js');
const {cleanRoster}=await import('../js/shipCrewRoster.js');
const options=(quality,skin='classic',pvp=true)=>({quality,ownerGunDeck:true,flagMap:new T.Texture(),skin:pvpSkin(skin),pvp});

const {cargoControl,commandBulkhead,advanceBulkhead}=await import('../js/gunDeck.js');
const {cargoAt,cargoFloor}=await import('../js/shipAccess.js');


import {fleetClass,fleetClassIndex,fleetFit,FLEET_CLASSES} from '../js/fleetClasses.js';
import {modeStats} from '../js/upgrades.js';
const {remoteHullSpec}=await import('../js/upgradeVisuals.js');
import {focusLookoutSpyglass,stepLookoutZoom,lookoutScopeFov} from '../js/lookoutRoute.js';

const {PILLY_FLEET,fleetBotId,fleetBotClass,nextFleetPatrol,fleetOptions,fleetSpec,distantPilly,fleetDetail}=await import('../js/pillyFleet.js');
const {compileRemoteSteps}=await import('../js/upgradeVisuals.js');
function full(def,opts){const work={},steps=compileRemoteSteps(def.levels,opts,work);for(let s=steps.next();!s.done;s=steps.next()){}return work.mesh;}
function stations(mesh){const c=crewLodOf(mesh.userData.body).userData;return [...c.seats,...(c.lowerSeats||[])].map(s=>[s.info[0],!!s.lower,...s.o]);}

const {pillyBroadsidePlan,pillyVolley,pillyHullShare,decodePillyBroadside}=await import('../js/pillyBroadside.js');
const {exactGunRow,gunStation,gunPoseAge}=await import('../js/crewGunPose.js');
const {crewFire,crewGunLaunch,crewU}=await import('../js/crew.js');
const {wind}=await import('../js/ships.js');
const {rippleGap}=await import('../js/broadsideAim.js');
const {movePillyCrewSeat}=await import('../js/crewAiPilly.js');
const expected=[3,4,5,12,16,18,18],sparse=[0,1,2,5,6,7,10,11,12];
const mount=m=>[gunStation(m),!!m.userData.lowerGun];
const BA=await import('../js/broadsideAim.js');
const fireCode=readFileSync(new URL('../js/main.js',import.meta.url),'utf8');
const fireSource=fireCode.slice(fireCode.indexOf('function fire(shooter,'),fireCode.indexOf('function playerFire('));
const sideDir=(s,side)=>new T.Vector3(Math.cos(s.yaw)*(side==='port'?1:-1),0,-Math.sin(s.yaw)*(side==='port'?1:-1));
function actualLocalFire(owner,side){
 const balls=[],sent=[],audible=[],player={x:0,z:0};
 const fire=new Function('dock','game','pillyBroadsidePlan','gunList','crewFire','sideDir','BA','THREE','player','aimRow','rnd','getBall','balls','pillyVolley','pvp','sfx','clamp',fireSource+';return fire')(
  null,{mode:'pvp'},pillyBroadsidePlan,gunList,crewFire,sideDir,BA,T,player,()=>assert.fail('AI must not use player aim'),()=>0,()=>new T.Object3D(),balls,pillyVolley,
  {onFire:(...args)=>sent.push(args)},{enemyBroadside:n=>audible.push(n)},(n,a,b)=>Math.max(a,Math.min(b,n)));
 fire(owner,side);
 return {balls,sent,audible};
}
for(const quality of ['low','high'])for(const index of [0,1,2,3,4,5,6])test(quality+' class '+index+' every exact proxy station and floor equals compiled socket',()=>{
 const boss=index===6,def=PILLY_FLEET[Math.min(index,5)];setCrewQuality(quality,false);
 const opts=fleetOptions({quality,boss,flagMap:new T.Texture()}),near=full(def,opts),far=distantPilly(def,opts);
 try{
  for(const side of ['port','star']){
   for(const cannons of boss?[5,6,7]:[2]){
    const a={pilly:def,big:boss,cannons,mesh:near},b={...a,mesh:far};
    const A=pillyBroadsidePlan(a,side),B=pillyBroadsidePlan(b,side);
    assert.equal(A.row.length,expected[index]);assert.equal(B.row.length,expected[index]);
    assert.ok(exactGunRow(A.row));assert.ok(exactGunRow(B.row));
    assert.deepEqual(B.row.map(mount),A.row.map(mount));
    if(index>=5)assert.deepEqual(B.row.filter(m=>!m.userData.lowerGun).map(gunStation),sparse);
    assert.deepEqual(B.row.filter(m=>m.userData.lowerGun).map(gunStation),A.row.filter(m=>m.userData.lowerGun).map(gunStation));
    near.updateMatrixWorld(true);far.updateMatrixWorld(true);
    for(let i=0;i<A.row.length;i++)assert.ok(A.row[i].getWorldPosition(new T.Vector3()).distanceTo(B.row[i].getWorldPosition(new T.Vector3()))<.005);
    assert.deepEqual([...B.shore],[...A.shore]);
    // Actual local fire routine queues every physical muzzle but serializes
    // only the existing old combat-budget rows, same fleetAll marker.
    const shooter={...b,net:{kind:'bot'},remote:false,x:0,z:0,yaw:0,speed:0,range:90};
    const fired=actualLocalFire(shooter,side);
    assert.equal(fired.balls.length,expected[index]);assert.deepEqual(fired.balls.map(q=>q.muzzle),B.row);
    assert.ok(fired.balls.every((q,i)=>q.crewExact&&q.side===side&&q.delay===i*rippleGap(expected[index])));
    assert.equal(new Set(fired.balls.map(q=>q.fleetVolley)).size,1);
    assert.equal(fired.sent.length,1);assert.equal(fired.sent[0][1].length,cannons);assert.equal(fired.sent[0][2],true);
    assert.deepEqual(fired.audible,[expected[index]]);
    const legacy=actualLocalFire({...shooter,pilly:null},side);
    assert.equal(legacy.balls.length,cannons);assert.equal(legacy.sent[0][1].length,cannons);assert.equal(legacy.sent[0][2],false);
    const packet={fleetAll:1,b:A.legacy.map((g,i)=>[...g.getWorldPosition(new T.Vector3()).toArray(),1,2,3,Math.round(i*rippleGap(cannons)*100)/100,+(side==='star'),i])};
    assert.equal(packet.b.length,cannons);
    assert.deepEqual(decodePillyBroadside(b,packet).plan.row.map(mount),A.row.map(mount));
    const v=pillyVolley(B),sum=B.row.reduce((acc,g,i)=>acc+pillyHullShare(v,i,.463,1,()=>.5),0);
    assert.equal(sum,cannons*Math.max(1,Math.round(8*1.12*(1-.463))));
    B.row.forEach((g,i)=>assert.equal(pillyHullShare(v,i,.463,1,()=>.5),0));
   }
  }
  // Exact visual mode is optional and must fail back to legacy if an old
  // proxy lacks station IDs, without altering its real socket row.
  const b={pilly:def,big:boss,cannons:boss?7:2,mesh:far},plan=pillyBroadsidePlan(b,'port');
  const m=plan.row[0],station=m.userData.station;delete m.userData.station;
  assert.equal(crewFire(far,'port',plan.row),false);assert.equal(pillyBroadsidePlan(b,'port').row.length,expected[index]);
  m.userData.station=Infinity;assert.equal(crewFire(far,'port',plan.row),false);
  m.userData.station=station;
  assert.equal(pillyBroadsidePlan({...b,pilly:null},'port'),null);
 }finally{disposeShip(near);disposeShip(far);}
});
const main=readFileSync(new URL('../js/main.js',import.meta.url),'utf8');
const launchSource=main.slice(main.indexOf('function clearOfOwnHull('),main.indexOf('function updateBalls('));
const dirSource=main.slice(main.indexOf('function sideDir('),main.indexOf('\n',main.indexOf('function sideDir(')));
for(const quality of ['low','high'])test('actual fleetDetail promotion and demotion during queued ripple: remap each real sparse station and exact crew clock '+quality,()=>{
 setCrewQuality(quality,false);
 const def=PILLY_FLEET[5],opts=fleetOptions({quality,boss:true,flagMap:new T.Texture()}),scene=new T.Scene(),detail=fleetDetail();
 const far=distantPilly(def,opts);scene.add(far);far.position.set(12,0,14);far.rotation.y=.42;
 const e={pilly:def,big:true,harborBoss:true,fleetOpts:opts,aiK:1,x:12,z:14,yaw:.42,alive:true,mesh:far,gold:46,hp:700,maxHp:720,cannons:7};
 const starts=[],taps=[];
 const launch=new Function('THREE','scene','_mp','pillyBroadsidePlan','gunList','crewGunLaunch','window','fx',dirSource+'\n'+launchSource+';return launchBall')(T,scene,new T.Vector3(),pillyBroadsidePlan,gunList,crewGunLaunch,{PFP_BALL_TAP:b=>taps.push(b)},{muzzle:p=>starts.push(p.clone())});
 const old=wind.uTime.value,side=quality==='low'?'port':'star',sx=side==='port'?1:-1;
 const queue=()=>{
  const plan=pillyBroadsidePlan(e,side),exact=crewFire(e.mesh,side,plan.row),volley=pillyVolley(plan);
  assert.equal(exact,true);
  return plan.row.map((m,i)=>({owner:e,mesh:new T.Object3D(),v:new T.Vector3(Math.cos(e.yaw)*sx*42,3,-Math.sin(e.yaw)*sx*42),muzzle:m,gi:i,side,crewExact:exact,fleetVolley:volley,fleetShoreLethal:plan.shore.has(i)}));
 };
 const fire=(b,i,t)=>{
  wind.uTime.value=t;e.mesh.updateMatrixWorld(true);
  const m=pillyBroadsidePlan(e,side).row[i],goal=m.getWorldPosition(new T.Vector3()),vel=b.v.clone();
  launch(b);
  assert.ok(b.spawnAt.distanceTo(goal)<1e-7);assert.ok(starts.at(-1).distanceTo(goal)<1e-7);
  assert.ok(b.v.distanceTo(vel)<1e-9);assert.equal(b.mesh.visible,true);assert.equal(taps.at(-1),b);return m;
 };
 try{
  wind.uTime.value=10;const pending=queue();assert.equal(pending.length,18);
  fire(pending[0],0,10);assert.equal(crewU(e.mesh),null);
  // Actual detail lifecycle, not a manually moved stand-in mesh.
  for(let i=0;i<2000&&e.mesh.userData.harborModel;i++)detail.tick([e],{x:e.x,z:e.z},quality==='low');
  assert.notEqual(e.mesh,far);assert.equal(e.mesh.userData.harborModel,undefined);
  const near=e.mesh,body=near.userData.body,lod=crewLodOf(body),upper=crewU(near);
  assert.ok(upper);
  // Isolated existing lower roster prep for inspecting real mounted Pilly
  // pose clocks only; this candidate does not enable lower crew in gameplay.
  for(let i=0;i<=lod.userData.lowerSeats.length+1;i++)if(prepareLowerGunners(body))break;
  const lower=lod.userData.lowerPrep.lower.children[0].material.uniforms;
  const seats=[...lod.userData.seats,...lod.userData.lowerSeats].filter(q=>q.info[0]===0&&q.info[1]===sx);
  const seen=new Map();
  for(let i=1;i<pending.length;i++){
   const t=10+i*rippleGap(pending.length),m=fire(pending[i],i,t),key=mount(m).join(':');
   seen.set(key,t);
   assert.equal(gunPoseAge(m.userData.lowerGun?lower:upper,t,sx,gunStation(m)),0);
   for(const seat of seats){
    const k=[seat.info[3],!!seat.lower].join(':'),want=seen.has(k)?t+.012-seen.get(k):0;
    assert.ok(Math.abs(movePillyCrewSeat({seat,motion:{}},seat.lower?lower:upper,t+.012).at-want)<1e-4);
   }
  }
  assert.equal(seen.size,17);assert.equal(e.gold,46);assert.equal(e.hp,700);
  // Reverse: start on current native hull, then actual demotion mid-ripple.
  wind.uTime.value=20;const reverse=queue();fire(reverse[0],0,20);
  detail.tick([e],{x:10000,z:10000},quality==='low');assert.ok(e.mesh.userData.harborModel);assert.notEqual(e.mesh,near);
  const remapped=pillyBroadsidePlan(e,side).row;
  assert.ok(exactGunRow(remapped));
  const origins=[];
  for(let i=1;i<reverse.length;i++){const m=fire(reverse[i],i,20+i*rippleGap(reverse.length));assert.deepEqual(mount(m),mount(remapped[i]));origins.push(reverse[i].spawnAt.toArray().join(','));}
  assert.equal(new Set(origins).size,17);assert.equal(e.gold,46);assert.equal(e.hp,700);assert.equal(e.cannons,7);
 }finally{wind.uTime.value=old;detail.clear();disposeShip(e.mesh);}
});
