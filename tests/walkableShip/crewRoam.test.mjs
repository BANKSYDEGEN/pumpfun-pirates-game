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
const {compilePreview}=await import('../../js/upgradeVisuals.js');
const {pvpSkin}=await import('../../js/pvpSkins.js');
const {mountDeckSurface,createDeckEscort}=await import('../../js/dock/deckWalk.js');
const {disposeShip}=await import('../../js/ships.js');
const {crewLodOf,deckCrewContacts,deckhandPatrols,setDeckhandMotion,setDeckCrewAway}=await import('../../js/crew.js');
const {deckPatrolMotion}=await import('../../js/crewPatrolMotion.js');

for(const quality of ['low','high'])for(let hull=0;hull<7;hull++){
 test(quality+' hull '+hull+' keeps deckhands on independent routes and preserves station contacts',()=>{
  KIT.ready=quality==='high';
  const mesh=compilePreview({hull,cannons:quality==='high'?8:1,sails:6,reload:5,armor:6,range:6},
    {quality,flagMap:new T.Texture(),skin:pvpSkin(quality==='high'?'golden':'classic'),pvp:true});
  try{
   const U=mesh.userData,body=U.body,lod=crewLodOf(body),contacts=deckCrewContacts(body);
   const poses=Array.from({length:3},()=>({motion:{},position:new T.Vector3()}));
   lod.children[0].material.uniforms.uT.value=3;
   if(!U.walkLanes.length){
    assert.equal(deckhandPatrols(body,poses),false);
    assert.equal(contacts().filter(c=>c.role===1).length,0);
    return;
   }
   assert.equal(deckhandPatrols(body,poses),true);
   const frame={x:15,y:3,z:-24,yaw:.82,scale:1.06,scaleY:1.08,scaleZ:1.12};
   const W={body:{},yaw:frame.yaw},surface=mountDeckSurface(U,frame,()=>W,lod.userData.seats,contacts);
   const E=createDeckEscort({mesh,surface,frame},poses.map(p=>({...p.motion,seat:p.seat})),contacts,lod.children[0].material.uniforms.uT);
   const place=(x,y,z)=>{[W.x,W.y,W.z]=surface.global(x,y,z);};
   const stand=surface.deck.route.stand;
   const travel=[0,0,0],previous=E.actors.map(a=>({...a}));
   const dt=1/30;
   for(let f=1;f<=1350;f++){
    // A stationary captain, walking the raised helm, climbing, resting,
    // jumping and going below must all produce the same clear-lane route.
    place(stand.x+(f<60?0:Math.sin(f*.05)),stand.y-(f>1060?6:0),stand.z);
    W.ride=f>140&&f<320;W.rest=f>340&&f<500;W.air=f>600&&f<690;
    const t=lod.children[0].material.uniforms.uT.value=3+f*dt;
    const a=E.step(W,dt);
    for(let i=0;i<3;i++){
     const c=a[i],{info,o}=c.seat,p=deckPatrolMotion({},t,info[2],info[3],o[2]);
     assert.ok(Math.abs(c.x-o[0])<1e-5&&Math.abs(c.z-p.z)<1e-5,'independent lane '+i+' frame '+f+' '+[c.x,c.z,o[0],p.z]);
     assert.equal(surface.deck.at(c.x,c.z,c.y)?.stage,'deck');
     assert.ok(c.speed<=1.851);
     travel[i]+=E.gap(c,previous[i]);Object.assign(previous[i],c);
     for(let j=0;j<i;j++)assert.ok(E.gap(c,a[j])>=.76);
    }
    assert.ok(setDeckhandMotion(body,a));
    if(f%30===0){
     setDeckCrewAway(body,f%60===0?'patrol':false);
     assert.ok(deckhandPatrols(body,poses));
     const visible=contacts().filter(c=>c.role===1);
     assert.equal(visible.length,3);
     for(let i=0;i<3;i++){
      assert.equal(visible[i].z,a[i].z);assert.equal(visible[i].x,a[i].x);
      assert.equal(poses[i].speed,a[i].speed);
     }
    }
   }
   for(const d of travel)assert.ok(d>20,'continuous walking, including off-deck captain');
   // Walk into the first route then wait there while another crew member passes.
   const first=E.actors[0],center=first.seat.o;
   place(center[0],U.walkInfo.deckY(center[2]),center[2]);
   let violations=0,detour=0;
   for(let f=0;f<1050;f++){
    lod.children[0].material.uniforms.uT.value+=dt;
    const actors=E.step(W,dt);setDeckhandMotion(body,actors);
    for(const [i,c] of actors.entries()){
     const d=E.gap(c,{x:center[0],z:center[2]});
     if(d<.62-1e-6&&d<E.gap(previous[i],{x:center[0],z:center[2]})-1e-7)violations++;
     assert.equal(surface.deck.at(c.x,c.z,c.y)?.stage,'deck');
     for(let j=0;j<i;j++)assert.ok(E.gap(c,actors[j])>=.76-1e-6);
     detour=Math.max(detour,Math.abs(c.x-c.seat.o[0]));
     Object.assign(previous[i],c);
    }
   }
   assert.equal(violations,0,'walked through captain');
   assert.ok(detour>.1,'should yield laterally around the stopped captain');
   setDeckCrewAway(body,true);
   assert.equal(contacts().filter(c=>c.role===1).length,0);
   assert.ok(setDeckhandMotion(body,null));
   assert.ok(E.actors.every(c=>!c.seat.followPose));
   // Once a departure starts, each walker can still reach the same
   // launch point, one at a time, starting from its own part of the deck.
   const plank=U.walkInfo.boardingBay.plank;
   const x=(quality==='high'?1:-1)*(plank.end-.24),z=plank.z;
   const support=surface.deck.at(x,z,plank.y);
   assert.equal(support?.stage,'plank');
   const target={x,y:support.y,z};
   for(let f=0;f<800&&E.actors.some(c=>!c.departed);f++){
    for(const [i,c] of E.actors.entries())if(!c.departed){
     E.stepTo(i,target,dt);
     if(E.gap(c,target)<.46)c.departed=true;
    }
   }
   assert.ok(E.actors.every(c=>c.departed),'departure '+JSON.stringify([target,...E.actors.map(c=>[c.x,c.y,c.z,c.departed,c.nav?.failed])]));
  }finally{disposeShip(mesh);}
 });
}
