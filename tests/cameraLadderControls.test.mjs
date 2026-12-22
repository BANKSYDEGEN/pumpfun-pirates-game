import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {ladderDrive,ladderGrab,ladderLook,LADDER_SLIDE_RATE} from '../js/ladderMotion.js';
import {createLadders} from '../js/dock/ladders.js';
import {climb} from '../js/shipAccess.js';
import {mountDeckSurface} from '../js/dock/deckWalk.js';
import {lookoutRoute} from '../js/lookoutRoute.js';

test('neutral camera does not change old shaft or descent controls; keyboard and analog pitch share one remap',()=>{
 for(const [kind,joy] of [['keyboard',null],['pad',{on:true,x:0,y:-.8}],['touch',{on:true,x:0,y:-.8}]]){
  const analog=kind!=='keyboard';
  const w={keys:analog?{}:{KeyW:true},joy:joy||{on:false},pitch:.28};
  const a=analog?.8:1, drive=ladderDrive();
  assert.equal(ladderLook(w),0);
  assert.equal(drive(w,true),a);
  w.eyeView=true;assert.equal(drive(w,true),a);
  w.pitch=.52; assert.equal(drive(w,false),-a);
  assert.equal(drive(w,true),-a*LADDER_SLIDE_RATE);
  w.pitch=.39; assert.equal(drive(w,true),-a,'small drift through deadband does not change rung direction while holding');
  w.pitch=-.24;assert.equal(drive(w,true),a);
  w.pitch=.70;if(analog)joy.y=.75;else w.keys={KeyS:true};
  assert.equal(drive(w,true),analog?-.75:-1);
  w.pitch=.28;if(analog){joy.y=0;joy.x=.9}else w.keys={KeyA:true};
  assert.equal(drive(w,true),0);
  if(analog){joy.x=0;joy.y=-.8}else w.keys={KeyW:true};
  assert.equal(drive(w,true),a,'new press from ordinary camera climbs normally after any completed hold');
 }
 const oldDownRope=ladderDrive({direction:-1,forward:-1});
 assert.equal(oldDownRope({keys:{KeyW:true},pitch:.28},true),1);
 assert.equal(oldDownRope({keys:{KeyS:true},pitch:.28},true),-1);
 assert.equal(oldDownRope({keys:{KeyW:true},pitch:.85},true),LADDER_SLIDE_RATE);
 assert.equal(oldDownRope({keys:{KeyW:true},pitch:-.25},true),-1);
});
test('downward pitch is not an unprompted grab, cannot grab a distant hatch, and never remaps immersive pull',()=>{
 const w={x:0,z:0,camYaw:0,keys:{},pitch:.68};
 assert.equal(ladderGrab(w,0,.4,.7,true),false);
 w.keys.KeyW=true;
 assert.equal(ladderGrab(w,0,.4,.7,true),true);
 assert.equal(ladderGrab(w,.6,0,.7,true),false);
 assert.equal(ladderGrab(w,0,.92,.7,true),false);
 w.eyeRay={immersive:true};w.eyeView=true;const drive=ladderDrive();
 assert.equal(ladderLook(w),0);
 assert.equal(drive(w,true),1);
 w.keys={};w.ridePose='ladder';w.xrClimb=.56;
 assert.equal(drive(w,true),.56);
 assert.equal(ladderDrive({direction:-1,trackedDirection:-1})(w,true),.56);
});
test('actual jetty ride with Down-looking Forward stays mounted, slides, can reverse with gaze, and safely enters water',()=>{
 const world={blocked:()=>false,ground:(x,z)=>z<0?4:-2,water:()=>0};
 const L={id:'mockJetty',rung:[0,0],land:[0,-.5],out:[0,1],frame:'harbor',yTop:4,climbable:true};
 const w={x:0,y:4,z:-.5,camYaw:0,pitch:.28,keys:{},ride:null,active:true,body:{},joy:{on:false}};
 const p={object:{userData:{swimK:.31}}};
 const live=createLadders({world,layout:{CO:{},decks:[],east:{ladders:[L]},footToHarbor:(x,z)=>[x,z]},walker:{w},pirate:p});
 const spin=n=>{for(let i=0;i<n&&w.ride;i++)w.ride(1/60);};
 live.tick(1/60);assert.equal(w.ride,null);
 w.keys={KeyW:true};live.tick(1/60);assert.ok(w.ride?.manualLadder);
 spin(90);assert.ok(Math.abs(w.y-4.05)<.01,'default camera seats on the upper rung');
 w.pitch=.8;spin(44);assert.ok(w.y<3&&w.y>0);
 const mid=w.y;w.keys={};spin(20);assert.equal(w.y,mid);
 w.pitch=-.24;w.keys={KeyW:true};spin(10);assert(w.y>mid);
 w.pitch=.85;spin(250);
 assert.equal(w.ride,null);assert.equal(w.ridePose,null);assert.ok(w.y<1&&world.water(w.x,w.z)!==null);
 assert.deepEqual(p.object.userData,{swimK:.31});
});
test('ship exterior rope slide remains bounded, pauses cleanly, reverses with a look up and preserves jump-off',()=>{
 const w={x:0,y:3,z:0,pitch:.61,keys:{KeyW:true},body:{}},o={userData:{}};
 const surface={local:(x,z)=>[x,z],global:(x,y,z)=>[x,y,z],layer(){},deck:{at:()=>({stage:'deck',y:3})}};
 const D={frame:{x:0,y:0,z:0,yaw:0,scale:1},surface};
 let done=0;const attach=()=>climb(D,w,o,[new Vector3(0,3,.2),new Vector3(0,0,.2)],0,()=>done++,{manual:true,down:true,rope:true,jumpOffTop:true});
 attach();assert(w.ride.canJumpOffTop());assert(w.ride.jumpOffTop());assert.equal(w.ride,null);assert.equal(w.y,3);assert.equal(w.jumpQ,true);
 attach();advance(w,25);const lower=w.y;assert.ok(lower<2.2&&w.ride);
 w.keys={};advance(w,12);assert.equal(w.y,lower);
 w.keys={KeyW:true};w.pitch=-.3;advance(w,9);assert(w.y>lower);
 w.pitch=.66;advance(w,220);assert.equal(done,1);assert.ok(Math.abs(w.y)<.001);assert.deepEqual(o.userData,{});
});
test('lookout route respects first-person and analog camera direction and cannot regrab after a slide',()=>{
 const L=lookoutRoute({mast:4,floor:0,top:10,tower:true,scope:true});
 const [a,,c]=L.path,w={body:{},pitch:.73,eyeView:true,keys:{},joy:{on:true,x:0,y:-.7}},p={userData:{}};
 const meta={captainRoute:{lower:{},path:[a],stand:a,door:{width:2,z:-5}},walkInfo:{deckY:()=>0,half:()=>3},lookoutRoute:L};
 const S=mountDeckSurface(meta,{x:9,y:3,z:6,yaw:.72,scale:1.2},()=>w);
 [w.x,w.y,w.z]=S.global(c.x,c.y,c.z+.17);w.camYaw=.72+Math.PI;
 assert(S.lookoutCanMount(w,true));assert(S.lookoutRide(w,p,true,true));advance(w,135);
 const down=w.y;assert(down<14.5&&w.ride);
 w.pitch=-.24;advance(w,15);assert(w.y>down);
 w.pitch=.72;advance(w,650);assert.equal(w.ride,null);assert.equal(w.y,3);
 assert.equal(S.lookoutCanMount(w,false),false);assert.equal(p.userData.ladderStep,undefined);
});
function advance(w,n){for(let i=0;i<n&&w.ride;i++)w.ride(1/60);}
