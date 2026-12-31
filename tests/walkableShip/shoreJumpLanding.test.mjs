import '../helpers/threeRegister.mjs';
import {readFileSync} from 'node:fs';
const T=await import('three');
const gradient={addColorStop(){}};
const ctx=new Proxy({}, {get:(_,k)=>k==='createLinearGradient'||k==='createRadialGradient'?()=>gradient:k==='getImageData'?()=>({data:new Uint8ClampedArray(64)}):k==='measureText'?()=>({width:4}):()=>{}});
globalThis.document={createElement:()=>({getContext:()=>ctx}),documentElement:{classList:{add(){},contains:()=>false}},getElementById:()=>null};
globalThis.location={hostname:'127.0.0.1',search:'',href:'http://127.0.0.1'};
globalThis.localStorage={getItem:()=>null};globalThis.addEventListener=()=>{};
globalThis.window=globalThis;globalThis.fetch=async()=>{throw Error('Local geometry fixture only.');};
globalThis.Image=class{set src(v){this.onerror?.();}};
const {KIT}=await import('../../js/shipKit.js');
KIT.ready=true;
const {compilePreview,TRAITS}=await import('../../js/upgradeVisuals.js');
const {pvpSkin}=await import('../../js/pvpSkins.js');
const {disposeShip}=await import('../../js/ships.js');
const {mountDeckSurface}=await import('../../js/dock/deckWalk.js');
const {createWalker}=await import('../../js/onfoot/walker.js');
const {deckCrewContacts,crewLodOf}=await import('../../js/crew.js');
const {parkedPose}=await import('../../js/dock/parkPose.js');
const {harborParts}=await import('../../js/island/plazaTown.js');
const access=await import('../../js/shipAccess.js');
const {createShipSwimHull}=await import('../../js/dock/shipSwimHull.js');
const {createHarborDeckLookup}=await import('../../js/dock/world.js');
const dockSource=readFileSync(new URL('../../js/dock/index.js',import.meta.url),'utf8').replaceAll('\r','');
const slice=(a,b)=>{let l=dockSource.indexOf(a),r=dockSource.indexOf(b,l+1);if(l<0||r<0)throw Error(a+'...'+b);return dockSource.slice(l,r)};
const mountFrame=new Function('THREE','mountDeckSurface','walker','crewLodOf','docking','deckCrewContacts',
  slice('  function accessFrame(','  function maintainPlank(')+';return accessFrame;');
const coast=await import('../../js/island/coast.js');
const {moveDir}=await import('../../js/dock/ladders.js');
const parts=harborParts((x,z)=>coast.toHarbor(...coast.t2w(x,z)),coast.t2wYaw);
const deckAt=createHarborDeckLookup(parts.decks,()=>null);
function setup(level=0,bi=0,quality='low',skin='classic'){
 const levels={hull:level,cannons:level,sails:level,range:2};
 const mesh=compilePreview(levels,{quality,flagMap:new T.Texture(),skin:pvpSkin(skin),pvp:true});
 new T.Group().add(mesh);
 const b=parts.berths[bi],s={mesh,alive:true,speed:0};
 Object.assign(s,parkedPose(s,b));mesh.position.set(s.x,0,s.z);mesh.rotation.y=s.yaw;mesh.updateMatrixWorld(true);
 let walker;
 const proxy={get w(){return walker?.w;}};
 const D=mountFrame(T,mountDeckSurface,proxy,crewLodOf,{berth:b},deckCrewContacts)(s,false);
 const S=D.surface,U=mesh.userData.walkInfo,R=U.overboard,B=U.boardingBay;
 const [u0]=S.local(b.edge.x,b.edge.z),side=Math.sign(u0);
 return {mesh,s,b,D,S,U,R,B,u0,side,proxy,setWalker:w=>walker=w};
}
import {test} from 'node:test';
import assert from 'node:assert/strict';

