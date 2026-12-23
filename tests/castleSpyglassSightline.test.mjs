import './helpers/threeRegister.mjs';
import {fakeDom} from './helpers/fakeDom.mjs';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
const T=await import('three');
const dom=fakeDom({search:'?coast=1'});
const gradient={addColorStop(){}};
const ctx=new Proxy({measureText:s=>({width:10*s.length}),getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4)}),createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)})},{get:(o,k)=>o[k]??(k.includes('Gradient')?()=>gradient:()=>ctx)});
const make=dom.doc.createElement;dom.doc.createElement=t=>Object.assign(make(t),{getContext:()=>ctx});
dom.doc.createElementNS=(_n,t)=>dom.doc.createElement(t);
globalThis.Image=class{set src(v){queueMicrotask(()=>this.onerror?.())}};
globalThis.fetch=async()=>{throw Error('Local geometry fixture only.');};
const {default:fort}=await import('../js/island/areas/fort.js');
const {H,INTERACT,createFoot}=await import('../js/island/foot.js');
const zoom=await import('../js/lookoutRoute.js');
const dock=readFileSync(new URL('../js/dock/index.js',import.meta.url),'utf8');
const nearest=new Function(dock.slice(dock.indexOf('function nearestHarborPrompt('))+';return nearestHarborPrompt;')();
const mat=new T.MeshLambertMaterial(),MATS=new Proxy({}, {get:()=>mat}),atlas={R:new Proxy({}, {get:()=>[0,0,1,1]})};
createFoot({scene:new T.Scene(),MATS,OUT:MATS,low:true,atlas,uTime:{value:0},uWaves:{value:0},decorHulls:false});
const optics=INTERACT.filter(q=>q.area==='hilltop_fort'&&q.kind==='spyglass');
assert.equal(optics.length,3);
for(const low of [true,false])test(`${low?'Low':'High'}: castle optics clear the fort through every ship-style zoom level`,()=>{
 const {near}=fort.build({MATS,OUT:MATS,low,H});
 near.updateMatrixWorld(true);
 for(const q of optics){
 assert.ok(q);
 assert.equal(q.scopeFloor,44);
 assert.equal(q.r,2.6);
 assert.equal(nearest({x:q.x-1.25,z:q.z-.55,y:44},[],[q],[],false),q);
 assert.equal(nearest({x:q.x-1.25,z:q.z-.55,y:37},[],[q],[],false),null);
 const O=new T.Vector3(q.x+(q.scopeX??0),q.scopeFloor+q.scopeEye,q.z+q.scopeZ),
    axis=new T.Vector3(Math.sin(q.scopeYaw),-Math.tan(q.scopePitch),Math.cos(q.scopeYaw)).normalize();
 const eyeToTripod=new T.Vector3(O.x-q.x,0,O.z-q.z).normalize();
 assert.ok(eyeToTripod.dot(new T.Vector3(axis.x,0,axis.z).normalize())>.9999,
   'the camera looks along the same outward axis as its physical fitting');
 const hit=new T.Raycaster(O.clone().addScaledVector(axis,.5),axis.clone().negate(),0,.6)
   .intersectObject(near,true)[0];
 assert.ok(hit&&Math.abs(hit.distance-.44)<.025,'ray lands on the true bronze objective cap');
 const camera=new T.PerspectiveCamera(68,1.6,.08,1600);
 const optic=zoom.focusLookoutSpyglass(camera,1);
 camera.position.copy(O);camera.lookAt(O.clone().add(axis));camera.updateMatrixWorld(true);
 const ray=new T.Raycaster(), detents=[];
 while(zoom.stepLookoutZoom(optic,-1)){}
 do {
  detents.push(zoom.lookoutScopeFov(optic));
  zoom.applyLookoutProjection(camera,zoom.lookoutScopeFov(optic),optic.near);
  for(const x of [-.9,-.6,-.3,0,.3,.6,.9])for(const y of [-.9,-.6,-.3,0,.3,.6,.9]){
   ray.setFromCamera(new T.Vector2(x,y),camera);ray.near=optic.near;ray.far=65;
   assert.equal(ray.intersectObject(near,true).length,0,`no near masonry centered or along the default field (${camera.fov}°, ${x}, ${y})`);
  }
 } while(zoom.stepLookoutZoom(optic,1));
 assert.deepEqual(detents,[32,26,20,16,12,9]);
 zoom.applyLookoutProjection(camera,optic.base.fov,optic.base.near);
 assert.equal(camera.fov,68);assert.equal(camera.near,.08);
 }
});
