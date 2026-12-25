import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
globalThis.location=new URL('http://localhost/?coast=1');
const F=await import('../js/island/foot.js');
const {createPlayerView}=await import('../js/playerView.js');
const {fakeDom,El}=await import('./helpers/fakeDom.mjs');
const {createTps}=await import('../js/onfoot/tps.js');
const {createWalker}=await import('../js/onfoot/walker.js');
const {musketGeo}=await import('../js/onfoot/swords.js');
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-5,a+' vs '+b);
function setup(){
  const {doc,key,win}=fakeDom();
  globalThis.MutationObserver=class {observe(){}};
  doc.addEventListener=()=>{};
  const make=doc.createElement;
  doc.createElement=(tag)=>{
    const e=make(tag);e.setAttribute=(k,v)=>{e[k]=v;};
    e.getContext=()=>new Proxy({},{get:(o,n)=>o[n]||(()=>{})});
    e.querySelectorAll=sel=>sel==='i'?(e.id==='tps-x'?['d','t','b','l','r']:['','','','']).map(className=>Object.assign(new El('i',doc),{className})):[];
    return e;
  };
  for(const id of ['status','toggle','vr','dot','options','fov','sens','key','help','fov-value','sens-value','sea','station','deck','fade','return','return-button','return-note','return-status','availability']){
    const el=doc.createElement('button');el.id='pv-'+id;
  }
  globalThis.localStorage={getItem(){return null;},setItem(){}};
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(61,1.6,.5,9000),canvas=doc.createElement('canvas');
  canvas.ownerDocument=doc;
  const pirate={object:new T.Group(),update(){}},world={ground:()=>0,water:()=>null,blocked:()=>false};
  scene.add(pirate.object);
  const walker=createWalker({camera,canvas,world,pirate,touch:false,low:true});
  walker.enter(3,5,0);
  let attacks=0;
  const tps=createTps({walker,camera,canvas,touch:false,world,attack(){},pointers:()=>[],
    aimables:()=>({spheres:[[3,1.55,13,.6,'target']],cyls:[]})});
  const d={walker,world,pirate,on:true,docking:{mode:'sea'},onFoot:true,battle:{zone:2,attack:()=>attacks++,tps,me:{hp:83,onFoot:true}},
    viewAction:()=>'',viewCycle(){},viewCrouch(){}};
  const p={mesh:new T.Group(),alive:true,hp:100,yaw:0,sail:1};scene.add(p.mesh);
  const ctx={scene,camera,canvas,dock:()=>d,player:()=>p,blocked:()=>false,key:()=>'V',isToggle:k=>k==='KeyV',
    disabled:()=>false,spectating:()=>false,game:{state:'playing',t:1},renderer:{shadowMap:{enabled:true},xr:{}},
    activity(){},releasePad(){},anchor(){},fire(){},sail(){}};
  const toggleViaV=()=>{const wasFirst=doc.getElementById('pv-toggle').textContent==='First person';for(let i=0;i<4;i++){key('KeyV');if((doc.getElementById('pv-toggle').textContent==='First person')!==wasFirst)break;}};
  return {ctx,d,p,key,toggleViaV,doc,win,attacks:()=>attacks};
}

test('actual authored narrow cave clamp renders real automatic eye/hands/musket in the first tight frame, recovers selected 3P and keeps manual FP',async()=>{
 const {ctx,d,doc,toggleViaV}=setup(),{camera}=ctx,w=d.walker.w;

 // Actual authored cave passage: native ray points into stone at yaw0
 // but the adjacent open passage admits the normal rear camera.
 const x=81.09931747300372,z=229.23190579286228,hy=101.73337110386237,y=hy-1.5;
 const yaw=7*Math.PI/8,pitch=-.3,len=3.2,cy=hy+.2+Math.sin(pitch)*len,xz=Math.cos(pitch)*len;
 assert.ok(F.skullTunnelCam(x,hy,z,x,cy,z-xz)<.08);
 assert.equal(F.skullTunnelCam(x,hy,z,x-Math.sin(yaw)*xz,cy,z-Math.cos(yaw)*xz),1);
 d.world.ground=()=>y;d.world.isCaveView=(hx,yy,hz)=>F.skullTunnelCam(hx,yy,hz,hx,yy,hz)!==null;
 d.world.camClamp=(out,hx,yy,hz)=>{const f=F.skullTunnelCam(hx,yy,hz,out.x,out.y,out.z);if(f!==null&&f<1)out.set(hx+(out.x-hx)*f,yy+(out.y-yy)*f,hz+(out.z-hz)*f);};
 d.walker.enter(x,z,0);w.pitch=pitch;w.dist=len;
 const geo=musketGeo('navy');d.battle.zone=2;d.battle.rig={st:{},musket:new T.Mesh(geo,new T.MeshStandardMaterial())};
 const peer=new T.Group();ctx.scene.add(peer);
 let writes=0;globalThis.localStorage.setItem=()=>writes++;
 const view=createPlayerView(ctx);
 const frame=()=>{view.begin(.016);d.walker.update(.016);view.apply();};
 const before=view.requested;assert.equal(before,false);
 d.walker.snapCam();frame();assert.equal(view.caveFallback,true);assert.equal(view.firstPerson,true);assert.equal(view.requested,false);
 assert.ok(w.eyeView&&w.eyeRay);view.beforeDraw();
 assert.equal(d.pirate.object.visible,false);assert.equal(peer.visible,true);
 const hands=ctx.scene.getObjectByName('Local view hands');assert.ok(hands?.visible);
 let weapons=0;ctx.scene.traverseVisible(o=>{if(o.geometry===geo)weapons++;});assert.equal(weapons,1);
 view.restore();assert.equal(d.pirate.object.visible,true);assert.equal(hands.visible,false);
 // Look down the actual open channel; temporary mode persists for a few
 // stable frames, then restores original selected 3P without a save write.
 w.camYaw=yaw;w.pitch=pitch;w.look=performance.now();
 for(let i=0;i<40;i++){frame();if(i<2)assert.ok(view.caveFallback);view.restore();}
 assert.equal(view.caveFallback,false);assert.equal(view.requested,false);assert.equal(view.firstPerson,false);assert.equal(w.eyeView,false);assert.equal(writes,0);
 view.beforeDraw();assert.equal(d.pirate.object.visible,true);view.restore();
 toggleViaV();frame();assert.equal(view.requested,true);assert.equal(view.firstPerson,true);assert.equal(view.caveFallback,false);view.restore();
 // The same manual FP remains active outside cave; this is not a saved
 // preference change induced by the automatic fallback.
 d.world.isCaveView=()=>false;frame();assert.equal(view.requested,true);assert.equal(view.firstPerson,true);view.restore();
});
