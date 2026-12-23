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
test('new class-tagged identities rotate all six and preserve old host ids',()=>{
 const ships=[];
 for(let i=0;i<12;i++){
   const def=nextFleetPatrol(ships,i%6),id=fleetBotId(i+1,'abcd',def);
   assert.equal(fleetBotClass(id),def);ships.push({pilly:def,alive:true});
 }
 assert.deepEqual(ships.map(e=>e.pilly.id),[0,1,2,3,4,5,0,1,2,3,4,5]);
 ships[2].alive=false;assert.equal(nextFleetPatrol(ships).id,2);
 assert.equal(fleetBotClass('b123abcd'),null);assert.equal(fleetBotClass('b1f9abcd'),null);assert.equal(fleetBotClass('b1f0abc'),null);
 assert.deepEqual(PILLY_FLEET.map(f=>f.proposedBaseBooty),[25,35,45,55,65,75]);assert.deepEqual(PILLY_FLEET.map(f=>f.proposedHealthMultiplier),[.70,.82,.94,1.06,1.18,1.30]);assert.deepEqual(PILLY_FLEET.map(f=>f.proposedVolley),[4,5,6,7,9,12]);
});
for(const quality of ['low','high'])for(const def of PILLY_FLEET)test(quality+' '+def.name+' exact pirate class, all physical stations, two-gun live parity',async()=>{
 setCrewQuality(quality,false);
 const opts=fleetOptions({quality,flagMap:new T.Texture()}),ship=full(def,opts),u=ship.userData,owner=compilePreview(def.levels,{quality,flagMap:new T.Texture(),skin:pvpSkin('classic'),pvp:true,ownerGunDeck:true}),far=distantPilly(def,opts);
 try{
  for(const key of ['len','hitLen','beam','depth','fireGuns','fleetClass']){
   assert.equal(u[key],owner.userData[key],key);assert.equal(u[key],far.userData[key],key+' far');
  }
  assert.deepEqual(stations(ship),stations(owner));assert.equal(u.buildOpts.flagMap,opts.flagMap);
  assert.equal(far.userData.npcMasts,FLEET_CLASSES[def.id].masts.length+(fleetSpec(def).sailTrim.fourthMast?1:0));
  assert.equal(u.buildOpts.scheme,'slime');assert.equal(u.skinId,'pilly-slime');
  const c=crewLodOf(u.body).userData;assert.equal(c.nativeV7.kind,'ai-pilly');
  assert.ok(c.seats.some(s=>s.cap));assert.ok(c.seats.some(s=>s.info[0]===2));
  const lookout=[];u.body.traverse(o=>{const n=o.userData?.nativeV7;if(n&&n!==c.nativeV7)lookout.push(n)});
  assert(lookout.every(n=>n.kind==='ai-pilly'));
  if(c.lowerSeats){for(let i=0;i<=c.lowerSeats.length;i++)prepareLowerGunners(u.body);assert.equal(c.lowerPrep.lower.userData.nativeV7.kind,'ai-pilly');}
  for(const side of ['port','star'])for(const m of [ship,far])assert.equal(gunList({mesh:m,cannons:2},side).length,2);
  for(const side of ['port','star'])assert.equal(gunList({mesh:ship,cannons:def.proposedVolley},side).length,def.proposedVolley);
  const S=deckSurfaces(u),p=u.captainRoute.plan;assert.equal(!!p.hold,def.id>=3);
  assert(p.storage||p.hold);assert(S.layers(0,p.z+.4).some(x=>x.stage==='room'));
  assert.ok(u.walkInfo.boardingBay);
  console.log(quality,def.name,JSON.stringify({length:u.len,beam:u.beam,upper:c.seats.length,lower:c.lowerSeats?.length||0,stations:stations(ship).length,physicalUpper:u.gunSlots.filter(g=>g.sx>0).length,physicalLower:u.lowerMuzzles?.port?.length||0,proposed:def.proposedVolley}));
 }finally{disposeShip(ship);disposeShip(owner);disposeShip(far);}
});
test('nearest detail replacement preserves room scale, pose and economy, disposes after culling',()=>{
 const scene=new T.Scene(),detail=fleetDetail(),def=PILLY_FLEET[0],opts=fleetOptions({quality:'low',flagMap:new T.Texture()}),mesh=distantPilly(def,opts),k=1.4;
 mesh.scale.multiplyScalar(k);for(const key of ['len','baseLen','hitLen','beam','depth'])mesh.userData[key]*=k;
 scene.add(mesh);mesh.position.set(12,3,14);mesh.rotation.y=.49;mesh.userData.body.rotation.x=.13;
 const e={pilly:def,fleetOpts:opts,aiK:k,x:12,z:14,alive:true,mesh,gold:46,hp:700,maxHp:720,cannons:2};
 const dims=['len','baseLen','hitLen','beam','depth'].map(key=>mesh.userData[key]),pos=mesh.position.toArray();
 try{
  for(let i=0;i<1500&&e.mesh.userData.harborModel;i++)detail.tick([e],{x:12,z:14},true);
  assert(!e.mesh.userData.harborModel);assert.deepEqual(dims,['len','baseLen','hitLen','beam','depth'].map(key=>e.mesh.userData[key]));
  assert.deepEqual(e.mesh.position.toArray(),pos);assert.equal(e.gold,46);assert.equal(e.hp,700);assert.equal(e.cannons,2);
  detail.tick([e],{x:10000,z:10000},true);assert(e.mesh.userData.harborModel);assert.deepEqual(dims,['len','baseLen','hitLen','beam','depth'].map(key=>e.mesh.userData[key]));
 }finally{detail.clear();disposeShip(e.mesh);}
});
for(const quality of ['low','high'])test('Commodore is exactly player Man-o-War using owned Commodore skin, not reward or boss attack changes '+quality,()=>{
 const def=PILLY_FLEET[5],opts=fleetOptions({quality,flagMap:new T.Texture(),boss:true}),ship=full(def,opts),owner=compilePreview(def.levels,{quality,flagMap:new T.Texture(),skin:pvpSkin('commodore'),pvp:true,ownerGunDeck:true}),far=distantPilly(def,opts);
 try{
  assert.equal(ship.userData.skinId,'commodore');assert.equal(ship.userData.buildOpts.scheme,'commodore');assert.equal(ship.userData.buildOpts.boss,true);
  assert.equal(ship.userData.fleetClass,5);assert.equal(far.userData.fleetClass,5);
  for(const key of ['len','baseLen','hitLen','beam','depth','fireGuns']){assert.equal(ship.userData[key],owner.userData[key],key+' owner');assert.equal(ship.userData[key],far.userData[key],key+' far');}
  assert.deepEqual(stations(ship),stations(owner));
  assert.equal(crewLodOf(ship.userData.body).userData.nativeV7.kind,'ai-pilly');assert.notEqual(crewLodOf(owner.userData.body).userData.nativeV7?.kind,'ai-pilly');
  for(const n of [5,6,7])for(const side of ['port','star'])for(const m of [ship,far])assert.equal(gunList({mesh:m,cannons:n},side).length,n);
 }finally{disposeShip(ship);disposeShip(owner);disposeShip(far);}
});

