import '../helpers/threeRegister.mjs';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';

const gradient={addColorStop(){}};
const ctx=new Proxy({}, {get:(_,k)=>k==='createLinearGradient'||k==='createRadialGradient'?()=>gradient:k==='getImageData'?()=>({data:new Uint8ClampedArray(64)}):k==='measureText'?()=>({width:4}):()=>{}});
globalThis.document={createElement:()=>({getContext:()=>ctx}),documentElement:{classList:{contains:()=>false,add(){},remove(){},toggle(){}}}};
globalThis.location={hostname:'127.0.0.1',search:'?coast=1',href:'http://127.0.0.1'};
globalThis.localStorage={getItem:()=>null};globalThis.addEventListener=()=>{};
globalThis.window=globalThis;globalThis.fetch=async()=>{throw Error('Local geometry fixture only.');};
globalThis.Image=class{set src(v){this.onerror?.();}};
const {KIT}=await import('../../js/shipKit.js');
KIT.ready=true;
const {compilePreview}=await import('../../js/upgradeVisuals.js');
const {pvpSkin}=await import('../../js/pvpSkins.js');
const {disposeShip}=await import('../../js/ships.js');
const {createWalker}=await import('../../js/onfoot/walker.js');
const {coastLayout}=await import('../../js/dock/layout.js');
const {createHarborDeckLookup}=await import('../../js/dock/world.js');
const {parkedPose}=await import('../../js/dock/parkPose.js');
const {boardReach}=await import('../../js/hullReach.js');
const {deckSurfaces,mountDeckSurface}=await import('../../js/dock/deckWalk.js');
const {makeBoarding,planShoreJump,shoreJumpContact,shoreHullSweep,shoreAirDeflection,shoreSweptLanding,shoreBoardPose,rebaseShoreContact,shipRailJump,beginDryPlankDraw,beginWetPlankDraw,plankExitDraw}=await import('../../js/shipAccess.js');
const {createShipSwimHull}=await import('../../js/dock/shipSwimHull.js');
const dock=readFileSync(new URL('../../js/dock/index.js',import.meta.url),'utf8');
const {deckCrewContacts}=await import('../../js/crew.js');
const mount=new Function('THREE','mountDeckSurface','walker','crewLodOf','docking','deckCrewContacts',
  dock.slice(dock.indexOf('  function accessFrame('),dock.indexOf('  function maintainPlank('))+';return accessFrame;');
const hooks=new Function('world','get','P','moored','shoreJumpContact','shoreHullSweep','shoreAirDeflection','shoreSweptLanding','createShipSwimHull',`let deckWalk=null,onFoot=true,shoreJump=null,ropeSwimGuard=null;
const walker={get w(){return get().w;},snapCam(){get().snapCam()}}; const currentBoarding=D=>!!D&&D===moored; const game={t:1000},lastHitT=-Infinity,HULL_COMBAT_LOCK_S=30;
const ctx={pvp:()=>null},ADM={},houses=null,shipHull=null;
`+dock.slice(dock.indexOf('  function shoreContact('),dock.indexOf('  walkWorld.climb=('))+
';return {world:walkWorld,updateHullContact,contact:shoreContactHit,armed:()=>shoreJump,arm:j=>shoreJump=j,setDeck:D=>{deckWalk=D;onFoot=!D;}};');

const layout=await coastLayout(),F=layout.FM, deckAt=createHarborDeckLookup(layout.decks);
const world={deckAt,ground:(x,z)=>Math.max(deckAt(x,z)??-Infinity,F.H(...layout.harborToFoot(x,z))),
  water:(x,z)=>deckAt(x,z)===null?F.waterAt(...layout.harborToFoot(x,z)):null,
  blocked:(x,z)=>F.hitCollider?.(...layout.harborToFoot(x,z))||false,camClamp:()=>{},layer:()=>{},stairContact:()=>false};
world.groundAtHeight=world.ground; world.waterAtHeight=world.water;
const flagMap=new T.Texture();
const group=new T.Group();


for(const quality of ['low','high'])for(const level of [0,1,2,3,4,5,6])
test('both outer plank corners permit an actual jump to dock, hull '+level+' '+quality,()=>{
 const mesh=compilePreview({hull:level,cannons:level,sails:level},{quality,flagMap,skin:pvpSkin('golden'),pvp:true});
 group.add(mesh);
 try{for(const [bid,sign] of [['B1',1],['B2',-1]]){
  const b=layout.berths.find(b=>b.id===bid),s={...parkedPose({mesh},b),mesh,alive:true};
  mesh.position.set(s.x,.14,s.z);mesh.rotation.y=s.yaw;mesh.updateMatrixWorld(true);
  let pilot;
  const D=mount(T,mountDeckSurface,{get w(){return pilot?.w;}},()=>null,{berth:b},deckCrewContacts)(s,false),S=D.surface;
  const P=mesh.userData.walkInfo.boardingBay.plank,dt=quality==='low'?1/30:1/60;
  let J;
  const seam=Object.create(world);
  seam.ground=(x,z)=>J?(J.outside(x,z)?world.ground(x,z):J.floor(x,z)):S.ground(x,z);
  seam.blocked=(x,z,px,pz)=>J&&pilot.w.body.air?(J.outside(x,z)||J.outside(px,pz)?!J.permits(x,z,px,pz):S.crewBlocked(x,z,px,pz)||(!J.onDeck(x,z)&&!J.permits(x,z,px,pz))):S.blocked(x,z,px,pz);
  seam.water=(x,z)=>J&&J.outside(x,z)?world.water(x,z):null;seam.layer=y=>S.layer(y);seam.stairContact=()=>false;seam.jumpHeight=()=>J?.jumpHeight;seam.jumpPace=()=>J?.jumpPace;
  pilot=createWalker({camera:new T.PerspectiveCamera(),canvas:{addEventListener(){}},world:seam,pirate:{object:new T.Group(),update(){}},low:quality==='low'});
  for(const edge of [-1,1]){
   J=null;
   const v=P.z+edge*(P.hw-.044),u=sign*(P.end-.16);
   const a=S.deck.layers(u,v).find(q=>q.stage==='plank');assert.ok(a,'solid rendered corner');
   const [x,y,z]=S.global(u,a.y,v);
   // Aim toward the pier with slight outward diagonal at the corner.
   const [gx,,gz]=S.global(u+sign*.9,a.y,v+edge*.22),yaw=Math.atan2(gx-x,gz-z);
   pilot.w.y=y;pilot.enter(x,z,yaw);const W=pilot.w; W.look=Infinity;W.keys.KeyW=true;
   J=shipRailJump(D,W,world);assert.ok(J,JSON.stringify({bid,sign,edge,level,u,v,P}));
   assert.ok(J.onDeck(x,z)&&!J.outside(x,z));
   pilot.jump();let frames=0;
   while(frames++<100){pilot.update(dt);J.crossed||=J.outside(W.x,W.z);if(!W.body.air)break;}
   const reach=Math.hypot(W.x-x,W.z-z);
   assert.ok(J.crossed&&!W.body.air&&reach>.45,JSON.stringify({bid,level,edge,reach,local:S.local(W.x,W.z),air:W.body.air,frames}));
   const ground=world.deckAt(W.x,W.z);
   assert.ok(Number.isFinite(ground)?!W.swim&&Math.abs(W.y-ground)<.08:W.swim||W.y>=world.ground(W.x,W.z)-.01,'real dock or water, not phantom ship floor');
   pilot.onKey({code:'KeyW'},false);
  }
 }}finally{disposeShip(mesh);mesh.removeFromParent()}
});
