import '../helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {climb,ropeMouthReach} from '../../js/shipAccess.js';

function fit(side){
 const yaw=.83, c=Math.cos(yaw),s=Math.sin(yaw), frame={x:20,y:4,z:-12,yaw,scale:1.2};
 const local=(x,z)=>{const X=(x-frame.x)/frame.scale,Z=(z-frame.z)/frame.scale;return [X*c-Z*s,X*s+Z*c];};
 const global=(x,y,z)=>[frame.x+frame.scale*(x*c+z*s),frame.y+y*frame.scale,frame.z+frame.scale*(-x*s+z*c)];
 const D={frame,surface:{local,global,layer(){}},mesh:{userData:{walkInfo:{boardingBay:{half:.53,z:3}}}}};
 const L=new T.Vector3(side*2,1,3),R=new T.Vector3(side*2.55,1.05,3),rope={L,R,side};
 const W={keys:{},joy:{},look:0,camYaw:yaw+side*Math.PI/2,yaw:yaw+side*Math.PI/2};
 function place(x=L.x-.11*side,y=L.y,z=L.z){[W.x,W.y,W.z]=global(x,y,z);}place();
 return {D,W,rope,place};
}
test('forward mounts exactly through both rope openings, not from adjacent rail, cross-traffic, or a queued jump',()=>{
 for(const side of [-1,1]){
   const {D,W,rope,place}=fit(side);
   assert.equal(ropeMouthReach(D,W,rope),false,'neutral');W.keys.ArrowUp=true;
   assert.equal(ropeMouthReach(D,W,rope),true);W.keys={KeyS:true};assert.equal(ropeMouthReach(D,W,rope),false);
   assert.equal(ropeMouthReach(D,W,rope,{dpad:true}),true,'prospective D-pad up');
   W.keys={KeyW:true};place(rope.L.x,rope.L.y,rope.L.z+.34);assert.equal(ropeMouthReach(D,W,rope),false,'adjacent rail');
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