const {pillyBroadsidePlan,pillyVolley,pillyHullShare,decodePillyBroadside}=await import('../js/pillyBroadside.js');
const {rippleGap}=await import('../js/broadsideAim.js');
const expected=[3,4,5,12,16,18];
for(const quality of ['low','high'])for(const def of PILLY_FLEET)for(const boss of def.id===5?[false,true]:[false])test('all barrels '+quality+' '+def.name+' boss='+boss,()=>{
 const opts=fleetOptions({quality,flagMap:new T.Texture(),boss}),near=full(def,opts),far=distantPilly(def,opts);
 try{
  for(const cannons of boss?[5,6,7]:[2])for(const side of ['port','star']){
   const a={pilly:def,mesh:near,big:boss,cannons},b={...a,mesh:far};
   const A=pillyBroadsidePlan(a,side),B=pillyBroadsidePlan(b,side);
   assert.equal(A.row.length,expected[def.id]);assert.equal(B.row.length,expected[def.id]);
   assert.equal(A.shore.size,cannons);assert.equal(B.shore.size,cannons);
   assert.equal(new Set(A.row).size,A.row.length);
   near.updateMatrixWorld(true);far.updateMatrixWorld(true);
   A.row.forEach((g,i)=>assert(g.getWorldPosition(new T.Vector3()).distanceTo(B.row[i].getWorldPosition(new T.Vector3()))<.005));
   const packet={fleetAll:1,b:A.legacy.map((g,i)=>[...g.getWorldPosition(new T.Vector3()).toArray(),1,2,3,Math.round(i*rippleGap(cannons)*100)/100,+ (side==='star'),i])};
   assert.equal(decodePillyBroadside(b,packet).plan.row.length,expected[def.id]);
   assert.equal(decodePillyBroadside(b,{...packet,b:[...packet.b,packet.b[0]]}),null);
   assert.equal(decodePillyBroadside({...b,pilly:null},packet),null);
   assert.equal(decodePillyBroadside(b,{...packet,fleetAll:2}),null);
   for(const armor of [0,.2,.463,.95,1])for(const r of [0,.5,.999]){
    const v=pillyVolley(A),sum=A.row.reduce((acc,g,i)=>acc+pillyHullShare(v,i,armor,1,()=>r),0);
    assert.equal(sum,cannons*Math.max(1,Math.round((6+r*4)*1.12*(1-armor))));
    A.row.forEach((g,i)=>assert.equal(pillyHullShare(v,i,armor,1,()=>r),0));
   }
  }
 }finally{disposeShip(near);disposeShip(far);}
});
