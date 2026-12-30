import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {pathToFileURL} from 'node:url';
const gradient={addColorStop(){}};
const ctx=new Proxy({}, {get:(_,k)=>k==='createLinearGradient'||k==='createRadialGradient'?()=>gradient:k==='getImageData'?()=>({data:new Uint8ClampedArray(64)}):k==='measureText'?()=>({width:4}):()=>{}});
globalThis.document={createElement:()=>({getContext:()=>ctx}),documentElement:{classList:{contains:()=>false}}};
globalThis.location={hostname:'127.0.0.1',search:'',href:'http://127.0.0.1'};
globalThis.localStorage={getItem:()=>null};globalThis.addEventListener=()=>{};
globalThis.window=globalThis;globalThis.fetch=async()=>{throw Error('Local geometry fixture only.');};globalThis.Image=class{set src(v){this.onerror?.();}};
const root=process.env.PFP_BASE?pathToFileURL(process.env.PFP_BASE+'/'):new URL('../',import.meta.url);
const from=x=>import(new URL(x,root).href);
const {KIT}=await from('js/shipKit.js');KIT.ready=true;
const {compilePreview,compileRemoteSteps}=await from('js/upgradeVisuals.js');
const {pvpSkin}=await from('js/pvpSkins.js');
const {PILLY_FLEET,fleetOptions}=await from('js/pillyFleet.js');
const {disposeShip}=await from('js/ships.js');
const {crewLodOf,deckCrewContacts,deckhandPatrols,setCrewQuality,setDeckhandMotion}=await from('js/crew.js');
const {moveCrewSeat}=await from('js/crewNativeV7.js');
const {movePillyCrewSeat}=await from('js/crewAiPilly.js');
const angle=(a,b)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)));
const close=(a,b,eps=1e-7)=>Math.abs(a-b)<eps;
const old=(seat,t)=>{const [role,sx,ph,span]=seat.info,s=(t*.9/Math.max(1,span*2)+ph)%1;return {z:seat.o[2]+span*(.5-Math.abs(s*2-1)),yaw:s<.5?0:Math.PI,at:t+ph*3};};
function check(label,seat,u){
  const [role,sx,ph,span]=seat.info,rate=.9/Math.max(1,2*span),w=Math.min(.12,rate*.30),period=1/rate;
  const a={seat,motion:{}},b={seat,motion:{}},dt=1/60;
  let maxDelta=0,maxDiff=0,baseDelta=0,endStep=0,baseEndStep=0,prev=null,prevOld=null;
  // Use absolute game time and samples spanning both endpoints at 60Hz.
  for(let n=0;n<=Math.ceil(period*120);n++){
    const t=period+n*dt,p={...moveCrewSeat(a,u,t,true)},q=movePillyCrewSeat(b,u,t);
    assert.ok(close(p.z,q.z)&&close(p.y,q.y)&&angle(p.yaw,q.yaw)<1e-7&&close(p.at,q.at),'Pilly/native same route and clip sample');
    const legacy=old(seat,t),s=(t*rate+ph)%1,da=Math.min(s,1-s,Math.abs(s-.5));
    assert.ok(p.z<=seat.o[2]+span/2+1e-7&&p.z>=seat.o[2]-span/2-1e-7,'same corridor');
    if(da>=w+1e-7){assert.ok(close(p.z,legacy.z));assert.ok(angle(p.yaw,legacy.yaw)<1e-7);assert.ok(close(p.at,legacy.at));}
    if(prev){maxDelta=Math.max(maxDelta,angle(p.yaw,prev.yaw));baseDelta=Math.max(baseDelta,angle(legacy.yaw,prevOld.yaw));}
    maxDiff=Math.max(maxDiff,Math.abs(p.z-legacy.z));prev=p;prevOld=legacy;
  }
  for(const phase of [.5,1]){
    const t=(phase+1-ph)/rate,p={...moveCrewSeat(a,u,t,true)},q=moveCrewSeat(a,u,t-dt,true);
    endStep=Math.max(endStep,Math.abs(p.z-q.z));
    baseEndStep=Math.max(baseEndStep,Math.abs(old(seat,t).z-old(seat,t-dt).z));
    assert.ok(close(p.z,seat.o[2]+(phase===.5?1:-1)*span/2),'same endpoint');
    assert.ok(close(p.at,t+ph*3),'same endpoint clip clock');
  }
  console.log(label,JSON.stringify({span,period,maxDelta,maxDiff,baseDelta,endStep,baseEndStep}));
  assert.ok(maxDelta<.21, 'no 180 degree frame flip: '+maxDelta);
  assert.ok(maxDiff<.055,'same route except small deceleration window');
  assert.ok(endStep<baseEndStep*.24,'endpoint nearly planted instead of reversing at speed');
}
for(const quality of ['low','high'])test(quality+' actual max player Diamond + max Pilly crew compiler, no snapped patrol reversal',()=>{
 setCrewQuality(quality,quality==='low');
 const opts={quality,ownerGunDeck:true,flagMap:new T.Texture(),skin:pvpSkin('diamond'),pvp:true};
 const own=compilePreview({hull:6,cannons:8,sails:6,reload:5,range:6,armor:6},opts);
 try{
  const l=crewLodOf(own.userData.body),u=l.children[0].material.uniforms,seats=l.userData.seats.filter(s=>s.info[0]===1&&s.info[3]>.05);
  assert.equal(seats.length,3);for(const [i,seat]of seats.entries())check('player '+quality+' '+i,seat,u);
  // Contact positions track the real body seat at an endpoint. Transfer
  // overrides keep the persistent deck-to-shore captain escort pose exact.
  const contact=deckCrewContacts(own.userData.body),poses=Array.from({length:3},()=>({motion:{},position:new T.Vector3()}));
  for(const phase of [.5,1]){const seat=seats[0],rate=.9/Math.max(1,2*seat.info[3]);u.uT.value=(phase+1-seat.info[2])/rate;
   const p=moveCrewSeat({seat,motion:{}},u,u.uT.value,true),c=contact().find(c=>c.seat===seat);assert.ok(c&&close(c.x,p.x)&&close(c.y,p.y)&&close(c.z,p.z));
   assert.ok(deckhandPatrols(own.userData.body,poses));assert.ok(close(poses[0].motion.z,p.z));
  }
  const moving=poses.map((q,i)=>({x:q.motion.x+.1,y:q.motion.y,z:q.motion.z+.03,yaw:.4+i*.3,speed:1}));
  assert.ok(setDeckhandMotion(own.userData.body,moving));
  for(const [i,seat]of seats.entries()){
   const p=moveCrewSeat({seat,motion:{}},u,u.uT.value,true),q=moving[i];
   for(const k of ['x','y','z','yaw'])assert.ok(close(p[k],q[k]),'follow override '+k);
   assert.ok(close(p.at,u.uT.value+seat.info[2]*3));
  }
 }finally{disposeShip(own);}
 const def=PILLY_FLEET.at(-1),work={},steps=compileRemoteSteps(def.levels,fleetOptions({quality,flagMap:new T.Texture()}),work);for(let s=steps.next();!s.done;s=steps.next()){}
 const ship=work.mesh;
 try{const l=crewLodOf(ship.userData.body),u=l.children[0].material.uniforms,seats=l.userData.seats.filter(s=>s.info[0]===1&&s.info[3]>.05);
   assert.equal(seats.length,3,'Pilly patrol stations visible on both tiers');
   assert.equal(l.userData.transferDeckhands,false,'AI patrols never transfer ashore');
   assert.ok(seats.every(s=>!!s.nativeOnly===(quality==='low')),'only Low patrols use compact batch');
   const info=l.children[0].geometry.attributes.aInfo;
   let walkerVertices=0;for(let i=0;i<info.count;i++)if(info.getX(i)===1)walkerVertices++;
   assert.equal(walkerVertices>0,quality!=='low','no duplicate Low fallback bodies');
   for(const [i,seat]of seats.entries())check('Pilly '+quality+' '+i,seat,u);
 }finally{disposeShip(ship);}
});
test('stationary seat, other roles, and held escort remain independent of the new turn clock',()=>{
 const u={uDk:{value:{x:0,y:0,z:1,w:1}},uDk2:{value:{z:0}},uCapOff:{value:0},uShoreAway:{value:0},uFireP:{value:-100},uFireS:{value:-100},uGap:{value:.1},uSteer:{value:0},uHit:{value:-100},uHitK:{value:0}};
 for(const span of [0,-1,.02])for(const ph of [.2,.8])for(const fn of [moveCrewSeat,movePillyCrewSeat]){
  const a={seat:{info:[1,1,ph,span],o:[3,4,5]},motion:{}};
  const p=fn(a,u,10);
  assert.equal(p.z,5);assert.equal(p.yaw,ph<.5?0:Math.PI);assert.equal(p.clip,'idle');
 }
});
