import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shipRailJump } from '../js/shipAccess.js';
import { jumpBody,newBody,stepBody } from '../js/onfoot/physics.js';
function fixture({stage='deck',blockedZ=null,atSea=false}={}){
 const D={atSea,frame:{y:0,scale:1},
   surface:{local:(x,z)=>[x,z],global:(x,y,z)=>[x,y,z],deck:{
     at(x,z){return Math.abs(x)<=2.7&&Math.abs(z)<=7.7&&(blockedZ===null||Math.abs(z-blockedZ)>.16)?{stage,y:3}:null;}}},
   mesh:{userData:{walkInfo:{overboard:{stern:-8,bow:8,sample:()=>({x:3,y:3.8})}}}}};
 const W={x:2.6,y:3,z:0,body:newBody(),camYaw:Math.PI/2,keys:{KeyW:true}};W.body.y=3;
 const deckAt=(x,z)=>x>=3.8&&x<=6&&Math.abs(z)<4?2.4:null;
 const world={deckAt,water:(x,z)=>deckAt(x,z)===null?0:null,ground:(x,z)=>deckAt(x,z)??-4,blocked:()=>false};
 return {D,W,world};
}
test('a normal movement-only step never opens a gap; explicit outward input determines the rail',()=>{
 const {D,W,world}=fixture();
 assert.ok(shipRailJump(D,W,world));
 assert.equal(shipRailJump(D,{...W,keys:{}},world),null);
 assert.ok(shipRailJump(D,{...W,keys:{}},world,{preview:true}));
 assert.equal(shipRailJump(D,{...W,keys:{KeyS:true}},world),null);
 assert.equal(shipRailJump(D,{...W,x:.2},world),null);
 assert.equal(shipRailJump(D,{...W,air:true},world),null);
 assert.equal(shipRailJump({...D,visit:{}},W,world),null);
 assert.equal(shipRailJump(...Object.values(fixture({stage:'room'}))),null);
});
test('uses actual rail clearance and grounded dock contact without changing jump physics elsewhere',()=>{
 const {D,W,world}=fixture(),J=shipRailJump(D,W,world);
 assert.equal(J.permits(3.2,0,2.85,0),false,'feet below rail cannot cross');
 assert.equal(J.permits(3.2,.8,2.85,.5),false,'cannot move through a rail outside the selected edge corridor');
 jumpBody(W.body,J.jumpHeight);
 const hybrid={ground:(x,z)=>J.outside(x,z)?world.ground(x,z):J.floor(x,z),
   water:(x,z)=>J.outside(x,z)?world.water(x,z):null};
 let x=W.x, peak=3, tick=0;
 while(W.body.air&&tick++<180){
   const nx=x+4.2/60;
   if(J.onDeck(nx,0)||J.permits(nx,0,x,0))x=nx;
   stepBody(W.body,hybrid,x,0,1/60,4.2);
   peak=Math.max(peak,W.body.y);
 }
 assert.ok(x>=3.8);assert.ok(peak>3.8);
 assert.equal(W.body.y,2.4);assert.equal(W.body.swim,false);assert.equal(W.body.ev,'land');
 assert.equal(J.permits(2.95,0,x,0),false,'cannot tunnel through the hull from the other side');
});
test('forecastle bow, stern and moving own ship authorize only real open-deck edges',()=>{
 for(const [stage,z,yaw] of [['forecastle',7.6,0],['quarter',-7.6,Math.PI]]){
   const {D,W,world}=fixture({stage});Object.assign(W,{x:0,z,camYaw:yaw});
   assert.ok(shipRailJump(D,W,world));
 }
 const {D,W,world}=fixture({atSea:true});
 assert.ok(shipRailJump(D,{...W,keys:{},joy:{x:0,y:-1,on:true}},world));
});

test('D-pad Right handles cast/reel; Square/X, Cross/A and R3 keep their actions', async()=>{
 const {padAction,resolve,BTN,padBrand,glyphFor}=await import('../js/gamepad.js');
 for(const [id,key] of [['DualSense','□'],['Xbox Wireless','X'],['Nintendo Pro Controller','Y']]){
   const brand=padBrand(id);
   assert.equal(glyphFor(brand,'X'),key);
   const ctx={fishing:true,fishingActive:true,overboard:true,prompt:[true,true],canCrouch:true};
   assert.equal(resolve(padAction('foot',BTN.A,{},ctx),ctx),'jump');
   assert.equal(resolve(padAction('foot',BTN.RIGHT,{},ctx),ctx),'fish');
   assert.equal(resolve(padAction('foot',BTN.X,{},ctx),ctx),'weapon');
   assert.equal(resolve(padAction('foot',BTN.Y,{},ctx),ctx),'promptA');
   assert.equal(resolve(padAction('foot',BTN.R3,{},ctx),ctx),'crouch');
   const ashore={...ctx,overboard:false,fishing:false,fishingActive:false};
   assert.equal(resolve(padAction('foot',BTN.X,{},ashore),ashore),'weapon');
   assert.equal(resolve(padAction('foot',BTN.Y,{},ashore),ashore),'promptA');
 }
});