// Run the real dock dispatch, hull sweep, walker and landing transition.
// Only the surrounding scenery, UI, network and unrelated systems are stubbed.
const buildWorld=new Function('world','walker','moored','access','createShipSwimHull','s','camera','moveDir',`
 const {shoreJumpContact,shoreHullSweep,shoreAirDeflection,shoreSweptLanding,updateShoreJump,rebaseShoreContact,shoreBoardReach}=access;
 const on=true,game={state:"playing"};
 const ADM={},ctx={pvp:()=>null},P=()=>s,shipHull=null,houses=null,zip=null,ladders=null,crewF=null;
 const anyModalOpen=()=>false,coastContacts={blocked:()=>false},canoe=null,mm=null,petF=null,pillyF=null;
 const showFreeSwim=()=>{},replenishOwnCrew=()=>{},setActs=()=>{};
 let onFoot=true,deckWalk=null,shoreJump=null,viewBoard=null,deckReturn=false;
 const currentBoarding=D=>!!D&&D===moored;
 `+slice('  let ropeSwimGuard=null;', '  let canDeepDive=')+`
 return {world:walkWorld,aboard:()=>deckWalk,update(){
   const W=walker.w;
   shoreJump=updateShoreJump(shoreJump,moored,W,world,W.jumpQ?moveDir(W):null);
   updateHullContact();
 },finish(){
 `+slice('      if(shoreJump){\n        const W=walker.w,D=shoreJump.D;', '      if((moored?.bridge||guestApproach?.bridge)&&!walker.w.air){stepOn')+`
 }};
`);
function jump(A,v,{dt=1/60,sprint=false,back=.46,angle=0,stop=-Infinity,roll=0,stick=false,runUp=false}={}){
 const {s,D,S,u0,side,proxy,setWalker}=A;
 const world={deckAt,ground:(x,z)=>deckAt(x,z)??-8,water:(x,z)=>deckAt(x,z)==null?0:null,
   blocked:()=>false,layer(){},stairContact:()=>false,stand:(x,z)=>deckAt(x,z)??-.7};
 const camera=new T.PerspectiveCamera(),a=buildWorld(world,proxy,D,access,createShipSwimHull,s,camera,moveDir);
 const walker=createWalker({camera,canvas:{addEventListener(){}},world:a.world,
   pirate:{object:new T.Group(),update(){}},low:dt>=1/30});
 setWalker(walker);
 const W=walker.w,[wx,,wz]=S.global(u0+side*back/D.frame.scale,0,v);
 const yaw=s.yaw-side*Math.PI/2+angle;
 assert.ok(Number.isFinite(deckAt(wx,wz)),'launch on actual jetty');
 const origin=D.deckFrame.position.y;
 try{
   walker.enter(wx,wz,yaw);W.look=Infinity;
   if(stick)Object.assign(W.joy,{on:true,x:0,y:-1});
   else walker.onKey({code:'KeyW'},true);
   if(sprint)walker.onKey({code:'ShiftLeft'},true);
   if(runUp){
     for(let i=0;i<60&&side*(S.local(W.x,W.z)[0]-u0)*D.frame.scale>1.4;i++)walker.update(dt);
     assert.ok(Number.isFinite(deckAt(W.x,W.z))&&W.speed>9,'running on timber before takeoff');
   }
   walker.jump();
   for(let i=0;i<160;i++){
     if(roll){
       D.deckFrame.rotation.z=roll*Math.sin(i*dt*2);
       D.deckFrame.position.y=origin+.12*Math.sin(i*dt*2.3);
     }
     a.update();walker.update(dt);
     if(side*S.local(W.x,W.z)[0]<stop){W.joy.on=false;walker.onKey({code:'KeyW'},false);}
     if(W.body.air)continue;
     const touch=new T.Vector3(W.x,W.y,W.z);
     a.finish();
     if(!a.aboard())return W.swim?'water':'shore';
     assert.equal(a.aboard(),D);
     assert.equal(W.jumps,1);
     const [x,z]=S.local(W.x,W.z),y=(W.y-D.frame.y)/D.frame.scaleY;
     const hit=S.deck.at(x,z,y);
     assert.ok(hit&&Math.abs(hit.y-y)<.003,'real supported landing');
     const actual=D.deckFrame.localToWorld(new T.Vector3(x,y,z));
     assert.ok(actual.distanceTo(touch)<.005,'no position snap on handoff');
     W.joy.on=false;walker.onKey({code:'KeyW'},false);
     for(let n=0;n<6;n++)walker.update(dt);
     assert.ok(!W.body.air&&!W.swim&&Math.abs(W.body.y-(D.frame.y+hit.y*D.frame.scaleY))<.01,'still on deck');
     return hit.stage;
   }
   assert.fail('jump did not resolve');
 }finally{D.deckFrame.rotation.z=0;D.deckFrame.position.y=origin;D.deckFrame.updateWorldMatrix(true,false);walker.exit();}
}

