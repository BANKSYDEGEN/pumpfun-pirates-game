import '../helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
const gradient={addColorStop(){}};
const ctx=new Proxy({}, {get:(_,k)=>k==='createLinearGradient'||k==='createRadialGradient'?()=>gradient:k==='getImageData'?()=>({data:new Uint8ClampedArray(64)}):k==='measureText'?()=>({width:4}):()=>{}});
globalThis.document={createElement:()=>({getContext:()=>ctx}),documentElement:{classList:{contains:()=>false}}};
globalThis.location={hostname:'127.0.0.1',search:'',href:'http://127.0.0.1'};
globalThis.localStorage={getItem:()=>null};globalThis.addEventListener=()=>{};
globalThis.window=globalThis;globalThis.fetch=async()=>{throw Error('Local geometry fixture only.');};
globalThis.Image=class{set src(v){this.onerror?.();}};
const {KIT}=await import('../../js/shipKit.js');
KIT.ready=true; // Exercise the authored player structure; optional hero art renders procedural defaults.
const {compilePreview,TRAITS}=await import('../../js/upgradeVisuals.js');
const {pvpSkin}=await import('../../js/pvpSkins.js');
const {makeBoarding}=await import('../../js/shipAccess.js');
const {deckSurfaces,mountDeckSurface}=await import('../../js/dock/deckWalk.js');
const {disposeShip}=await import('../../js/ships.js');
const {gunList}=await import('../../js/upgrades.js');

const {crewLodOf,prepareLowerGunners,setLowerGunnersVisible,applyShipCrewRoster,setCrewQuality}=await import('../../js/crew.js');
const {cleanRoster}=await import('../../js/shipCrewRoster.js');
const options=(quality,skin='classic',pvp=true)=>({quality,ownerGunDeck:true,flagMap:new T.Texture(),skin:pvpSkin(skin),pvp});

const {cargoControl,commandBulkhead,advanceBulkhead}=await import('../../js/gunDeck.js');
const {cargoAt,cargoFloor}=await import('../../js/shipAccess.js');


import {fleetClass,fleetClassIndex,fleetFit,FLEET_CLASSES} from '../../js/fleetClasses.js';
import {modeStats} from '../../js/upgrades.js';
const {remoteHullSpec}=await import('../../js/upgradeVisuals.js');
import {focusLookoutSpyglass,stepLookoutZoom,lookoutScopeFov} from '../../js/lookoutRoute.js';
test('six physical hull classes preserve seven paid tier records',()=>{
 assert.deepEqual([0,1,2,3,4,5,6].map(fleetClassIndex),[0,1,2,3,4,4,5]);
 assert.equal(new Set(FLEET_CLASSES.map(c=>c.name)).size,6);
 assert.deepEqual(FLEET_CLASSES.map(c=>c.gunCap),[3,4,5,6,8,9]);
 for(const F of FLEET_CLASSES)assert.ok(F.fovs.every((v,i)=>!i||v<F.fovs[i-1]));
 assert.deepEqual(FLEET_CLASSES.map(F=>F.fovs.at(-1)),[21,17,14,12,10,9]);
 assert.equal(fleetFit({hull:6,cannons:8,sails:6,range:6}).legacy,true);
});
for(const quality of ['low','high'])for(const max of [false,true])test(quality+' '+(max?'fully fitted':'stock guns')+' six-class actual hull sizes, real mounts, bay, optics and cabin',()=>{
 let prior=null;
 for(let h=0;h<=6;h++){
  const lv=max?{hull:h,cannons:8,sails:6,range:6,reload:6,armor:6,rudder:6}:{hull:h};
  const ship=compilePreview(lv,options(quality,h%2?'golden':'classic'));
  try{
   const u=ship.userData,F=fleetClass(h),spec=remoteHullSpec(lv,pvpSkin(h%2?'golden':'classic')),r=u.captainRoute,p=r.plan;
   assert.equal(u.fleetClass,fleetClassIndex(h));assert.equal(u.len,spec.len);assert.equal(u.beam,spec.beam);
   if(prior&&h!==5){assert.ok(u.len>prior.len);assert.ok(u.beam>prior.beam);assert.ok(u.rigTop>prior.rigTop);}
   if(h===5){assert.equal(u.len,prior.len);assert.equal(u.beam,prior.beam);}
   prior=u;
   const n=u.gunSlots.filter(g=>g.sx===1).length;
   assert.equal(n,u.gunSlots.filter(g=>g.sx===-1).length);assert.equal(n,max?F.gunCap:Math.min(4,F.gunCap),'physical barrel count rank '+h);
   const stats=modeStats({levels:lv},{base:100,mul:1,boost:true});
   assert.equal(u.fireGuns,stats.cannons);
   for(const side of ['port','star']){
     const shots=gunList({mesh:ship,cannons:stats.cannons},side);
     assert.equal(shots.length,stats.cannons);
     assert.equal(new Set(shots).size,Math.min(n,stats.cannons));
     assert.ok(shots.every(m=>!m.userData.boardingOpening));
   }
   assert.equal(!!p.hold,h>=3);if(h<3){assert.ok(p.storage);assert.equal(p.opening,null);}
   assert.ok(Number.isFinite(p.bedX)&&p.crew&&Number.isFinite(p.closetX)&&Number.isFinite(p.deskZ)); // real cabin layout with usable bed/crew station
   assert.ok(u.walkInfo.boardingBay?.half>=1.32);
   assert.ok(u.lookoutRoute.scope);
   assert.equal(u.layout.mastDefs.length,F.masts.length);
   assert.ok(u.lookoutRoute.top-u.lookoutRoute.floor>6);
   const S=deckSurfaces(u),cam={fov:65,near:.01,updateProjectionMatrix(){}},q=focusLookoutSpyglass(cam,1,u.lookoutRoute.zoomFovs);
   while(stepLookoutZoom(q,1)){}
   assert.equal(lookoutScopeFov(q),F.fovs.at(-1));assert.ok(S.layers(u.lookoutRoute.station.x,u.lookoutRoute.station.z).some(z=>z.stage==='lookout'));
   const W=u.walkInfo,b=W.boardingBay;
   for(const side of [-1,1]){
    assert.ok(b.plank);const p=b.plank;
    for(let x=p.start-.16;x<=p.end-.1;x+=.05) assert.ok(S.at(side*x,p.z,p.y),'continuous plank rank '+h);
    const l=u.lookoutRoute.path[0],start={x:0,y:l.y,z:l.z};
    assert.ok(S.layers(start.x,start.z).some(q=>q.stage==='deck'),'lookout approach');
   }
  }finally{disposeShip(ship);}
 }
});

test('world size belongs to six hull classes, independent of non-hull upgrades',()=>{
 const classes=[];
 for(let h=0;h<=6;h++){
   const dims=[];
   for(let c=0;c<=8;c++){
     const levels={hull:h,cannons:c,sails:Math.min(c,6),range:Math.min(c,6),armor:Math.min(c,6),rudder:Math.min(c,6),reload:Math.min(c,6)};
     const spec=remoteHullSpec(levels,pvpSkin('classic'));
     dims.push([spec.len,spec.beam,spec.depth]);
   }
   for(const d of dims)assert.deepEqual(d,dims[0],'fittings must not stretch hull '+h);
   classes.push(dims[0]);
 }
 assert.deepEqual(classes[4],classes[5]);
 assert.equal(new Set(classes.map(d=>d[0])).size,6);
 for(let h=1;h<classes.length;h++)if(h!==5)for(let x=0;x<3;x++)assert.ok(classes[h][x]>classes[h-1][x]);
 assert.equal(classes[6][0],46.6071);
});
