import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {createWalker} from '../js/onfoot/walker.js';
import {fortMantleFloor,fortMantleMerlon,FORT,fortWestSillY} from '../js/island/areas/fort.js';

globalThis.document={activeElement:null,querySelector:()=>null,documentElement:{classList:{contains:()=>false}}};
globalThis.addEventListener=()=>{};
globalThis.localStorage={getItem:()=>null,setItem(){}};
function setup({plan=true,clear=()=>true}={}){
 let calls=0,layer;
 const world={
   layer:y=>{layer=y;},
   ground:(x,z)=>z>=.90&&layer>=1.14?1.20:0,
   water:()=>null,
   blocked:(x,z)=>z>=.50,
   mantle:()=>{calls++;return plan?{x:0,z:1.20,top:1.32,land:1.20,clear}:null;},
 };
 const o=new T.Group();new T.Scene().add(o);
 const walker=createWalker({canvas:new EventTarget(),camera:new T.PerspectiveCamera(),world,pirate:{object:o,update(){}},low:true});
 walker.enter(0,0,0);
 return {walker,w:walker.w,calls:()=>calls};
}
function frames(w,n){for(let i=0;i<n;i++)w.update(1/60);}
const key=(walker,repeat=false)=>{walker.onKey({code:'Space',repeat,preventDefault(){}},true);walker.onKey({code:'Space'},false);};

test('new airborne jump edge and forward intent mantle; key repeat does not',()=>{
 const {walker,w,calls}=setup();w.keys.KeyW=true;
 key(walker);frames(walker,13);assert.ok(w.body.air);assert.equal(w.jumps,1);
 key(walker,true);frames(walker,1);assert.equal(calls(),0);
 key(walker);frames(walker,1);assert.equal(calls(),1);assert.ok(w.ride?.mantle);
 w.keys.KeyW=false;frames(walker,43);assert.equal(w.y,1.20);assert.equal(w.jumps,1);assert.equal(w.ride,null);
});
test('shared controller/touch jump entry point works, neutral uses facing, sideways does not',()=>{
 for(const [x,y,expected] of [[0,-.74,1],[0,0,1],[.7,0,0]]){
  const {walker,w,calls}=setup();
  Object.assign(w.joy,{on:true,x,y});
  walker.jump();frames(walker,13);walker.jump();frames(walker,1);
  assert.equal(calls(),expected);
 }
});
test('bad ledge gets only one attempt per actual jump; walking off has none',()=>{
 const {walker,w,calls}=setup({plan:false});w.keys.KeyW=true;
 walker.jump();frames(walker,12);walker.jump();frames(walker,1);walker.jump();frames(walker,1);
 assert.equal(calls(),1);assert.equal(w.jumps,1);
 const off=setup();Object.assign(off.w.body,{air:true,ledge:false,vy:-1,y:.6});off.w.y=.6;off.w.keys.KeyW=true;
 off.walker.jump();off.walker.update(1/60);assert.equal(off.calls(),0);
});
test('live obstruction cancels at last clear position and returns to gravity',()=>{
 let blocked=false;const {walker,w}=setup({clear:(_x,_y,z)=>!blocked||z<.65});w.keys.KeyW=true;
 walker.jump();frames(walker,12);walker.jump();frames(walker,1);assert.ok(w.ride?.mantle);
 blocked=true;w.keys.KeyW=false;frames(walker,28);
 assert.equal(w.ride,null);assert.ok(w.z<.65);assert.ok(w.body.air&&w.body.vy<0);
});
test('castle only exposes physical coping when feet are actually up at the corresponding ledge',()=>{
 const x=FORT.x+FORT.half-.25,teeth=FORT.z-2.08,sill=FORT.z-3;
 assert.equal(fortMantleFloor(x,teeth,36),null);
 assert.equal(fortMantleFloor(x,teeth,42),null);
 assert.equal(fortMantleFloor(x,sill,FORT.wallTop+.82),FORT.wallTop+.82);
 assert.equal(fortMantleFloor(x,teeth,FORT.wallTop+2.08),FORT.wallTop+2.08);
 assert.equal(fortMantleMerlon(x,teeth,FORT.wallTop+1,.29),true);
 assert.equal(fortMantleMerlon(x,teeth,FORT.wallTop+2.09,.29),false);
 assert.equal(fortWestSillY(FORT.z+5.72),FORT.wallTop+.34);
});
