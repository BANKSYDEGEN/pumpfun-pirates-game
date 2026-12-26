import '../helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {readFileSync} from 'node:fs';
const gradient={addColorStop(){}};
const ctx=new Proxy({}, {get:(_,k)=>k==='createLinearGradient'||k==='createRadialGradient'?()=>gradient:k==='getImageData'?()=>({data:new Uint8ClampedArray(64)}):k==='measureText'?()=>({width:4}):()=>{}});
globalThis.document={createElement:()=>({getContext:()=>ctx}),documentElement:{classList:{contains:()=>false}}};
globalThis.location={hostname:'127.0.0.1',search:'',href:'http://127.0.0.1'};
globalThis.localStorage={getItem:()=>null};globalThis.addEventListener=()=>{};
globalThis.window=globalThis;globalThis.fetch=async()=>{throw Error('Local geometry fixture only.');};
globalThis.Image=class{set src(v){this.onerror?.();}};
const {KIT}=await import('../../js/shipKit.js');KIT.ready=true;
const {compilePreview}=await import('../../js/upgradeVisuals.js');
const {pvpSkin}=await import('../../js/pvpSkins.js');
const {mountDeckSurface,createDeckEscort}=await import('../../js/dock/deckWalk.js');
const {shipRailJump}=await import('../../js/shipAccess.js');
const {disposeShip}=await import('../../js/ships.js');
const {crewLodOf,deckCrewContacts,deckhandPatrols,setDeckhandMotion,setDeckCrewAway,setCrewQuality}=await import('../../js/crew.js');
const {moveCrewSeat}=await import('../../js/crewNativeV7.js');
const close=(a,b,eps=1e-5)=>Math.abs(a-b)<eps;
const runtime=readFileSync(new URL('../../js/dock/index.js',import.meta.url),'utf8');
const makeDeparture=new Function('P','world','THREE',runtime.slice(runtime.indexOf('  function crewDeparture('),runtime.indexOf('  function presentOwnDeckhands('))+';return crewDeparture;');
for(const quality of ['low','high'])test(quality+' max Diamond deck escort motion, visible contacts and gunners unchanged',()=>{
 setCrewQuality(quality,quality==='low');
 const ship=compilePreview({hull:6,cannons:8,sails:6,reload:5,range:6,armor:6},{quality,ownerGunDeck:true,flagMap:new T.Texture(),skin:pvpSkin('diamond'),pvp:true});
 try{
  const U=ship.userData,body=U.body,lod=crewLodOf(body),u=lod.children[0].material.uniforms;u.uCapOff.value=1;
  const frame={x:-20,y:1.9,z:31,yaw:.88,scale:1.15,scaleY:1.2,scaleZ:1.1};
  const W={body:{y:0}},contacts=deckCrewContacts(body),S=mountDeckSurface(U,frame,()=>W,lod.userData.seats,contacts);
  const D={surface:S,frame};
  const poses=Array.from({length:3},()=>({motion:{},position:new T.Vector3()}));assert.ok(deckhandPatrols(body,poses));
  const initial=poses.map(p=>({...p.motion,seat:p.seat})),savedSeats=initial.map(p=>p.seat);
  const E=createDeckEscort(D,initial,contacts),guns=contacts().filter(c=>c.role===0).map(c=>[c.seat,c.x,c.y,c.z]);
  // A captain stands immediately in the path of the selected roaming crew.
  // The mover must yield rather than carrying the visible actor through him.
  const a=E.actors[0],q=S.deck.at(a.x,a.z,a.y);assert.ok(q);
  const [x,y,z]=S.global(a.x+.15,a.y,a.z);Object.assign(W,{x,y,z,yaw:frame.yaw,body:{y}});
  const initialDist=E.gap(a,E.point(W));
  for(let i=0;i<120;i++){setDeckhandMotion(body,E.step(W,1/60));}
  const endDist=E.gap(a,E.point(W));assert.ok(endDist>=.50,JSON.stringify({initialDist,endDist,quality,x:a.x,z:a.z}));
  assert.ok(endDist>initialDist);
  let advanced=0,minGap=Infinity;
  for(let k=0;k<90;k++){
    setDeckhandMotion(body,E.step(W,1/60));
    const [ax,ay,az]=S.global(a.x,a.y,a.z),d=Math.hypot(ax-W.x,az-W.z);
    if(d>.1){const dx=(ax-W.x)/d*.055,dz=(az-W.z)/d*.055;
      if(!S.blocked(W.x+dx,W.z+dz,W.x,W.z)){W.x+=dx;W.z+=dz;W.y=W.body.y=S.ground(W.x,W.z);advanced+=Math.hypot(dx,dz);}
    }
    if(Math.abs(ay-W.y)<1)minGap=Math.min(minGap,Math.hypot(ax-W.x,az-W.z));
  }
  assert.ok(minGap>.51, 'moving captain cannot tunnel '+minGap);
  assert.ok(advanced>.4,'yield keeps the lane useful');
  // Use both the warmed persistent rig hide and the cold batched renderer.
  // Contacts and native motion must read identical transforms in both modes.
  for(const mode of [false,'patrol']){
   setDeckCrewAway(body,mode);assert.ok(deckhandPatrols(body,poses));
   const cs=contacts().filter(c=>c.role===1);assert.equal(cs.length,3);
   cs.forEach((c,i)=>{const f=E.actors[i],m=moveCrewSeat({motion:{},seat:c.seat},u,u.uT.value,true);
     assert.equal(c.seat,savedSeats[i]);assert.ok(close(c.x,f.x)&&close(c.y,f.y)&&close(c.z,f.z));
     assert.ok(close(m.x,c.x)&&close(m.z,c.z));assert.ok(u.uWalkFollow.value[i].equals(new T.Vector4(f.x,f.y,f.z,f.yaw)));
   });
  }
  assert.deepEqual(contacts().filter(c=>c.role===0).map(c=>[c.seat,c.x,c.y,c.z]),guns);
  const plank=U.walkInfo.boardingBay.plank;
  const target={x:plank.end-.23,y:plank.y,z:plank.z};
  setDeckCrewAway(body,false);
  let arrived=[];let worstMs=0;
  for(let f=0;f<1200;f++)for(let i=0;i<3;i++){
    const a=E.actors[i];if(a.departed)continue;
    const t=performance.now(); E.stepTo(i,target,1/60); worstMs=Math.max(worstMs,performance.now()-t);
    if(E.gap(a,target)<.46){a.departed=true;arrived.push(i);}
  }
  assert.equal(arrived.length,3,JSON.stringify({arrived,poses:E.actors.map(a=>({x:a.x,y:a.y,z:a.z,stall:a.stall,path:a.nav?.path?.map(p=>[p.x,p.y,p.z]),failed:a.nav?.failed,expanded:a.nav?.expanded}))}));console.log(quality+' actual Diamond plank route',arrived,'worst isolated substep ms',worstMs.toFixed(3));
  setDeckhandMotion(body,null);setDeckCrewAway(body,false);assert.equal(u.uWalkFollowMeta.value.x,0);
  assert.deepEqual(contacts().filter(c=>c.role===1).map(c=>c.seat),savedSeats);
  assert.ok(savedSeats.every(s=>!s.followPose));
 }finally{disposeShip(ship);}
});
test('starter hull has no transfer roamers, no forced motion',()=>{
 setCrewQuality('high',false);const ship=compilePreview({hull:0,cannons:0,sails:0},{quality:'high',ownerGunDeck:true,flagMap:new T.Texture(),skin:pvpSkin('classic'),pvp:true});
 try{const body=ship.userData.body,poses=Array.from({length:3},()=>({motion:{},position:new T.Vector3()}));
  assert.equal(deckhandPatrols(body,poses),false);assert.equal(setDeckhandMotion(body,[{x:0,y:0,z:0,yaw:0,speed:0}]),false);
 }finally{disposeShip(ship);}
});

