import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {Texture,Vector3} from 'three';
import {FLEET_CLASSES} from '../js/fleetClasses.js';
import {readPad} from '../js/gamepad.js';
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
  for(const source of ['keyboard','controller','touch']){
   const yaw=.73,frame={x:20,y:5,z:17,yaw,scale:ship.scale.x},object={userData:{}};
   const w={body:{},keys:{},joy:{on:false}};
   const S=mountDeckSurface(m,frame,()=>w);
   const put=(x,z,y,facing=0,pitch=.62)=>{
    [w.x,w.y,w.z]=S.global(x,y,z); w.body.y=w.y;w.body.last=w.y;w.camYaw=yaw+facing;w.pitch=pitch;
   };
   const joy=(v)=>{
    if(source==='controller'){
      const pad=readPad({id:'DualSense',axes:[0,v,0,0],buttons:[]});
      w.joy={on:Math.hypot(pad.lx,pad.ly)>0,x:pad.lx,y:pad.ly};
    }else if(source==='touch'){
      // A drag beyond the actual 52px touch ring saturates at this value.
      const dy=v*72,R=52,scale=Math.min(1,R/Math.max(1,Math.abs(dy)));
      w.joy={on:true,x:0,y:dy*scale/R};
    }else w.joy={on:false};
   };
   const forward=()=>{w.keys=source==='keyboard'?{KeyW:true}:{};joy(-1);};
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
   // Same normalized joystick that touch drag/controller movement writes.
   // A full forward stick at the opening must still require explicit downward look.
   put(0,top.z+.20,top.y,Math.PI,.28);
   if(source!=='keyboard'){
    assert.equal(S.lookoutCanMount(w,true),false,'level sprint not captured');
    put(0,top.z+.20,top.y,Math.PI,-.23);
    assert.equal(S.lookoutCanMount(w,true),false,'looking up not captured');
    put(0,top.z+.20,top.y,Math.PI+.70,.62);
    assert.equal(S.lookoutCanMount(w,true),false,'diagonal sprint not captured');
   }
   put(L.station.x,L.station.z,top.y,Math.PI,.62);
   assert.equal(S.lookoutCanMount(w,true),false,'spyglass station not captured');
   put(.58,top.z+.20,top.y,Math.PI,.62);
   assert.equal(S.lookoutCanMount(w,true),false,'side pass not captured');
   put(0,top.z+.20,top.y,Math.PI,.62);w.jumpQ=true;
   assert.equal(S.lookoutCanMount(w,true),false,'jump wins');w.jumpQ=false;
   assert.equal(S.deck.at(0,top.z+.20,top.y)?.stage,'lookout','actual lookout landing');
   assert.ok(S.lookoutCanMount(w,true),f.name+' '+source+' deliberate descent');
   assert.ok(S.lookoutRide(w,object,true,true));tick(90);
   const downY=w.y;assert.ok(downY<frame.y+top.y*frame.scale-.4,'slide on rungs');
   w.keys={};w.joy={on:false};tick(24);assert.equal(w.y,downY,'release holds rung');
   // Reverse upward with a level camera and Back, then explicitly slide down.
   w.pitch=.28;
   if(source==='keyboard')w.keys={KeyS:true};else joy(1);
   tick(18);assert.ok(w.y>downY,'reverse upward');
   // Compare consecutive shaft segments: downward look is the existing
   // accelerated slide, while neutral forward remains a normal descent.
   forward();w.pitch=.28;const normalStart=w.y;tick(12);const normalDrop=normalStart-w.y;
   w.pitch=.62;const slideStart=w.y;tick(12);const slideDrop=slideStart-w.y;
   assert.ok(normalDrop>0&&Math.abs(slideDrop/normalDrop-1.65)<.02,'1.65x slide rate on same shaft');
   tick(1200);assert.equal(w.ride,null);
   assert.ok(Math.abs(w.y-(frame.y+a.y*frame.scale))<.001);
   w.keys={};S.lookoutNear(w);forward();put(.72,a.z-.16,a.y,-.45);
   assert.equal(S.lookoutCanMount(w,false),false,'side pass not caught');
   put(0,a.z-.16,a.y,Math.PI*.5);assert.equal(S.lookoutCanMount(w,false),false,'tangential pass not caught');
   put(0,a.z-.16,a.y,0);w.jumpQ=true;assert.equal(S.lookoutCanMount(w,false),false,'jump not caught');w.jumpQ=false;
  }
  disposeShip(ship);
 }
});
