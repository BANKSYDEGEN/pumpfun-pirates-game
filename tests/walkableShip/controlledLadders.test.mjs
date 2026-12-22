import '../helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {ladderAxis,ladderGrab} from '../../js/ladderMotion.js';
import {climb} from '../../js/shipAccess.js';
import {mountDeckSurface} from '../../js/dock/deckWalk.js';
import {lookoutRoute} from '../../js/lookoutRoute.js';

test('ship ladders require nearby directional intent; keyboard, controller and touch use the same axis',()=>{
 const w={x:0,z:0,camYaw:0,keys:{},joy:{on:false}};
 assert.equal(ladderGrab(w,0,.4,.7),false);
 w.keys.KeyW=true;
 assert.equal(ladderAxis(w),1);assert.equal(ladderGrab(w,0,.4,.7),true);
 assert.equal(ladderGrab(w,.4,0,.7),false);assert.equal(ladderGrab(w,0,1,.7),false);
 assert.equal(ladderGrab(w,0,.4,.7,true),false);
 w.keys.KeyW=false;w.keys.KeyS=true;
 assert.equal(ladderAxis(w),-1);assert.equal(ladderGrab(w,0,.4,.7,true),true);
 w.joy={on:true,x:0,y:-.5};assert.equal(ladderAxis(w),.5);
 w.joy.y=.5;assert.equal(ladderAxis(w),-.5);
});
function advance(w,n){for(let i=0;i<n&&w.ride;i++)w.ride(1/60);}
test('ship side/hold path pauses on released input, reverses smoothly, and restores pose at either end',()=>{
 const w={x:0,y:3,z:0,keys:{KeyS:true},joy:{on:false}},p={userData:{}};
 const s={local:(x,z)=>[x,z],global:(x,y,z)=>[x,y,z],layer(){}};
 const D={surface:s,frame:{x:0,y:0,z:0,yaw:0,scale:1}},down=new T.Vector3(0,.2,0);
 let done=0,aborted=0;
 climb(D,w,p,[down],0,()=>done++,{manual:true,down:true,abort:()=>aborted++});
 advance(w,42);const y=w.y;assert.ok(y<3&&y>.2);
 const rung=p.userData.ladderStep;
 w.keys.KeyS=false;advance(w,30);assert.equal(w.y,y);assert.equal(p.userData.ladderStep,rung);
 w.joy={on:true,x:0,y:-.75};advance(w,18);assert.ok(w.y>y);assert.ok(p.userData.ladderStep>rung);
 advance(w,100);assert.equal(aborted,1);assert.equal(done,0);assert.equal(w.y,3);
 assert.equal(w.ride,null);assert.deepEqual(p.userData,{});
 w.joy.y=.8;climb(D,w,p,[down],0,()=>done++,{manual:true,down:true});
 advance(w,180);assert.equal(done,1);assert.ok(Math.abs(w.y-.2)<1e-9);
});
test('lookout ladder climbs on Up, holds a rung with no input, then reverses immediately on Down',()=>{
 const L=lookoutRoute({mast:0,floor:0,top:10}),a=L.path[0];
 const w={...a,body:{},joy:{on:false},keys:{ArrowUp:true}},p={userData:{swimK:.13}};
 const meta={captainRoute:{lower:{},path:[a],stand:a,door:{width:2,z:-5}},walkInfo:{deckY:()=>0,half:()=>3},lookoutRoute:L};
 const S=mountDeckSurface(meta,{x:0,y:0,z:0,yaw:0},()=>w);
 assert.ok(S.lookoutRide(w,p,false,true));advance(w,70);const y=w.y;assert.ok(y>0);
 const rung=p.userData.ladderStep,over=p.userData.ladderOver;
 w.keys.ArrowUp=false;advance(w,50);assert.equal(w.y,y);
 assert.equal(p.userData.ladderStep,rung);assert.equal(p.userData.ladderOver,over);
 w.keys.ArrowDown=true;advance(w,20);assert.ok(w.y<y);
 advance(w,90);assert.equal(w.ride,null);assert.equal(w.y,a.y);assert.deepEqual(p.userData,{swimK:.13});
});

