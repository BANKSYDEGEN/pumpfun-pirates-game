import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {fakeDom} from './helpers/fakeDom.mjs';
const dom=fakeDom();
const {createWalker,WALK,JUMP,jumpArc}=await import('../js/onfoot/walker.js');
const {PHYS}=await import('../js/onfoot/physics.js');
const close=(a,b,t=.01)=>assert.ok(Math.abs(a-b)<t,`${a} vs ${b}`);
const flat={ground:()=>0,water:()=>null,blocked:()=>false};
function create(world=flat){
 const q=createWalker({camera:new T.PerspectiveCamera(),canvas:dom.doc.createElement('canvas'),world,pirate:{object:new T.Group(),update(){}},touch:false});
 q.enter(0,0,0);q.w.look=Infinity;return q;
}
const key=(q,code,down=true)=>q.onKey({code,preventDefault(){}},down);
function move(q,n=180,dt=1/60){for(let i=0;i<n;i++)q.update(dt);}
test('dry sprint and jump increase without changing walk, slide cap or gravity',()=>{
  const w=create();key(w,'KeyW');move(w);close(w.w.speed,4.2);
  key(w,'ShiftLeft');move(w);close(w.w.speed,11.88);
  assert.equal(w.toggleCrouch(),true);assert.equal(w.w.slide,true);close(w.w.speed,9.6);
  close(JUMP.h,1.43);close(JUMP.g,32);
  const j=create(), y0=j.w.y;j.jump();
  let peak=0,frames=0;
  for(let i=0;i<125;i++){move(j,1,1/120);peak=Math.max(peak,j.w.y-y0);if(j.w.air)frames++;}
  close(j.w.y,y0);close(peak,1.43,.002);assert.equal(j.w.air,false);
  assert.ok(frames/120>.59&&frames/120<.62);
  close(jumpArc(Math.sqrt(2*JUMP.h/JUMP.g)),peak,.002);
});
test('full stick matches the dry sprint, with no new shoreline or swim pace',()=>{
 const q=create();Object.assign(q.w.joy,{x:0,y:-1,on:true});move(q);close(q.w.speed,WALK.run);
 const w=create({...flat,water:()=>.65});key(w,'KeyW');key(w,'ShiftLeft');move(w);
 close(w.w.speed,9.6*(1-.45*(.65/PHYS.depth)));
 const s=create({...flat,ground:()=>-12,water:()=>0});key(s,'KeyW');key(s,'ShiftLeft');move(s);
 close(s.w.speed,PHYS.swim[1]);s.jump();
 const y0=s.w.y;let peak=0;
 for(let i=0;i<150;i++){move(s,1,1/120);peak=Math.max(peak,s.w.y-y0);}
 close(peak,PHYS.hop,.003);assert.equal(s.w.swim,true);
});
test('swept bounds stop the new sprint even at low frame rate',()=>{
 const q=create({...flat,blocked:(x,z)=>z>=3&&z<3.32});
 key(q,'KeyW');key(q,'ShiftLeft');move(q,8,.15);
 assert.ok(q.w.z<3&&q.w.z>2.6);
});
