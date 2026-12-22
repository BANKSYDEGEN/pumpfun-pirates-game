import './helpers/threeRegister.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {fakeDom} from './helpers/fakeDom.mjs';

test('only active local flight gets dive-like full pitch through mouse, touch and Gamepad API input',async()=>{
const dom=fakeDom();dom.doc.querySelectorAll=()=>[];
globalThis.Image=class{set src(v){queueMicrotask(()=>this.onerror?.())}};
const {ADM}=await import('../js/adminState.js');
const {createWalker,WALK}=await import('../js/onfoot/walker.js');
const {DIVE_LOOK_LIMIT}=await import('../js/onfoot/freeSwim.js');
const {noclipStep}=await import('../js/adminMenu.js');
const {PAD,initGamepad,registerPadDock}=await import('../js/gamepad.js');
const F=await import('../js/island/foot.js');
const src=readFileSync(new URL('../js/dock/index.js',import.meta.url),'utf8'), a=src.indexOf('      noclipPad:'),b=src.indexOf('      move:',a);
assert(a>=0&&b>a);
const actualFlightHandler=new Function('walker','PAD','ADM','on','onFoot','inCanoe','DIVE_LOOK_LIMIT', 'return ({'+src.slice(a,b)+'}).noclipPad');
const mock={axes:[0,0,0,0],buttons:Array.from({length:18},()=>({pressed:false,value:0})),id:'Xbox',index:0,connected:true};
Object.defineProperty(navigator,'getGamepads',{value:()=>[mock],configurable:true});
const start=[-438,-88], camera=new T.PerspectiveCamera();
const floor={ground:F.H,water:F.waterAt,blocked:()=>false};
for (const low of [false,true]){
 const canvas=dom.doc.createElement('canvas'),walker=createWalker({camera,canvas,world:floor,pirate:{object:new T.Group(),update(){}},low,touch:low});
 const w=walker.w;
 w.adminHook=(dt,I)=>{
   if(!ADM.noclip) return false;
   const p=w.flyPad;
   noclipStep(w,w.keys,dt,1,w.joy,p?.ready?p:null);
   if(p)p.ready=false;
   const yaw=w.camYaw,pitch=w.pitch,cp=Math.cos(pitch);
   I.camPos(I.cam,true);I.camera.position.copy(I.cam);
   I.tgt.copy(I.cam).add(new T.Vector3(Math.sin(yaw)*cp,-Math.sin(pitch),Math.cos(yaw)*cp));
   I.camera.lookAt(I.tgt);return true;
 };
 function drag(dy){
   canvas.dispatch('pointerdown',{pointerId:1,clientX:0,clientY:0});
   for(const f of dom.win.ls.pointermove)f({pointerId:1,clientX:0,clientY:dy});
   for(const f of dom.win.ls.pointerup)f({pointerId:1});
 }
 walker.enter(...start,.71);w.look=Infinity;
 ADM.noclip=false;drag(-750);assert.equal(w.pitch,WALK.pitch[0]);
 ADM.frozen=true;ADM.noclip=true;drag(-750);assert.equal(w.pitch,WALK.pitch[0]);
 ADM.frozen=false;
 ADM.noclip=true;drag(-750);
 let before=[w.x,w.y,w.z];walker.onKey({code:'KeyW'},true);
 for(let i=0;i<60;i++)walker.update(1/60);walker.onKey({code:'KeyW'},false);
 console.log(JSON.stringify({kind:low?'touch drag':'mouse drag',pitch:w.pitch,dy:w.y-before[1],planar:Math.hypot(w.x-before[0],w.z-before[2]),baseY:before[1],camY:camera.getWorldDirection(new T.Vector3()).y}));
 assert.equal(w.pitch,-DIVE_LOOK_LIMIT);assert.ok(w.y-before[1]>8.7);
 assert.ok(camera.getWorldDirection(new T.Vector3()).y>.97);
 drag(750); before=[w.x,w.y,w.z];walker.onKey({code:'KeyW'},true);
 for(let i=0;i<30;i++)walker.update(1/60);walker.onKey({code:'KeyW'},false);
 console.log(JSON.stringify({kind:low?'touch down':'mouse down',pitch:w.pitch,dy:w.y-before[1]}));
 assert.equal(w.pitch,DIVE_LOOK_LIMIT);assert.ok(w.y-before[1]<-4.3);
 ADM.noclip=false;drag(-750);assert.equal(w.pitch,WALK.pitch[0],'normal orbit clamp resumes on fresh look');
 if(!low){walker.exit();continue;}

 walker.enter(...start,.71);w.look=Infinity;ADM.noclip=true;
 const handler=actualFlightHandler(walker,PAD,ADM,true,true,()=>false,DIVE_LOOK_LIMIT);
 registerPadDock({on:()=>true,onFoot:()=>true,noclipActive:()=>ADM.noclip,noclipPad:handler,move(x,y,on){Object.assign(w.joy,{x,y,on});},look(){}});
 const driver=initGamepad({game:()=>({state:'playing'})});
 function tick(n){for(let i=0;i<n;i++){driver.tick();walker.update(1/60);}}
 mock.axes=[0,0,0,-1];tick(135);
 before=[w.x,w.y,w.z];mock.axes=[0,-1,0,-1];tick(60);
 console.log(JSON.stringify({kind:'native Gamepad API driver',pitch:w.pitch,dy:w.y-before[1],planar:Math.hypot(w.x-before[0],w.z-before[2]),camY:camera.getWorldDirection(new T.Vector3()).y}));
 assert.equal(w.pitch,-DIVE_LOOK_LIMIT);assert.ok(w.y-before[1]>8.7);
 assert.ok(camera.getWorldDirection(new T.Vector3()).y>.97);
 mock.axes=[0,0,0,1];tick(170);
 before=[w.x,w.y,w.z];mock.axes=[0,-1,0,1];tick(30);
 assert.equal(w.pitch,DIVE_LOOK_LIMIT);assert.ok(w.y-before[1]<-4.3);
 walker.exit();
}
 ADM.noclip=false;
});
