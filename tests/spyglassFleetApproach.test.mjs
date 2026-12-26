import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {Texture,Vector3} from 'three';
import {FLEET_CLASSES} from '../js/fleetClasses.js';
const ctx=new Proxy({}, {get:(_,k)=>k==='getImageData'?(_,__,w,h)=>({data:new Uint8ClampedArray(w*h*4)}):k==='measureText'?()=>({width:10}):k==='createLinearGradient'||k==='createRadialGradient'?()=>({addColorStop(){}}):()=>{}});
globalThis.Image=class {set src(v){queueMicrotask(()=>this.onerror?.());}};
globalThis.document={createElement:()=>({width:64,height:64,style:{},getContext:()=>ctx})};
const {compilePreview}=await import('../js/upgradeVisuals.js');
const {disposeShip}=await import('../js/ships.js');
const {SKINS}=await import('../js/skins.js');

const {mountDeckSurface}=await import('../js/dock/deckWalk.js');
for(const quality of ['low','high'])test(quality+' real six hulls mount using keyboard or ordinary full stick, even when looking down at rungs; steering and collision stay intact',()=>{
 for(const f of FLEET_CLASSES){
  const rank=f.rank, levels=rank===0?{}:{hull:rank,cannons:8,sails:6,range:6,armor:6};
  const ship=compilePreview(levels,{quality,pvp:true,flagMap:new Texture(),skin:SKINS.find(s=>s.id==='classic')});
  const m=ship.userData,L=m.lookoutRoute,a=L.path[0],top=L.path[2];
  assert.ok(L.scope,f.name);
  for(const source of ['keyboard','stick']){
   const yaw=.73,frame={x:20,y:5,z:17,yaw,scale:ship.scale.x},object={userData:{}};
   const w={body:{},keys:{},joy:{on:false}};
   const S=mountDeckSurface(m,frame,()=>w);
   const put=(x,z,y,facing=0,pitch=.62)=>{
    [w.x,w.y,w.z]=S.global(x,y,z); w.body.y=w.y;w.body.last=w.y;w.camYaw=yaw+facing;w.pitch=pitch;
   };
   const forward=()=>{w.keys=source==='keyboard'?{KeyW:true}:{};w.joy=source==='stick'?{on:true,x:0,y:-1}:{on:false};};
   const tick=(n)=>{for(let i=0;i<n&&w.ride;i++)w.ride(1/60);};
   forward();put(0,a.z-.24,a.y);
   assert.equal(S.deck.at(0,a.z-.24,a.y)?.stage,'deck',f.name+' real floor at gate');
   assert.ok(!S.blocked(w.x,w.z),f.name+' actual collision clears gate');
   assert.ok(S.lookoutCanMount(w,false),f.name+' '+source+' mount');
   assert.ok(S.lookoutRide(w,object,false,true));tick(70);
   assert.ok(w.y>frame.y+a.y*frame.scale+.55,f.name+' bottom ascend with downward camera');
   const before=w.y;w.keys={};w.joy={on:false};tick(16);assert.equal(w.y,before,'idle holds');
   forward();w.pitch=-.22;tick(1200);assert.equal(w.ride,null);
   assert.ok(Math.abs(w.y-(frame.y+L.top*frame.scale))<.001,'reached scope');
   put(0,top.z+.20,top.y,Math.PI,.62);
   // Full-stick downward entry isn't triggered, even at the upper opening.
   if(source==='stick')assert.equal(S.lookoutCanMount(w,true),false);
   w.keys={KeyW:true};w.joy={on:false};assert.ok(S.lookoutCanMount(w,true),'deliberate descent');
   assert.ok(S.lookoutRide(w,object,true,true));tick(1200);assert.equal(w.ride,null);
   assert.ok(Math.abs(w.y-(frame.y+a.y*frame.scale))<.001);
   w.keys={};S.lookoutNear(w);forward();put(.72,a.z-.16,a.y,-.45);
   assert.equal(S.lookoutCanMount(w,false),false,'side pass not caught');
   put(0,a.z-.16,a.y,Math.PI*.5);assert.equal(S.lookoutCanMount(w,false),false,'tangential pass not caught');
   put(0,a.z-.16,a.y,0);w.jumpQ=true;assert.equal(S.lookoutCanMount(w,false),false,'jump not caught');w.jumpQ=false;
  }
  disposeShip(ship);
 }
});
