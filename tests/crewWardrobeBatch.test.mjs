import './helpers/threeRegister.mjs';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {nodeDraco} from './helpers/armDraco.mjs';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {PirateGLB} from '../js/pirateGLB.js';
import {equip,fitCrewTemplate} from '../js/pirateItems.js';
import {gfxFlags} from '../js/phoneMode.js';
async function geometryOnly(url){
  const path=new URL('../'+new URL(url,'file:///').pathname.slice(1),import.meta.url);
  const raw=readFileSync(path);
  const loader=new GLTFLoader().setDRACOLoader(nodeDraco).setMeshoptDecoder(MeshoptDecoder);
  loader.register(()=>({name:'geometryTest',loadMaterial:()=>Promise.resolve(new T.MeshBasicMaterial())}));
  return loader.parseAsync(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength),'');
}
for(const female of [false,true])test('one off-scene coverage pass fits the same '+(female?'female':'male')+' compact crew uniform',async t=>{
 const before={...gfxFlags},original={self:globalThis.self,document:globalThis.document,Image:globalThis.Image};
 t.after(()=>{Object.assign(gfxFlags,before);for(const [k,v] of Object.entries(original)){if(v===undefined)delete globalThis[k];else globalThis[k]=v}});
 globalThis.self=globalThis;globalThis.Image=class{set src(s){queueMicrotask(()=>this.onload?.())}};
 globalThis.document={baseURI:'file:///',createElement:()=>({getContext:()=>null})};
 t.mock.method(GLTFLoader.prototype,'loadAsync',geometryOnly);t.mock.method(T.TextureLoader.prototype,'load',()=>new T.Texture());
 Object.assign(gfxFlags,{ultra:false,compact:true,phoneMode:true,nativeTex:false});

 const options={female,lod:'lo'};
 const live=await PirateGLB.create(options), crew=await PirateGLB.create(options);
 const counts=[0,0];
 for(const [i,p] of [live,crew].entries()) {
   const original=T.BufferGeometry.prototype.setIndex;
   const tap=t.mock.method(T.BufferGeometry.prototype,'setIndex',function(index){
     if(p.atlasMeshes.some(o=>o.geometry===this))counts[i]++;
     return original.call(this,index);
   });
   const dress=async()=>{
     for(const id of ['shirt','classic_pants','boots_classic','hat_tricorn']){
       const part=await equip(p,id);assert.ok(part?.isMesh,id);
     }
   };
   if(i)await fitCrewTemplate(p,dress);else await dress();
   tap.mock.restore();
 }
 const a=live.atlasMeshes[0].geometry, b=crew.atlasMeshes[0].geometry;
 function same(A,B,label) {
   const raw=x=>Buffer.from(x.array.buffer,x.array.byteOffset,x.array.byteLength);
   assert.ok(raw(A).equals(raw(B)),label);
 }
 same(a.index,b.index,'body index');
 for(const k of ['position','skinIndex','skinWeight'])same(a.attributes[k],b.attributes[k],k);
 assert.ok(counts[0]>counts[1] && counts[1]>0, 'body index writes '+counts);
 console.log('body index writes',counts);
});