for(const wet of [false,true])test('actual max Diamond authored '+(wet?'wet':'dry')+' departure uses the same three lane slots and landing path',()=>{
 setCrewQuality('high',false);
 const ship=compilePreview({hull:6,cannons:8,sails:6,armor:6},{quality:'high',ownerGunDeck:true,flagMap:new T.Texture(),skin:pvpSkin('diamond'),pvp:true});
 try{
  ship.position.set(-20,1.9,31);ship.rotation.y=.88;ship.updateMatrixWorld(true);
  const U=ship.userData,body=U.body,lod=crewLodOf(body),deckFrame=body.getObjectByName('pvpLift')||body;
  const p=deckFrame.getWorldPosition(new T.Vector3()),a=deckFrame.getWorldScale(new T.Vector3());
  const frame={x:p.x,y:p.y,z:p.z,yaw:.88,scale:a.x,scaleY:a.y,scaleZ:a.z};
  const W={body:{y:0},keys:{KeyW:true},yaw:frame.yaw+Math.PI/2,camYaw:frame.yaw+Math.PI/2},contacts=deckCrewContacts(body);
  const S=mountDeckSurface(U,frame,()=>W,lod.userData.seats,contacts);
  const D={surface:S,frame,mesh:ship,deckFrame,atSea:wet};
  const poses=Array.from({length:3},()=>({motion:{},position:new T.Vector3()}));assert.ok(deckhandPatrols(body,poses));
  const E=D.crewEscort=createDeckEscort(D,poses.map(a=>({...a.motion,seat:a.seat})),contacts);
  const plank=U.walkInfo.boardingBay.plank;
  const [x,y,z]=S.global(plank.end-.28,plank.y,plank.z);
  Object.assign(W,{x,y,z,body:{y}});const ground=wet?-4:y-.5;
  const world={deckAt:()=>wet?null:ground,ground:()=>ground,groundAtHeight:()=>ground,water:()=>wet?0:null,blocked:()=>false};
  const J=shipRailJump(D,W,world,{outsideClear:()=>true});
  assert.ok(J,'actual player jump plan');J.crewLaunch=E.point(W);D.dockJump=J;
  Object.assign(W,{x:J.outX,z:J.outZ,y:wet?0:ground});const owner={mesh:ship,alive:true};
  const dep=makeDeparture(()=>owner,world,T)(D,W);assert.ok(dep);
  const first=poses.map((_,i)=>dep.sample(i));for(let i=0;i<3;i++)assert.ok(first[i].x===poses[i].position.x&&first[i].z===poses[i].position.z);
  setDeckCrewAway(body,true);
  const done=new Set(),air=new Set(),order=[];
  let maxDelta=0,prev=first.slice();
  for(let f=0;f<1800&&done.size<3;f++)for(let i=0;i<3;i++){
    if(done.has(i))continue;
    const a=dep.step(i,1/60);assert.ok(a);
    maxDelta=Math.max(maxDelta,Math.hypot(a.x-prev[i].x,a.z-prev[i].z));prev[i]=a;
    if(a.air)air.add(i);
    if(a.done){done.add(i);order.push(i);assert.ok(Math.hypot(a.x-W.x,a.z-W.z)<.6);assert.ok(close(a.y,wet?-.6:ground));}
  }
  assert.equal(done.size,3);assert.equal(air.size,3);assert.ok(maxDelta<.32,'no jump teleport; max delta '+maxDelta);
  console.log('actual Diamond '+(wet?'water':'shore')+' launch slots',order,'max planar frame delta',maxDelta.toFixed(3));
 }finally{disposeShip(ship);}
});

