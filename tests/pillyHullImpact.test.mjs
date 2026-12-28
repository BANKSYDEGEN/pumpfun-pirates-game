import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {readFileSync} from 'node:fs';
const gradient={addColorStop(){}};
const ctx=new Proxy({}, {get:(_,k)=>k==='createLinearGradient'||k==='createRadialGradient'?()=>gradient:k==='getImageData'?()=>({data:new Uint8ClampedArray(64)}):k==='measureText'?()=>({width:4}):()=>{}});
globalThis.document={createElement:()=>({getContext:()=>ctx}),documentElement:{classList:{contains:()=>false}}};
globalThis.location={hostname:'127.0.0.1',search:'',href:'http://127.0.0.1'};
globalThis.Image=class{set src(v){this.onerror?.();}};
globalThis.localStorage={getItem:()=>null};globalThis.addEventListener=()=>{};globalThis.window=globalThis;
const bytes=readFileSync(new URL('../assets/ships/kit/pilly-fleet-lod-v1.bin',import.meta.url)), nativeFetch=globalThis.fetch;
globalThis.fetch=async input=>String(input).endsWith('pilly-fleet-lod-v1.bin')?new Response(bytes):String(input).startsWith('data:application/wasm')?nativeFetch(input):Promise.reject(new Error('unexpected fixture fetch'));
const {PILLY_FLEET,fleetOptions,distantPilly}=await import('../js/pillyFleet.js');
const {prewarmFleetLod,requestFleetLod,fleetLodReady}=await import('../js/pillyFleetLod.js');
const {KIT}=await import('../js/shipKit.js'); KIT.ready=true;
const {compileRemoteSteps}=await import('../js/upgradeVisuals.js');
const {disposeShip}=await import('../js/ships.js');
function full(def,opts){const work={},steps=compileRemoteSteps(def.levels,opts,work);for(let s=steps.next();!s.done;s=steps.next()){}return work.mesh;}

const file=readFileSync(new URL('../js/pvp.js',import.meta.url),'utf8');
const extract=file.slice(file.indexOf('  const ballY1 ='),file.indexOf('  // [backpack-pvp] Option B helpers'));
const K={toLocal:(s,x,z)=>{const dx=x-s.x,dz=z-s.z,c=Math.cos(s.yaw),n=Math.sin(s.yaw);return [dx*c-dz*n,dx*n+dz*c];}};
const build=(where)=>new Function('THREE','K','where',extract+';return {inside,ballY1};')(THREE,K,where);
const {inside,ballY1}=build('harbor'), arena=build('arena');
const old=(s,p)=>{const [x,z]=K.toLocal(s,p.x,p.z),u=s.mesh.userData;return Math.abs(x)<u.beam/2+.7&&Math.abs(z)<(u.hitLen||u.len)/2+.6&&p.y>s.y-1.5&&p.y<ballY1(s);};
test('actual fallback/authored/detailed harbor hull, pitch/roll and size variants: added visible hit volumes only for bots',async()=>{
 await prewarmFleetLod();for(let i=0;i<7;i++)requestFleetLod(i); 
 for(let k=0;k<100&&!Array.from({length:7},(_,i)=>fleetLodReady(i)).every(Boolean);k++)await new Promise(r=>setTimeout(r,5));
 assert.ok(Array.from({length:7},(_,i)=>fleetLodReady(i)).every(Boolean));
 let extended=0;
 for(const model of ['authored','low','high'])for(let i=0;i<=6;i++)for(const scale of [1,1.2,2.35]){
 const def=PILLY_FLEET[Math.min(i,5)],opts=fleetOptions({quality:model==='high'?'high':'low',flagMap:new THREE.Texture(),boss:i===6});
 const mesh=model==='authored'?distantPilly(def,opts):full(def,opts);
 if(model==='authored')assert.equal(mesh.userData.authoredFleetLod,true);
 const u=mesh.userData;mesh.scale.multiplyScalar(scale);
 for(const k of ['len','hitLen','baseLen','beam','depth'])u[k]*=scale;
 const s={mesh,x:305,z:425,y:-.3,yaw:.69,net:{kind:'bot'}};
 mesh.position.set(s.x,s.y+.17*u.depth,s.z);mesh.rotation.y=s.yaw;u.body.rotation.set(.04,0,-.08);
 const h=u.swimHull;
 for(const f of [.05,.12,.25,.5,.75,.88,.95]){
 const z=h.z0+(h.z1-h.z0)*f,t=h.tAt(z),r=h.rim(t,z);
 const p=u.body.localToWorld(new THREE.Vector3(h.shape.halfW(t)*.72,r-.05,z));
 assert.ok(inside(s,p),`physical hull class ${i}, scale ${scale}, t ${t}`);
 if(!old(s,p)){extended++;assert.equal(arena.inside(s,p),false);s.net.kind='player';assert.equal(inside(s,p),false);s.net.kind='bot';}
 }
 for(const p of [new THREE.Vector3(0,20+u.depth,0),new THREE.Vector3(h.maxHalfWidth+5,2,0),new THREE.Vector3(0,2,h.z1+5)])assert.equal(inside(s,u.body.localToWorld(p)),false);
 disposeShip(mesh);
 }
 console.log('formerly missed hull samples:',extended);assert.ok(extended>30);
});

