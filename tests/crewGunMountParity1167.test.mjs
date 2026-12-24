import './helpers/threeRegister.mjs';
import test from 'node:test';import assert from 'node:assert/strict';import * as T from 'three';
import {readFileSync} from 'node:fs';
const gradient={addColorStop(){}};
const ctx=new Proxy({}, {get:(_,k)=>k==='createLinearGradient'||k==='createRadialGradient'?()=>gradient:k==='getImageData'?()=>({data:new Uint8ClampedArray(64)}):k==='measureText'?()=>({width:4}):()=>{}});
globalThis.document={createElement:()=>({getContext:()=>ctx}),documentElement:{classList:{contains:()=>false}},baseURI:'https://offline.invalid/'};
globalThis.location={hostname:'127.0.0.1',search:'',href:'http://127.0.0.1'};
globalThis.localStorage={getItem:()=>null};globalThis.addEventListener=()=>{};globalThis.window=globalThis;
const glb=readFileSync(new URL('../assets/pirates/items/v7/pet_pilly.glb',import.meta.url));
globalThis.ProgressEvent=class{constructor(_,init){Object.assign(this,init)}};
globalThis.fetch=async req=>{if(String(req.url||req).endsWith('pet_pilly.glb'))return new Response(glb,{headers:{'content-length':String(glb.length)}});throw Error('Local geometry fixture only.');};
globalThis.Image=class{set src(v){this.onerror?.();}};
const {KIT}=await import('../js/shipKit.js');KIT.ready=true;
const {compileRemoteSteps}=await import('../js/upgradeVisuals.js');
const {PILLY_FLEET,fleetOptions}=await import('../js/pillyFleet.js');
const {crewLodOf,prepareLowerGunners,crewFire,crewGunLaunch,setCrewQuality}=await import('../js/crew.js');
const {movePillyCrewSeat}=await import('../js/crewAiPilly.js');
const {moveCrewSeat}=await import('../js/crewNativeV7.js');
const {disposeShip,wind}=await import('../js/ships.js');
const {gunList}=await import('../js/upgrades.js');
const {pillyBroadsidePlan}=await import('../js/pillyBroadside.js');
const {rippleGap}=await import('../js/broadsideAim.js');
const {gunStation}=await import('../js/crewGunPose.js');
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-4,[a,b]);
function compile(def,quality,boss){
 const work={},steps=compileRemoteSteps(def.levels,fleetOptions({quality,flagMap:new T.Texture(),boss}),work);
 for(let s=steps.next();!s.done;s=steps.next()){}return work.mesh;
}
for(const quality of ['low','high'])for(const index of [0,1,2,3,4,5,6])test(quality+' class '+index+' exact compiled upper/lower mount-to-seat launch clocks',()=>{
 const boss=index===6,def=PILLY_FLEET[Math.min(index,5)];setCrewQuality(quality,false);
 const mesh=compile(def,quality,boss),ship={mesh,pilly:{id:def.id},big:boss,cannons:boss?7:2},old=wind.uTime.value;
 try{
  const body=mesh.userData.body,lod=crewLodOf(body),upper=lod.userData.seats,lower=lod.userData.lowerSeats||[];
  const u=lod.children[0].material.uniforms;
  let lu=null;
  if(lower.length){
   for(let i=0;i<=lower.length+1;i++)if(prepareLowerGunners(body))break;
   lu=lod.userData.lowerPrep.lower.children[0].material.uniforms;
   assert.ok(!Object.keys(lu).some(k=>k.startsWith('uGun')));
  }
  for(const side of ['port','star']){
   const sx=side==='port'?1:-1,plan=pillyBroadsidePlan(ship,side);assert.ok(plan);
   const rows=[...upper,...lower].filter(c=>c.info[0]===0&&c.info[1]===sx);
   const match=m=>rows.find(c=>!!c.lower===!!m.userData.lowerGun&&c.info[3]===gunStation(m));
   assert.ok(plan.row.every(m=>gunStation(m)>=0&&match(m)), 'every physical muzzle maps to its unique crew seat');
   assert.equal(new Set(plan.row.map(match)).size,plan.row.length);
   const sample=(seat,t,fn)=>fn({seat,motion:{}},seat.lower?lu:u,t).at;
   wind.uTime.value=20;assert.equal(crewFire(mesh,side,plan.row),true);
   assert.ok(rows.every(c=>sample(c,20.001,movePillyCrewSeat)===0));
   const gap=rippleGap(plan.row.length),seen=new Map();
   for(let i=0;i<plan.row.length;i++){
    const m=plan.row[i],t=20+i*gap;wind.uTime.value=t;crewGunLaunch(mesh,side,m);seen.set(match(m),t);
    for(const c of rows){const want=seen.has(c)?t+.012-seen.get(c):0;
     near(sample(c,t+.012,movePillyCrewSeat),want);near(sample(c,t+.012,moveCrewSeat),want);}
   }
   // A sparse legacy player count uses only selected real physical stations.
   wind.uTime.value=30;const sparse=gunList(ship,side);
   assert.equal(crewFire(mesh,side,sparse),true);
   crewGunLaunch(mesh,side,sparse[0]);
   for(const c of rows)near(sample(c,30.1,moveCrewSeat),c===match(sparse[0])?.1:0);
  }
 }finally{wind.uTime.value=old;disposeShip(mesh);}
});
