import '../helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {readFileSync} from 'node:fs';
import {climb,ropeMouthReach,ropeContactHeld,canJumpOffRopeTop,ropeExitX,ROPE_BOTTOM_REACH,ROPE_EXIT_OFFSET} from '../../js/shipAccess.js';

function fit(side){
 const yaw=.83, c=Math.cos(yaw),s=Math.sin(yaw), frame={x:20,y:4,z:-12,yaw,scale:1.2};
 const local=(x,z)=>{const X=(x-frame.x)/frame.scale,Z=(z-frame.z)/frame.scale;return [X*c-Z*s,X*s+Z*c];};
 const global=(x,y,z)=>[frame.x+frame.scale*(x*c+z*s),frame.y+y*frame.scale,frame.z+frame.scale*(-x*s+z*c)];
 const D={frame,surface:{local,global,layer(){},deck:{at:()=>({stage:"deck",y:1})}},mesh:{userData:{walkInfo:{boardingBay:{half:.53,z:3}}}}};
 const L=new T.Vector3(side*2,1,3),R=new T.Vector3(side*2.55,1.05,3),rope={L,R,side};
 const W={keys:{},joy:{},look:0,camYaw:yaw+side*Math.PI/2,yaw:yaw+side*Math.PI/2};
 function place(x=L.x-.04*side,y=L.y,z=L.z){[W.x,W.y,W.z]=global(x,y,z);}place();
 return {D,W,rope,place};
}
test('forward mounts exactly through both rope openings, not from adjacent rail, cross-traffic, or a queued jump',()=>{
 for(const side of [-1,1]){
   const {D,W,rope,place}=fit(side);
   assert.equal(ropeMouthReach(D,W,rope),false,'neutral');W.keys.ArrowUp=true;
   assert.equal(ropeMouthReach(D,W,rope),true);W.keys={KeyS:true};assert.equal(ropeMouthReach(D,W,rope),false);
   assert.equal(ropeMouthReach(D,W,rope,{dpad:true}),true,'prospective D-pad up');
   W.keys={KeyW:true,ShiftLeft:true};
   assert.equal(ropeMouthReach(D,W,rope),false,'keyboard sprint must not commit');
   assert.equal(ropeMouthReach(D,W,rope,{dpad:true}),true,'explicit D-pad mount remains available');
   W.keys={KeyW:true,KeyA:true};
   assert.equal(ropeMouthReach(D,W,rope),false,'diagonal walking brush must not commit');
   W.keys={};W.joy={on:true,x:0,y:-1};
   assert.equal(ropeMouthReach(D,W,rope),false,'analog sprint must not commit');
   W.joy={on:true,x:.12,y:-.65};
   assert.equal(ropeMouthReach(D,W,rope),true,'walking stick with small lateral drift');
   W.joy={on:true,x:.40,y:-.52};
   assert.equal(ropeMouthReach(D,W,rope),false,'lateral stick must not commit');
   W.joy={};W.keys={KeyW:true};place(rope.L.x,rope.L.y,rope.L.z+.34);assert.equal(ropeMouthReach(D,W,rope),false,'adjacent rail');
   place(rope.L.x-side*.11);assert.equal(ropeMouthReach(D,W,rope),false,'no early grab before feet reach the lip');
   place(rope.L.x-side*.61);assert.equal(ropeMouthReach(D,W,rope),false,'not yet at lip');
   place();const yaw=W.camYaw;W.camYaw=D.frame.yaw;assert.equal(ropeMouthReach(D,W,rope),false,'parallel walking');
   W.camYaw=yaw;W.jumpQ=true;assert.equal(ropeMouthReach(D,W,rope),false,'forward plus jump is a jump');
   W.jumpQ=false;D.dockJump={};assert.equal(ropeMouthReach(D,W,rope),false,'active dock jump retains priority');
 }
});
test('rope route takes forward at either entry, holds released position, reverses with back and faces the hull',()=>{
 for(const side of [-1,1])for(const down of [true,false]){
   const {D,W,rope,place}=fit(side),p=new T.Group(),{L,R}=rope;
   const inner=-side*Math.PI/2, bottom=new T.Vector3(R.x,-2.5,R.z);
   if(!down){place(bottom.x,bottom.y,bottom.z);W.yaw=W.camYaw=D.frame.yaw+inner;}
   let aborted=0;climb(D,W,p,down?[L,R,bottom]:[R,L],inner,undefined,{manual:true,down,rope:true,faceCamera:true,abort:()=>aborted++});
   W.keys={KeyW:true};for(let n=0;n<55&&W.ride;n++)W.ride(1/60);
   assert.ok(W.ride);const hold=W.y,endYaw=D.frame.yaw+inner;
   assert.ok(Math.cos(W.yaw-endYaw)>.999);assert.ok(Math.cos(W.camYaw-endYaw)>.999);
   W.keys={};for(let n=0;n<12;n++)W.ride(1/60);assert.equal(W.y,hold);
   W.joy={x:0,y:1,on:true};for(let n=0;n<7;n++)W.ride(1/60);
   assert.ok(down?W.y>hold:W.y<hold);
   for(let n=0;n<120&&W.ride;n++)W.ride(1/60);
   assert.equal(aborted,1);assert.equal(W.ride,null);
 }
});

