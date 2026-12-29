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
const {disposeShip,updateShipRudder}=await import('../js/ships.js');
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

for(const quality of ['low','high'])for(const def of PILLY_FLEET)for(const rudder of [0,1,6])test(quality+' '+def.name+' rudder '+rudder,()=>{
 const opts=options(quality),lv={...def.levels,rudder},ship=compilePreview(lv,opts),u=ship.userData,p=u.rudder;
 try{
  assert(p?.isGroup);let count=0;ship.traverse(o=>{if(o.name==='ship-rudder')count++});assert.equal(count,1);
  assert(p.children.some(c=>c.isMesh));assert.equal(p.rotation.y,0);assert.equal(p.parent,u.body);
  const back=u.layout.zAt(0);assert(Math.abs(p.position.z-(back-.31))<1e-5);
  const dims=[u.len,u.beam,u.depth,u.hitLen,u.fireGuns],s={mesh:ship,alive:true,turn:1,speed:4,yaw:1,x:2,z:3};
  for(let i=0;i<60;i++)updateShipRudder(s,1/60,2000);assert(p.rotation.y<-.48&&p.rotation.y>=-.49);
  s.turn=-1;for(let i=0;i<60;i++)updateShipRudder(s,1/60,2000);assert(p.rotation.y>.48&&p.rotation.y<=.49);
  s.turn=0;for(let i=0;i<60;i++)updateShipRudder(s,1/60,2000);assert(Math.abs(p.rotation.y)<.001);
  assert.deepEqual([u.len,u.beam,u.depth,u.hitLen,u.fireGuns],dims);assert.deepEqual([s.speed,s.yaw,s.x,s.z],[4,1,2,3]);
  s.remote=true;s.net={kind:'bot'};s.netState={yr:.5,at:1800};for(let i=0;i<60;i++)updateShipRudder(s,1/60,2000);assert(p.rotation.y<-.35);assert.equal(s.turn,0);
  for(let i=0;i<60;i++)updateShipRudder(s,1/60,5000);assert(Math.abs(p.rotation.y)<.001);
 }finally{disposeShip(ship);}
});
test('independent pivots and raw fallback steering',()=>{
 const def=PILLY_FLEET[0],opts=fleetOptions({quality:'low',flagMap:new T.Texture()}),a=full(def,opts),b=full(def,opts),f=distantPilly(def,opts);
 try{assert(a.userData.rudder!==b.userData.rudder);assert(f.userData.rudder);updateShipRudder({mesh:a,turn:1},.5);assert(a.userData.rudder.rotation.y<-.45);assert.equal(b.userData.rudder.rotation.y,0);updateShipRudder({mesh:f,turn:-1},.5);assert(f.userData.rudder.rotation.y>.45);}
 finally{[a,b,f].forEach(disposeShip);}
});
for(const quality of ['low','high'])for(const skin of ['diamond','flaming','ghost','leviathan','poseidon','golden','commodore'])test(quality+' '+skin+' fitted pivot follows lifted body',()=>{
 const def=PILLY_FLEET[5],ship=compilePreview({...def.levels,rudder:6},options(quality,skin)),p=ship.userData.rudder;
 try{assert(p);assert.equal(p.parent,ship.userData.body.getObjectByName('pvpLift')||ship.userData.body);assert.equal(ship.userData.skinId,skin);const s={mesh:ship,alive:true,turn:1};updateShipRudder(s,.5);assert(p.rotation.y<-.45);ship.updateMatrixWorld(true);assert(p.matrixWorld.elements.every(Number.isFinite));}
 finally{disposeShip(ship);}
});