test('ordinary deck jumps hold the real takeoff layer above cabin and lower deck',async()=>{
 const {mountDeckSurface}=await import('../js/dock/deckWalk.js');
 const start={x:0,y:2,z:2};
 const route={lower:{x:1,y:2,top:3,fromZ:-.2,toZ:-2,width:1},stand:start,door:{width:1,z:0},path:[start],upperWidth:4,sternZ:-7};
 const w={y:2},s=mountDeckSurface({captainRoute:route,walkInfo:{deckY:()=>2,half:()=>3,z1:7}},{x:0,y:0,z:0,yaw:0,scale:1},()=>w);
 assert.equal(s.ground(0,2),2);s.freezeJump(2);s.layer(3.1);w.y=3.1;
 assert.equal(s.ground(0,2),2);
 assert.equal(s.blocked(3.2,2),true);s.freezeJump(null);
});


test('a higher dock cannot snap the player upward after the rail is cleared',()=>{
 const {D,W,world}=fixture();
 const high={...world,deckAt:()=>4.6};
 const J=shipRailJump(D,W,high);assert.ok(J);
 W.body.y=4.19;assert.ok(W.body.y>3.8);assert.equal(J.permits(3.2,0,2.85,0),false);
 W.body.y=4.61;assert.equal(J.permits(3.2,0,2.85,0),true);
});


test('deck interaction never steals controller Cross; Triangle keeps the helm or spyglass action',async()=>{
 const {padAction,resolve,BTN}=await import('../js/gamepad.js');
 const ctx={deckMotion:true,prompt:[true,false],riding:false};
 assert.equal(resolve(padAction('foot',BTN.A,{},ctx),ctx),'jump');
 assert.equal(resolve(padAction('foot',BTN.Y,{},ctx),ctx),'promptA');
 const climbing={...ctx,deckMotion:false,riding:true};
 assert.equal(resolve(padAction('foot',BTN.Y,{},climbing),climbing),'zipTurn');
});

test('a deliberate aligned jump can start at walking or running pace through an open rope bay',()=>{
 const {D,W,world}=fixture();
 D.mesh.userData.walkInfo.boardingBay={rim:3.04,z:0,half:.54};
 W.x=1.00;W.speed=8.9;W.jumpQ=true;
 const J=shipRailJump(D,W,world);assert.ok(J);
 assert.equal(J.jumpHeight,1.1,'keeps normal opening jump height instead of boosting over a phantom rail');
 assert.equal(shipRailJump(D,{...W,z:.49},world),null,'adjacent closed rail has old takeoff window');
 assert.equal(shipRailJump(D,{...W,camYaw:Math.PI*.35},world),null,'diagonal path misses physical opening');
 assert.ok(shipRailJump(D,{...W,speed:4},world),'walking approach can jump out of the opening');
 assert.equal(shipRailJump(D,{...W,speed:4,keys:{}},world),null,'stationary input cannot open a path');
 W.body.y=3.2;assert.equal(J.permits(3.25,0,3.12,0),true,'feet above the open lip can cross without hitting an invisible rail');
 const solid=shipRailJump(D,W,{...world,blocked:(x)=>x>3.20});
 assert.equal(solid.permits(3.25,0,3.12,0),false,'real obstacle still blocks an early opening launch');
});

test('airborne stern jump crosses onto a physically present lower deck, never an interior',async()=>{
  const {newBody,jumpBody,stepBody}=await import('../js/onfoot/physics.js');
  const {mountDeckSurface}=await import('../js/dock/deckWalk.js');
  const route={lower:{x:1.6,y:2,top:3.25,fromZ:.9,toZ:-.6,width:1},stand:{x:0,y:3.25,z:-1},door:{width:1,z:.15},path:[{x:0,y:2,z:.2}],upperWidth:4,sternZ:-7};
  const frame={x:0,y:0,z:0,yaw:0,scale:1},body=newBody(),w={body,y:3.25},S=mountDeckSurface({captainRoute:route,walkInfo:{deckY:()=>2,half:()=>3,z1:9,base:[[.7,1.1,2.5,3]]}},frame,()=>w);
  body.y=3.25;
  S.freezeJump(body.y);
  assert.ok(S.blocked(0,.6,0,-.1),'lower deck not passable while standing');
  assert.ok(jumpBody(body,1));
  assert.equal(S.blocked(0,.6,0,-.1),false,'jump only: lower exposed deck');
  assert.equal(S.ground(0,.6),2);
  assert.equal(S.blocked(.9,2.6,0,2.6),true,'cannon/scenery collision');
  assert.equal(S.blocked(3.1,.6,2.6,.6),true,'off-hull no synthetic floor');
  assert.equal(S.blocked(0,0,0,.6),true,'no dropped access into cabin-only area');
  let event;
  for(let i=0;i<180&&body.air;i++)event=stepBody(body,S,0,.6,1/20);
  assert.equal(event,'land');assert.equal(body.y,2);
  w.y=2;S.freezeJump(null);
  assert.equal(S.blocked(0,.8,0,.6),false,'walking continues at the new level');
});
