import './helpers/threeRegister.mjs';
import {fakeDom} from './helpers/fakeDom.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const {doc}=fakeDom({search:''});
const T=await import('three');
const {createWalker}=await import('../js/onfoot/walker.js');
const {eyeHeight}=await import('../js/playerView.js');
for(const hz of [30,60,120])for(const dir of [1,-1])test('smooth classic stair rise '+hz+' Hz direction '+dir,()=>{
 const floor=(x,z)=>Math.max(0,Math.min(3,Math.floor(z/.4)*.2));
 const world={ground:floor,blocked:()=>false,water:()=>null,stairContact:(x,z)=>z>=0&&z<6};
 const actor=new T.Group(), camera=new T.PerspectiveCamera();
 const walker=createWalker({camera,canvas:doc.createElement('canvas'),world,pirate:{object:actor,update(){}},low:hz===30});
 const W=walker.w, dt=1/hz;walker.enter(0,dir>0?.06:5.94,dir>0?0:Math.PI);W.look=Infinity;
 const target=dir>0?6.08:-.08;walker.onKey({code:'KeyW'},true);
 let prev=actor.position.y,prevEye=eyeHeight(W),peak=0,rawPeak=0,old=W.y,n=0;
 while(dir*(target-W.z)>.03&&n++<hz*6){
  walker.update(dt);
  assert.ok(!W.air&&!W.swim);assert.ok(Math.abs(W.y-floor(W.x,W.z))<.001 || Math.abs(W.body.off)>.001);
  const y=actor.position.y,eye=eyeHeight(W);peak=Math.max(peak,Math.abs(y-prev));rawPeak=Math.max(rawPeak,Math.abs(W.y-old));
  assert.ok(Math.abs(y-prev)<Math.abs(W.y-old)+.1,'no presentation jump at transition');
  assert.ok(Math.abs((eye-prevEye)-(y-prev))<1e-7);
  assert.ok(Math.abs(W.stairOffset)<=.30);prev=y;old=W.y;prevEye=eye;
 }
 walker.onKey({code:'KeyW'},false);for(let i=0;i<hz;i++)walker.update(dt);
 assert.ok(n<hz*6);assert.equal(W.stairOffset,0);assert.ok(Math.abs(actor.position.y-W.y)<.001);
 assert.ok(peak<rawPeak*.89,JSON.stringify({peak,rawPeak,hz,dir}));
 console.log({hz,dir,peak,rawPeak});
});
test('jump clears the visual stair offset without changing physical launch',()=>{
 const ground=(x,z)=>Math.floor(z/.4)*.18;
 const world={ground,blocked:()=>false,water:()=>null,stairContact:()=>true};
 const actor=new T.Group(),walker=createWalker({camera:new T.PerspectiveCamera(),canvas:doc.createElement('canvas'),world,pirate:{object:actor,update(){}}});
 walker.enter(0,.39,0);const W=walker.w;walker.onKey({code:'KeyW'},true);
 for(let i=0;i<12&&!W.stairOffset;i++)walker.update(1/60);
 assert.ok(W.stairOffset!==0);
 walker.jump();walker.update(1/60);assert.equal(W.stairOffset,0);assert.ok(W.air);
});