for(const [berth,quality] of [[0,'low'],[5,'high']]){
 test('Sloop side jumps, '+quality+' / '+parts.berths[berth].id,()=>{
   const A=setup(0,berth,quality),{mesh,B,side}=A;
   try{
     const guns=mesh.userData.gunSlots.filter(g=>g.sx===side);
     assert.equal(guns.length,3);
     for(const g of guns)assert.ok(Math.abs(g.z-B.z)>B.half);
     for(const fps of [20,30,60,120]){
       const dt=1/fps;
       for(const v of [-2.15,...guns.map(g=>g.z),-.26,.91,5.55,6.18]){
         for(const roll of [-.035,0,.035])for(const sprint of [false,true]){
           const stage=jump(A,v,{dt,sprint,roll});
           // Past the mast a held sprint can reach the far plank.
           assert.ok(stage==='deck'||(v===5.55&&sprint&&stage==='plank'),JSON.stringify({stage,v,fps,roll,sprint}));
         }
       }
       for(const angle of [-.15,.15]){
         assert.equal(jump(A,guns[1].z,{dt,angle,roll:.035,stick:true}),'deck','angled analog approach');
       }
       assert.equal(jump(A,guns[1].z,{dt,back:4,runUp:true,sprint:true}),'deck','full run-up');
       assert.equal(jump(A,B.z,{dt}),'deck','ladder opening');
       assert.equal(jump(A,B.plank.z,{dt,stop:3.25}),'plank','plank nose');
       assert.equal(jump(A,B.plank.z,{dt,angle:.15*side,sprint:true}),'deck','diagonal across plank to rail');
     }
     assert.equal(jump(A,guns[1].z,{stop:1.98}),'water','cannot stand in a cannon');
     assert.equal(jump(A,-6.8,{sprint:true}),'water','high stern rail stays solid');
     assert.equal(jump(A,guns[1].z,{back:2}),'water','misses still fall');
     if(!berth)assert.equal(jump(A,7.85),'forecastle','raised bow catches from above');
   }finally{disposeShip(mesh);}
 });
}
for(let tier=1;tier<=6;tier++)test(TRAITS.hull[tier].name+' running jump past a gun',()=>{
 const A=setup(tier,tier%2,'low');
 try{
   const g=A.mesh.userData.gunSlots.find(g=>g.sx===A.side);
   assert.equal(jump(A,g.z,{sprint:true}),'deck');
 }finally{disposeShip(A.mesh);}
});
test('Sloop before optional ship art finishes loading',()=>{
 KIT.ready=false;
 try{
   const A=setup();
   try{
     assert.ok(A.R.apertureOnly);
     assert.equal(jump(A,A.mesh.userData.gunSlots[0].z),'deck');
   }finally{disposeShip(A.mesh);}
 }finally{KIT.ready=true;}
});
test('low contacts, masts, cabins and guest protections',()=>{
 const A=setup(),{mesh,D,S,U,R,side}=A;
 try{
   const pose=access.shoreBoardPose(D),g=mesh.userData.gunSlots.find(g=>g.sx===side);
   const rail=R.sample(g.z),top=g.y+U.gunHeight;
   const sweep=(from,to,feet,v=g.z,clear=false)=>{
     const [px,y,pz]=S.global(from,feet,v),[x,,z]=S.global(to,feet,v);
     return access.shoreHullSweep(D,{body:{air:true,y}},x,z,px,pz,{side,railCleared:clear},pose);
   };
   assert.equal(sweep(rail.x+.3,1.9,rail.y-.2).blocked,true,'rail');
   assert.equal(sweep(1.99,1.85,top-.05,g.z,true).blocked,true,'breech');
   assert.equal(sweep(rail.x+.3,1.85,rail.y+.5).blocked,false,'clear above both');
   assert.equal(S.deck.layers(1.85,g.z).some(f=>f.stage==='deck'),false,'no gun floor');
   assert.equal(sweep(1,.15,6,U.lookoutClearance.z,true).blocked,true,'mast');
   const r=S.deck.route,v=r.lower.toZ-.4;
   const [x,y,z]=S.global(.15,r.lower.top+.1,v);
   const W={x,z,body:{y,air:true,vy:-1}};
   assert.equal(access.shoreJumpContact(D,W,x,z,{side,railCleared:true},pose)?.stage,'quarter');
   W.body.y=y-1;
   assert.equal(access.shoreJumpContact(D,W,x,z,{side,railCleared:true},pose),null,'no cabin through roof');
   W.jumpQ=true;W.body.air=false;
   for(const flags of [{visit:true},{atSea:true}])
     assert.equal(access.updateShoreJump(null,{...D,...flags},W,{deckAt:()=>y},[-1,0]),null);
   W.body.swim=true;
   assert.equal(access.updateShoreJump(null,D,W,{deckAt:()=>y},[-1,0]),null);
 }finally{disposeShip(mesh);}
});
