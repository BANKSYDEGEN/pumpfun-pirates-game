import * as T from 'three';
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
const {default:fort,GRAND}=await import('../js/island/areas/fort.js');
const {createWalker}=await import('../js/onfoot/walker.js');
for(const low of [true,false])test(`castle grand stair handrails protect both open sides, ${low?'Low':'High'}`,()=>{
  const G=GRAND, scene=new T.Scene(),m=new T.MeshLambertMaterial(),MATS=new Proxy({}, {get:()=>m});
  const foot=F.createFoot({scene,MATS,OUT:MATS,low,atlas:{R:new Proxy({}, {get:()=>[0,0,1,1]})},uTime:{value:0},uWaves:{value:0},decorHulls:false});
  const {near}=fort.build({MATS,OUT:MATS,low,H:F.H});near.updateMatrixWorld(true);
  const world={ground:foot.groundAt,blocked:foot.blocked,layer:foot.setLayer,water:foot.waterAt};
  const camera=new T.PerspectiveCamera(),pirate={object:new T.Group(),update(){}};
  const walker=createWalker({camera,canvas:{addEventListener(){}},world,pirate,low}),W=walker.w;
  const d=AREA_LOG.hilltop_fort.decks.find(q=>q.id==='fort_grand_stair'),dt=low?1/30:1/60;
  for(const side of [-1,1])for(const f of [.15,.35]){
    const x=G.x0+f*(G.x1-G.x0),edge=side<0?G.z0:G.z1,z=edge-side*.85,y=d.prof[Math.floor(f*G.n)];
    const ray=new T.Raycaster(new T.Vector3(x,y+.74,z),new T.Vector3(0,0,side),0,1.05);
    assert.ok(ray.intersectObject(near,true).some(h=>h.distance>.76&&h.distance<.96),'rendered rail in the real approach lane');
    W.y=y;foot.setLayer(y);
    walker.enter(x,z,side<0?Math.PI:0);foot.setLayer(null);W.look=Infinity;
    walker.onKey({code:'KeyW'},true);
    for(let i=0;i<Math.ceil(1/dt);i++){
      walker.update(dt);
      assert.equal(W.air,false,'cannot walk off through the rail');
      assert.ok((W.z-edge)*side<-.25,'shoulders stay inside the rail');
    }
    walker.onKey({code:'KeyW'},false);
  }
  const centre=(G.z0+G.z1)*.5;
  W.y=36;foot.setLayer(36);walker.enter(G.x0-.98,centre,Math.PI/2);foot.setLayer(null);W.look=Infinity;
  walker.onKey({code:'KeyW'},true);
  for(let i=0;i<Math.ceil(3/dt)&&W.x<G.x1+.40;i++){walker.update(dt);assert.equal(W.air,false);}
  assert.ok(W.x>=G.x1+.40&&Math.abs(W.y-42)<.02,'full centre route reaches the upper landing');
});
