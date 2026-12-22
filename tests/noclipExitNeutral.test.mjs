import './helpers/threeRegister.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from 'three';
import {fakeDom} from './helpers/fakeDom.mjs';
test('flight exit discards held traversal inputs until neutral but keeps camera look and dive direction',async()=>{
  const dom=fakeDom();
  dom.doc.querySelectorAll=()=>[];
  globalThis.Image=class{set src(v){queueMicrotask(()=>this.onerror?.())}};
  const PAD={axes:[0,0,0,0],buttons:Array.from({length:18},()=>({pressed:false,value:0})),id:'Xbox',index:0,connected:true};
  Object.defineProperty(navigator,'getGamepads',{value:()=>[PAD],configurable:true});
  const stage='..';
  const {createWalker}=await import(stage+'/js/onfoot/walker.js');
  const {BTN,initGamepad,registerPadDock}=await import(stage+'/js/gamepad.js');
  const {noclipStep}=await import(stage+'/js/adminMenu.js');
  function make(world){
   const camera=new T.PerspectiveCamera(),walker=createWalker({camera,canvas:dom.doc.createElement('canvas'),world,pirate:{object:new T.Group(), update(){}},canExplore:()=>true});
   walker.enter(1,2,0);walker.w.look=Infinity;
   return {camera,walker,w:walker.w};
  }
  let fly=true,flyPad=null,lookCalls=0,ladderCalls=0;
  const {walker,w}=make({ground:()=>0,water:()=>null,blocked:()=>false});
  w.adminHook=dt=>{if(!fly)return false;noclipStep(w,w.keys,dt,1,w.joy,flyPad);return true;};
  registerPadDock({on:()=>true,onFoot:()=>true,noclipActive:()=>fly,noclipPad(x,y,_rx,_ry,up,boost,dt){flyPad=dt?{x,y,up,boost}:null;},move(x,y,on){Object.assign(w.joy,{x,y,on});},look(){lookCalls++;},manualLadderPad(){ladderCalls++;return false;}});
  const driver=initGamepad({game:()=>({state:'playing'})});
  function frame(n=1){for(let i=0;i<n;i++){driver.tick();walker.update(1/60);}}
  w.pitch=-.30;w.camYaw=Math.PI/2;const before=[w.x,w.y,w.z];PAD.axes[1]=-.72;frame(18);
  assert.ok(w.x>before[0]+1);assert.ok(w.y>before[1]+.2);assert.ok(Math.abs(w.z-before[2])<.01);
  PAD.buttons[BTN.UP]={pressed:true,value:1};frame(1);
  fly=false; const land=[w.x,w.z];w.y=w.body.y=0;w.camYaw=Math.PI/2;
  PAD.axes[2]=.55;frame(30);assert(lookCalls>0,'right-stick look remains live');
  const moved=Math.hypot(w.x-land[0],w.z-land[1]);
  assert(moved<.001);assert.equal(ladderCalls,0,'held fly-up cannot start a ladder');
  PAD.buttons[BTN.UP]={pressed:false,value:0};PAD.axes[1]=0;frame(2);PAD.axes[1]=-.72;frame(24);
  assert.ok(w.x>land[0]+.5,'fresh intentional walk works');
  const swim=make({ground:()=>-18,water:()=>0,blocked:()=>false});
  const d=swim.walker.freeSwim,s=swim.w;
  assert(d.enter());for(let i=0;i<100;i++)swim.walker.update(1/60);
  s.camYaw=Math.PI/2;s.pitch=.54;const start=[s.x,s.y,s.z];swim.walker.onKey({code:'KeyW'},true);
  for(let i=0;i<35;i++)swim.walker.update(1/60);
  assert(s.x>start[0]+.55&&s.y<start[1]-.4&&Math.abs(s.z-start[2])<.01);
  const q=swim.camera.getWorldDirection(new T.Vector3());assert(q.x>.85&&q.y<-.5&&Math.abs(q.z)<1e-6);
  s.pitch=-.54;const deep=s.y;
  for(let i=0;i<36;i++)swim.walker.update(1/60);
  assert(s.y>deep+.4&&s.camYaw===Math.PI/2);
});