test('collision follows both hull-width stair wings and stops at their actual rail-edge clearance',()=>{
 const r={lower:{x:1.43,width:1.24,y:1,top:3,fromZ:1,toZ:-1,count:9,stairBounds:z=>[.81,2.75+z*.18]},
   path:[{x:0,y:1,z:1.8}],stand:{x:0,y:3,z:-2},door:{width:1.28,z:.9,y:1,closed:true},
   helm:{x:0,y:3,z:-3},sternZ:-5,upperWidth:4.46,room:{half:2.75}};
 const surface=mountDeckSurface({captainRoute:r,walkInfo:{deckY:()=>1,half:()=>3,z1:8}},{x:0,y:0,z:0,yaw:0,scale:1},()=>({y:2}));
 const S=surface.deck;
 for(const sign of [-1,1]){
  for(const z of [-.75,0,.75]){
   const [,out]=r.lower.stairBounds(z);
   assert.ok(S.layers(sign*(out-.21),z).some(q=>q.stage==='stairs'));
   assert.ok(!S.layers(sign*(out-.04),z).some(q=>q.stage==='stairs'));
  }
  assert.ok(S.layers(sign*2.38,-1.15).some(q=>q.stage==='quarter'),'landing extends beyond the narrower helm platform');
 }
});

test('lookout descent starts only on a deliberate forward approach to the opening, reverses, and cannot immediately regrab at bottom',()=>{
 for(const source of ['keyboard','stick']){
  for(const scale of [.72,1,1.38]){
   const L=lookoutRoute({mast:4,floor:1,top:13,tower:true,scope:true}),a=L.path[0],p={userData:{}};
   const yaw=.73,frame={x:60,y:2,z:-20,yaw,scale},w={body:{},keys:{},joy:{on:false}};
   const meta={captainRoute:{lower:{},path:[a],stand:a,door:{width:2,z:-5}},walkInfo:{deckY:()=>1,half:()=>3},lookoutRoute:L};
   const S=mountDeckSurface(meta,frame,()=>w);
   const put=(x,z,facing)=>{[w.x,w.y,w.z]=S.global(x,L.top,z);w.camYaw=yaw+facing;};
   const move=(v,side=0)=>{
    w.keys={};w.joy={on:false};if(source==='stick'){w.joy={on:true,y:-v,x:side};return;}
    w.keys={KeyW:v>0,KeyS:v<0,KeyD:side>0,KeyA:side<0};
   };
   move(1);put(...[L.station.x,L.station.z],Math.PI);assert.equal(S.lookoutCanMount(w,true),false,'no station capture');
   put(0,L.mast+.54,Math.PI);assert.equal(S.lookoutCanMount(w,true),false,'not yet at opening');
   put(.54,L.mast,Math.PI);assert.equal(S.lookoutCanMount(w,true),false,'outside opening rail');
   put(0,L.mast+.05,0);assert.equal(S.lookoutCanMount(w,true),false,'facing away');
   put(0,L.mast+.05,Math.PI);move(0);assert.equal(S.lookoutCanMount(w,true),false,'idle');
   move(0,1);assert.equal(S.lookoutCanMount(w,true),false,'strafe');
   move(-1);assert.equal(S.lookoutCanMount(w,true),false,'backwards does not capture');
   move(.65);assert.equal(S.lookoutCanMount(w,true),true);
   assert.ok(S.lookoutRide(w,p,true,true));advance(w,125);const y=w.y,rung=p.userData.ladderStep;
   assert.ok(y<S.global(0,L.top,0)[1]);assert.ok(rung>0&&w.ride);
   move(0);advance(w,32);assert.equal(w.y,y);assert.equal(p.userData.ladderStep,rung);
   move(-1);advance(w,20);assert.ok(w.y>y);assert.ok(p.userData.ladderStep>rung);
   move(1);advance(w,950);assert.equal(w.ride,null);assert.equal(w.y,S.global(a.x,a.y,a.z)[1]);
   assert.equal(S.lookoutCanMount(w,false),false,'holding Forward on dismount cannot reattach');
   move(0);assert.equal(S.lookoutNear(w),'lookoutUp');move(.65);assert.equal(S.lookoutCanMount(w,false),false,'no regrab facing aft');w.camYaw=yaw;assert.equal(S.lookoutCanMount(w,false),true,'intent re-arms after release and facing the ladder');
   assert.ok(S.lookoutRide(w,p,false,true));advance(w,950);
   assert.equal(w.ride,null);assert.equal(w.y,S.global(0,L.top,0)[1]);
  }
 }
});
