import '../helpers/threeRegister.mjs';
import test from 'node:test';import A from 'node:assert/strict';import * as T from 'three';import {readFileSync} from 'node:fs';
const gradient={addColorStop(){}};const ctx=new Proxy({}, {get:(_,k)=>k==='createLinearGradient'||k==='createRadialGradient'?()=>gradient:k==='getImageData'?()=>({data:new Uint8ClampedArray(64)}):k==='measureText'?()=>({width:4}):()=>{}});
globalThis.document={createElement:()=>({getContext:()=>ctx}),documentElement:{classList:{contains:()=>false,add(){},remove(){},toggle(){}}}};
globalThis.location={hostname:'127.0.0.1',search:'?coast=1',href:'http://127.0.0.1'};
globalThis.localStorage={getItem:()=>null};globalThis.addEventListener=()=>{};globalThis.window=globalThis;globalThis.fetch=async()=>{throw Error('Local geometry fixture only.');};globalThis.Image=class{set src(v){this.onerror?.();}};
const {KIT}=await import('../../js/shipKit.js');KIT.ready=true;
const {compilePreview}=await import('../../js/upgradeVisuals.js'),{pvpSkin}=await import('../../js/pvpSkins.js'),{disposeShip}=await import('../../js/ships.js'),{coastLayout}=await import('../../js/dock/layout.js'),{createHarborDeckLookup}=await import('../../js/dock/world.js'),{parkedPose}=await import('../../js/dock/parkPose.js'),{mountDeckSurface}=await import('../../js/dock/deckWalk.js');
const {makeBoarding,ropeWaterLanding,ropeRoute,climb}=await import('../../js/shipAccess.js');
const {deckCrewContacts,crewLodOf}=await import('../../js/crew.js');
const {createShoreRoster}=await import('../../js/onfoot/shoreCrew.js');
const layout=await coastLayout(), F=layout.FM,deckAt=createHarborDeckLookup(layout.decks);
const world={deckAt,ground:(x,z)=>Math.max(deckAt(x,z)??-Infinity,F.H(...layout.harborToFoot(x,z))),water:(x,z)=>deckAt(x,z)===null?F.waterAt(...layout.harborToFoot(x,z)):null,blocked:(x,z)=>F.hitCollider?.(...layout.harborToFoot(x,z))||false,layer:()=>{}};
const dock=readFileSync(new URL('../../js/dock/index.js',import.meta.url),'utf8');
const fn=new Function('P','crewF','getDeck','return function(mesh){const deckWalk=getDeck();'+dock.slice(dock.indexOf('    const own=P();if(!own?.alive',dock.indexOf('  function replenishOwnCrew')),dock.indexOf('\n  }',dock.indexOf('  function replenishOwnCrew')))+'}');
const mount=new Function('THREE','mountDeckSurface','walker','crewLodOf','docking','deckCrewContacts',dock.slice(dock.indexOf('  function accessFrame('),dock.indexOf('  function maintainPlank('))+';return accessFrame;');
const g=new T.Group(),flagMap=new T.Texture(),berth=layout.berths.find(b=>b.id==='B1');
for(const quality of ['low','high'])test(quality+' physical owned rope climb replenishes only at completed top on all seven records / six hull classes',()=>{
 for(let hull=0;hull<=6;hull++){
 const mesh=compilePreview({hull},{quality,flagMap,skin:pvpSkin('classic'),pvp:true});g.add(mesh);
 try{
 const s={...parkedPose({mesh},berth),mesh,alive:true};mesh.position.set(s.x,.14,s.z);mesh.rotation.y=s.yaw;mesh.updateMatrixWorld(true);
 const w={body:{},keys:{KeyW:true},joy:{on:false},yaw:s.yaw,camYaw:s.yaw,look:0};
 const D=mount(T,mountDeckSurface,{get w(){return w;}},crewLodOf,{berth},deckCrewContacts)(s,false);D.bridge=makeBoarding(D,berth,world);A.ok(D.bridge,'hull '+hull);
 mesh.updateMatrixWorld(true);const L=D.bridge.ladders.find(l=>ropeWaterLanding(D,l,world).valid);A.ok(L,'real landing hull '+hull);
 const landing=ropeWaterLanding(D,L,world),roster=createShoreRoster(),crewF={recoverShore:()=>roster.recover()};roster.hurt(0,100);
 const refill=fn(()=>s,crewF,()=>D);
 A.equal(refill(new T.Group()),false);A.equal(roster.health(0),0);
 D.visit={id:'other'};A.equal(refill(mesh),false);delete D.visit;
 [w.x,w.y,w.z]=D.surface.global(landing.point.x,landing.point.y,landing.point.z);
 let completed=0,aborted=0;
 const done=()=>{completed++;refill(mesh);};
 const start=()=>climb(D,w,{userData:{}},ropeRoute(D,L,landing),-L.side*Math.PI/2,done,{manual:true,automaticUp:true,rope:true,abort:()=>aborted++});
 start();A.ok(w.ride);w.ride(.025);A.equal(roster.health(0),0);
 w.ride.cancelUpRecovery();A.equal(aborted,1);A.equal(completed,0);A.equal(roster.health(0),0);
 [w.x,w.y,w.z]=D.surface.global(landing.point.x,landing.point.y,landing.point.z);
 start();for(let i=0;i<1600&&w.ride;i++)w.ride(.025);
 A.equal(completed,1,'finished climb hull '+hull);A.equal(roster.health(0),100);A.ok(Math.abs(w.y-D.surface.global(L.L.x,L.L.y,L.L.z)[1])<1e-5);
 D.bridge.remove();
 }finally{disposeShip(mesh);mesh.removeFromParent();}
 }
});
