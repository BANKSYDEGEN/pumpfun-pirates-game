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

const {crewLodOf}=await import('../../js/crew.js');
const options=(quality,skin='classic',pvp=true)=>({quality,flagMap:new T.Texture(),skin:pvpSkin(skin),pvp});
function walkLane(meta,sign){
 const S=deckSurfaces(meta), m=meta.lookoutRoute.mast, edge=meta.walkInfo.half(m)<2.70?1.00:1.46;
 for(let x=.80;x<=1.82;x+=.035){
  let end=0;
  for(let dz=-edge;dz<=edge;dz+=.04){
   if(!S.layers(x*sign,m+dz).some(q=>q.stage==='deck'))break;
   end=dz;
  }
  if(end>edge-.06)return x*sign;
 }
 return null;
}
for(const quality of ['low','high'])for(let hull=0;hull<7;hull++)test(quality+' lookout clears only nearby real deck stations, keeps firing and actual walk lane on hull '+hull,()=>{
 const ship=compilePreview({hull,cannons:8,sails:hull===6?6:hull,range:6,reload:6},options(quality,hull===6?'golden':'classic'));
 try{
  const u=ship.userData, bay=u.walkInfo.lookoutClearance,m=u.lookoutRoute.mast;
  assert.ok(bay);assert.equal(bay.z,m);
  if(hull===6)assert.ok(bay.slots.length===4);else {assert.deepEqual(bay.slots,[]);assert.ok(u.gunSlots.every(g=>Math.abs(g.z-u.walkInfo.boardingBay.z)>=1.78));}
  const allStations=u.gunSlots.map(g=>g.i);
  for(const k of bay.slots){
   assert.ok(!allStations.includes(k), 'removed geometry is not a physical slot');
   assert.ok(!u.anchors.some(a=>a.role==='gunner'&&a.index===k),'no removed gunner');
   const lod=crewLodOf(u.body);
   assert.ok(!lod.userData.seats.some(a=>a.info[0]===0&&a.info[3]===k),'no removed rendered station');
   assert.ok(u.muzzles.port.every(x=>x.userData.station!==k)&&u.muzzles.star.every(x=>x.userData.station!==k),'no ghost muzzle');
  }
  for(const side of ['star','port']){
    const m=gunList({mesh:ship,cannons:u.fireGuns},side);
    assert.equal(m.length,12);
    assert.ok(m.every(q=>!q.userData.boardingOpening&&u.gunSlots.some(g=>g.sx===(side==='star'?-1:1)&&g.i===q.userData.station)));
    assert.equal(new Set(m).size,Math.min(12,u.muzzles[side].filter(t=>!t.userData.boardingOpening).length));
  }
  if(hull===6)assert.deepEqual(bay.slots,[3,4,8,9]);
  assert.ok(walkLane(u,-1) && walkLane(u,1),JSON.stringify({hull,bay,props:u.playerDeckProps,base:u.walkInfo.base}));
 }finally{disposeShip(ship);}
});
test('stock Harbor removes nearby stations only; Waves deck untouched',()=>{
 const live=compilePreview({hull:6,cannons:0,sails:6},options('low'));
 const waves=compilePreview({hull:6,cannons:8,sails:6},options('low','classic',false));
 try{
  assert.deepEqual(live.userData.walkInfo.lookoutClearance.slots,[]);
  assert.equal(live.userData.gunSlots.length,8);
  assert.equal(waves.userData.walkInfo.lookoutClearance,undefined);
  assert.equal(gunList({mesh:waves,cannons:waves.userData.fireGuns},'port').length,waves.userData.fireGuns);
 }finally{disposeShip(live);disposeShip(waves);}
});
