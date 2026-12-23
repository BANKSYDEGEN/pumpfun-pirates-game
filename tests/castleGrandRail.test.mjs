import './helpers/threeRegister.mjs';
const T=await import('three');
import assert from 'node:assert/strict';
import test from 'node:test';
import {fakeDom} from './helpers/fakeDom.mjs';
const dom=fakeDom({search:'?coast=1'});
const gradient={addColorStop(){}};
const ctx=new Proxy({measureText:s=>({width:s.length*8}),getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4)}),createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)})},{get:(o,k)=>o[k]??(k.includes('Gradient')?()=>gradient:()=>ctx)});
const make=dom.doc.createElement;dom.doc.createElement=t=>Object.assign(make(t),{getContext:()=>ctx});
dom.doc.createElementNS=(_n,t)=>dom.doc.createElement(t);
globalThis.Image=class{set src(v){queueMicrotask(()=>this.onerror?.());}};
globalThis.fetch=async()=>{throw Error('Local geometry fixture only.');};
const F=await import('../js/island/foot.js');
const {AREA_LOG}=await import('../js/island/areas/index.js');
const {default:fort,FORT}=await import('../js/island/areas/fort.js');
const {createWalker}=await import('../js/onfoot/walker.js');
for(const low of [true,false])test('both stairs have continuous physical inner cheeks and clear centres '+low,()=>{
  const scene=new T.Scene(),m=new T.MeshLambertMaterial(),MATS=new Proxy({}, {get:()=>m});
  const foot=F.createFoot({scene,MATS,OUT:MATS,low,atlas:{R:new Proxy({}, {get:()=>[0,0,1,1]})},uTime:{value:0},uWaves:{value:0},decorHulls:false});
  const {near}=fort.build({MATS,OUT:MATS,low,H:F.H});near.updateMatrixWorld(true);
  const world={ground:foot.groundAt,blocked:foot.blocked,layer:foot.setLayer,water:foot.waterAt};
  const camera=new T.PerspectiveCamera(),pirate={object:new T.Group(),update(){}};
  const walker=createWalker({camera,canvas:{addEventListener(){}},world,pirate,low}),W=walker.w;
 for(const id of ['fort_grand_stair','fort_rampart_stair']){
  const d=AREA_LOG.hilltop_fort.decks.find(q=>q.id===id),s=Math.sign(FORT.z-d.z),edge=d.z+s*1.19;
  for(const i of [2,11,21,30,37]){
   const x=d.x-d.hl+2*d.hl*(i+.5)/d.prof.length,y=d.prof[i];
   const check=new T.Raycaster(new T.Vector3(x,y+1.6,edge),new T.Vector3(0,-1,0),0,1.1);
   assert.ok(check.intersectObject(near,true).some(h=>Math.abs(h.distance-.8)<.014));
   foot.setLayer(y);assert.equal(F.hitCollider(x,d.z,.45),false);assert.equal(F.hitCollider(x,edge,.45),true);
   W.y=y;walker.enter(x,d.z,s<0?Math.PI:0);foot.setLayer(null);W.look=Infinity;
   walker.onKey({code:'KeyW'},true);
   for(let j=0;j<32;j++){walker.update(1/40);assert.ok((W.z-edge)*s<-.25);assert.equal(W.air,false);}
   walker.onKey({code:'KeyW'},false);
  }
 }
});