for(const quality of ['low','high'])test(quality+' crowd at Diamond gangplank nose yields without body tunneling',()=>{
 setCrewQuality(quality,quality==='low');
 const ship=compilePreview({hull:6,cannons:8,sails:6,armor:6},{quality,ownerGunDeck:true,flagMap:new T.Texture(),skin:pvpSkin('diamond'),pvp:true});
 try{
  const U=ship.userData,body=U.body,lod=crewLodOf(body),original=Array.from({length:3},()=>({motion:{},position:new T.Vector3()}));assert.ok(deckhandPatrols(body,original));
  const frame={x:0,y:1,z:0,yaw:0,scale:1.15},p=U.walkInfo.boardingBay.plank,W={body:{y:0},keys:{KeyW:true},yaw:Math.PI/2},contacts=deckCrewContacts(body),S=mountDeckSurface(U,frame,()=>W,lod.userData.seats,contacts),D={surface:S,frame,mesh:ship};
  for(const side of [-1,1]){
    const initial=original.map((a,i)=>({...a.motion,seat:a.seat,x:side*(p.end-.10-i*.43),y:p.y,z:p.z, yaw:side*Math.PI/2}));
    const E=createDeckEscort(D,initial,contacts);
    [W.x,W.y,W.z]=S.global(side*(p.end-1.85),p.y,p.z);W.body.y=W.y;W.yaw=side*Math.PI/2;
    let advance=0,minGap=Infinity;
    for(let n=0;n<450;n++){
      setDeckhandMotion(body,E.step(W,1/60));
      const [u,v]=S.local(W.x,W.z),nx=W.x+side*.055;
      if(!S.blocked(nx,W.z,W.x,W.z)){W.x=nx;W.y=W.body.y=S.ground(W.x,W.z);advance+=.055}
      for(const a of E.actors)minGap=Math.min(minGap,E.gap(a,E.point(W)));
      if(side*u>=p.end-.06)break;
    }
    const [u,v]=S.local(W.x,W.z);
    console.log('crowd',quality,side,p.hw,advance,minGap,'nose gap',p.end-side*u,E.actors.map(a=>[a.x,a.z]));
    assert.ok(p.end-side*u<.2,'captain reaches real nose despite three actors');
    assert.ok(minGap>=.48,'captain never tunnels through trio');
  }
 }finally{disposeShip(ship)}
});