test('continuous lip contact, not a pass; a delayed jump wins only before rope descent commits',()=>{
 for(const side of [-1,1]){
  const {D,W,rope}=fit(side),p=new T.Group(),{L,R}=rope,B=new T.Vector3(R.x,-2.5,R.z);
  const xyz=[W.x,W.y,W.z],yaw=W.camYaw;W.body={y:W.y};W.keys.KeyW=true;
  for(let i=0;i<10;i++)assert.equal(ropeContactHeld(D,rope,1/60),false);
  ropeContactHeld(D,null,0);assert.equal(ropeContactHeld(D,rope,.08),false);
  assert.equal(ropeContactHeld(D,rope,.08),false);assert.equal(ropeContactHeld(D,rope,.03),true);
  climb(D,W,p,[L,R,B],-side*Math.PI/2,()=>{}, {manual:true,down:true,rope:true,faceCamera:true,jumpOffTop:true});
  for(let i=0;i<5;i++)W.ride(1/60);
  assert.ok(canJumpOffRopeTop(D,W));W.jumpQ=true;
  assert.ok(W.ride.jumpOffTop());assert.equal(W.ride,null);assert.equal(W.jumpQ,true);
  assert.deepEqual([W.x,W.y,W.z],xyz);assert.equal(W.body.y,W.y);assert.equal(W.camYaw,yaw);
  climb(D,W,p,[L,R,B],-side*Math.PI/2,()=>{}, {manual:true,down:true,rope:true,faceCamera:true,jumpOffTop:true});
  for(let i=0;i<19;i++)W.ride(1/60);
  assert.equal(canJumpOffRopeTop(D,W),false);assert.equal(W.ride.jumpOffTop(),false);
 }
});
test('neither the lower rope nor unrelated ladders can replant onto the deck',()=>{
 const {D,W,rope}=fit(1);
 climb(D,W,new T.Group(),[rope.R,rope.L],0,()=>{}, {manual:true,down:false,rope:true,jumpOffTop:true});
 assert.equal(canJumpOffRopeTop(D,W),false);
 D.climbOff();
 climb(D,W,new T.Group(),[rope.R,rope.L],0,()=>{}, {manual:true,down:true,rope:false,jumpOffTop:true});
 assert.equal(canJumpOffRopeTop(D,W),false);
});

test('short step-off on both ropes with real wider dry landing kept when necessary',()=>{
 for(const side of [-1,1]){
  const {D,rope}=fit(side);
  const [sx,,sz]=D.surface.global(rope.R.x+side*.16,0,rope.R.z);
  const [wx,,wz]=D.surface.global(rope.R.x+side*.27,0,rope.R.z);
  const near=(x,z,a,b)=>Math.hypot(x-a,z-b)<1e-6;
  assert.equal(ROPE_BOTTOM_REACH,.68);assert.equal(ROPE_EXIT_OFFSET,.16);
  assert.equal(ropeExitX(D,rope,{deckAt:()=>null}),rope.R.x+side*.16);
  assert.equal(ropeExitX(D,rope,{deckAt:(x,z)=>near(x,z,wx,wz)?1.5:null}),rope.R.x+side*.27);
  assert.equal(ropeExitX(D,rope,{deckAt:()=>1.5}),rope.R.x+side*.16);
  assert.equal(ropeExitX(D,rope,{deckAt:()=>1.5,blocked:(x,z)=>near(x,z,sx,sz)}),rope.R.x+side*.27);
 }
});

test('ship side recovery completes automatically from both sides and Jump cancels an active recovery',()=>{
 for(const side of [-1,1]){
   const {D,W,rope,place}=fit(side),actor={userData:{}};
   place(rope.R.x+side*.18,-1,rope.R.z);
   let complete=0,cancel=0;
   const points=[{x:rope.R.x+side*.10,y:-.9,z:rope.R.z},rope.R,rope.L];
   climb(D,W,actor,points,-side*Math.PI/2,()=>complete++,{manual:true,automaticUp:true,rope:true,abort:()=>cancel++});
   W.keys={};
   for(let i=0;i<180&&W.ride;i++)W.ride(1/30);
   assert.equal(complete,1);assert.equal(cancel,0);assert.equal(W.ride,null);
   const end=D.surface.global(rope.L.x,rope.L.y,rope.L.z);
   assert.deepEqual([W.x,W.y,W.z],end);
   place(rope.R.x+side*.18,-1,rope.R.z);
   climb(D,W,actor,points,-side*Math.PI/2,()=>complete++,{manual:true,automaticUp:true,rope:true,abort:()=>cancel++});
   W.ride(1/30);W.jumpQ=true;assert.equal(W.ride(1/30),'done');
   assert.equal(complete,1);assert.equal(cancel,1);assert.equal(W.ride,null);
 }
 const src=readFileSync(new URL('../../js/dock/index.js',import.meta.url),'utf8');
 assert.doesNotMatch(src,/ropeFromAbove|descendShipLadder/);
 assert.match(src,/manual:true,automaticUp:true,rope:true/);
 assert.match(src,/W\.jumpQ&&W\.ride\?\.cancelUpRecovery\?\.\(\)/);
 assert.match(src,/const J=W.jumpQ&&canExit&&shipRailJump/);
});