test('same production batteryStep and ballStep spend a real hull contact and route damage; safe-zone unchanged',()=>{
 const mesh=distantPilly(PILLY_FLEET[5],fleetOptions({quality:'low',flagMap:new THREE.Texture()}));
 const u=mesh.userData,s={mesh,x:420,z:0,y:0,yaw:0,alive:true,net:{kind:'bot',id:'PillyBot'}};
 mesh.position.set(s.x,.17*u.depth,s.z);u.body.rotation.set(.01,0,.06);
 const h=u.swimHull;
 const z=h.z0+(h.z1-h.z0)*.12,t=h.tAt(z),p=u.body.localToWorld(new THREE.Vector3(h.shape.halfW(t)*.7,h.rim(t,z)-.05,z));
 assert.ok(!old(s,p));assert.ok(inside(s,p));
 const battery=file.slice(file.indexOf('  function batteryProtected('),file.indexOf('  // ---------------- [v347]'));
 const broadside=file.slice(file.indexOf('  function ballStep('),file.indexOf('  // [v171] BANKSY'));
 let applied=[],paid=0,safe=false;
 const pl={x:0,z:0,alive:true,net:{kind:'player',id:'Pirate1'}};
 const harness={K:{...K,dock:{zone:{inside:()=>safe}}},P:()=>pl,where:'harbor',enemies:[s],me:{},spec:{},isSq:()=>false,sqCanHit:()=>true,shipIdOf:s=>s.net.id,isSquadMate:()=>false,
 inSafeH:()=>false,applyHit:(...a)=>applied.push(a),payBattery:()=>paid++,BALL_DMG:[16,20],PVP_DMG_MUL:1.4,fx:{splash(){},hit(){}},harborPvpCanHit:()=>true};
 const run=new Function('THREE',...Object.keys(harness),extract+battery+broadside+';return {batteryStep,ballStep};')(THREE,...Object.values(harness));
 // Local host shore cannon can damage the actual painted hull at long range;
 // remote host acceptance is separate and intentionally unchanged.
 assert.equal(run.batteryStep(p,0),true);assert.equal(applied.length,1);assert.equal(applied[0][0],s);assert.ok(applied[0][1]>0);assert.equal(paid,1);
 assert.equal(run.ballStep({owner:pl},p),true);assert.equal(applied.length,2);
 safe=true;assert.equal(run.batteryStep(p,0),false);assert.equal(applied.length,2);assert.equal(paid,1);
 safe=false;s.prot=true;assert.equal(run.batteryStep(p,0),true);assert.equal(applied.length,2);assert.equal(paid,1);
 s.prot=false;s.alive=false;assert.equal(run.batteryStep(p,0),false);assert.equal(applied.length,2);
 disposeShip(mesh);
});

test('unaltered elected-host remote report: reproduce accepted nearby and rejected remote shore hit >260m',()=>{
 const code=file.slice(file.indexOf('  function onBotHit('),file.indexOf('  function hostBotSunk('));
 const e={x:250,z:0,y:0,hp:100,alive:true,remote:false},sh={x:0,z:0};let damage=0;
 const ctx={isHost:true,where:'harbor',isNetId:()=>true,peers:new Map([['Pirate1',{ship:sh}]]),buckets:new Map(),bots:new Map([['PillyBot',e]]),footPeer:()=>({x:0,z:0}),SC:{SHIP_RANGE:200},MAX_HIT:48,clamp:(v,a,b)=>Math.max(a,Math.min(b,v)),K:{damage:(e,amt)=>{e.hp-=amt;damage+=amt;}}};
 const onBotHit=new Function('THREE',...Object.keys(ctx),code+';return onBotHit;')(THREE,...Object.values(ctx));
 onBotHit({s:'Pirate1',h:[['PillyBot',20]]});assert.equal(damage,20);assert.equal(e.hp,80);
 e.x=420;onBotHit({s:'Pirate1',h:[['PillyBot',20]]});assert.equal(damage,20);assert.equal(e.hp,80);
 // This pre-existing 260 m gate cannot safely be widened by trusting unbound
 // client hit reports; it remains a distinct multiplayer blocker.
});