test('high max Diamond crew keep distinct trailing slots near the real spyglass mast',()=>{
 setCrewQuality('high',false);
 const ship=compilePreview({hull:6,cannons:8,sails:6,armor:6},{quality:'high',ownerGunDeck:true,flagMap:new T.Texture(),skin:pvpSkin('diamond'),pvp:true});
 try{
  const U=ship.userData,body=U.body,lod=crewLodOf(body),u=lod.children[0].material.uniforms;u.uCapOff.value=1;u.uT.value=0;
  const frame={x:0,y:1,z:0,yaw:0,scale:1.15},W={body:{y:0}},contacts=deckCrewContacts(body),S=mountDeckSurface(U,frame,()=>W,lod.userData.seats,contacts);
  const D={surface:S,frame},poses=Array.from({length:3},()=>({motion:{},position:new T.Vector3()}));assert.ok(deckhandPatrols(body,poses));
  const E=createDeckEscort(D,poses.map(p=>({...p.motion,seat:p.seat})),contacts),mast=S.deck.lookout.path[0];
  for(let i=0;i<3;i++){
   [W.x,W.y,W.z]=S.global(mast.x+.4*i,mast.y,mast.z);W.body.y=W.y;W.yaw=frame.yaw;
   for(let j=0;j<180;j++)setDeckhandMotion(body,E.step(W,1/60));
  }
  const gaps=[E.gap(E.actors[0],E.actors[1]),E.gap(E.actors[0],E.actors[2]),E.gap(E.actors[1],E.actors[2])];
  console.log('weather deck mast gaps',gaps,'speed',E.actors.map(a=>a.speed));
  assert.ok(Math.min(...gaps)>=.68,'three weather deck actors should not share the oldest trail point');
 }finally{disposeShip(ship)}
});
