import './helpers/threeRegister.mjs';
import {fakeDom} from './helpers/fakeDom.mjs';
import test from 'node:test';import assert from 'node:assert/strict';
const dom=fakeDom({search:'?coast=1'});
const grad={addColorStop(){}};const ctx=new Proxy({measureText:s=>({width:10*s.length}),getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4)}),createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)})},{get:(o,k)=>o[k]??(k.includes('Gradient')?()=>grad:()=>{})});
const make=dom.doc.createElement;dom.doc.createElement=t=>Object.assign(make(t),{getContext:()=>ctx});dom.doc.createElementNS=(_n,t)=>dom.doc.createElement(t);globalThis.Image=class{set src(v){queueMicrotask(()=>this.onerror?.())}};
const T=await import('three'),{rooks}=await import('../js/island/areas/roost.js'),{TOWERS}=await import('../js/island/areas/roostSite.js'),{AREA_MODS,createAreas}=await import('../js/island/areas/index.js'),{gfxFlags}=await import('../js/phoneMode.js'),{coastLayout}=await import('../js/dock/layout.js');
const L=await coastLayout(),H=L.FM.H;
for(const low of [true,false])test('every rook visible from all berths, retains only skyline mesh on retreat: '+low,()=>{
 const old=AREA_MODS.splice(0,AREA_MODS.length,...rooks),bias=gfxFlags.lodBias;
 gfxFlags.lodBias=low?1.25:1;
 try{
  const root=new T.Group(),stream=createAreas({root,MATS:{toon:new T.MeshBasicMaterial()},OUT:{},low,H,uTime:{value:1}});
  for(const b of L.berths){const [x,z]=L.harborToFoot(b.ashore.x,b.ashore.z);for(let i=0;i<4;i++)stream.update({x,y:2,z},i/60);for(const t of TOWERS)assert.ok(root.getObjectByName(t.id+'_far')?.visible,t.id+' from '+b.id);}
  assert.deepEqual(stream.loaded,[]);
  for(const t of TOWERS){
   const proxy=root.getObjectByName(t.id+'_far');let tri=0,draw=0;
   proxy.traverse(o=>{if(o.isMesh){tri+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;draw++}});
   console.log({id:t.id,low,tri,draw});assert.ok(tri<30000&&draw<=20);
   let i=0;while(!stream.loaded.includes(t.id)&&i++<1500)stream.update({x:t.x,y:t.y,z:t.z},i/60);
   assert.ok(stream.loaded.includes(t.id));assert.ok(root.getObjectByName(t.id+'_close')?.visible);
   const b=L.berths.reduce((a,b)=>{let [x,z]=L.harborToFoot(b.ashore.x,b.ashore.z),[u,v]=L.harborToFoot(a.ashore.x,a.ashore.z);return Math.hypot(x-t.x,z-t.z)>Math.hypot(u-t.x,v-t.z)?b:a;},L.berths[0]);
   const [x,z]=L.harborToFoot(b.ashore.x,b.ashore.z);
   stream.update({x,y:2,z},0);
   assert.equal(root.getObjectByName(t.id+'_far'),proxy);assert.ok(proxy.visible);
   assert.equal(root.getObjectByName(t.id+'_close'),undefined);assert.ok(!stream.loaded.includes(t.id));
  }
 }finally{AREA_MODS.splice(0,AREA_MODS.length,...old);gfxFlags.lodBias=bias}
});
