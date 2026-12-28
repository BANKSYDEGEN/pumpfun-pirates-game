import './helpers/threeRegister.mjs';
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {nodeDraco} from './helpers/armDraco.mjs';
import {PirateGLB} from '../js/pirateGLB.js';
import {equip} from '../js/pirateItems.js';
import {gfxFlags} from '../js/phoneMode.js';
import {createViewHands} from '../js/viewHands.js';
import {createMotion} from '../js/viewMotion.js';
import {viewArmAtlas} from '../js/nativeViewArm.js';

async function geometryOnly(url){
 const raw=readFileSync(new URL('../'+new URL(url,'file:///').pathname.slice(1),import.meta.url));
 const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).setDRACOLoader(nodeDraco);
 loader.register(()=>({name:'geometryOnly',loadMaterial:()=>Promise.resolve(new T.MeshStandardMaterial({map:new T.Texture(),vertexColors:true}))}));
 return loader.parseAsync(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength),'');
}
const shader=()=>({uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'#include <color_fragment>\n#include <roughnessmap_fragment>\n#include <opaque_fragment>'});
test('detail material uses the same atlas and uniforms; default unmapped/Low remains original',()=>{
 const atlas=new T.Texture(),mapped=new T.Mesh(new T.BufferGeometry(),new T.MeshStandardMaterial({map:atlas}));
 const m=viewArmAtlas(mapped,true),old=viewArmAtlas(mapped,false),plain=viewArmAtlas(new T.Mesh(),true);
 const a=shader(),b=shader(),c=shader();m.onBeforeCompile(a);old.onBeforeCompile(b);plain.onBeforeCompile(c);
 assert.equal(a.uniforms.armAtlas.value,atlas);assert.equal(b.uniforms.armAtlas.value,atlas);
 assert.match(a.fragmentShader,/cuffTrim/);assert.doesNotMatch(b.fragmentShader,/cuffTrim/);assert.doesNotMatch(c.fragmentShader,/cuffTrim/);
 assert.equal(old.customProgramCacheKey(),'v9-arm-atlas-2');assert.equal(plain.customProgramCacheKey(),'v9-arm-colour-2');assert.notEqual(m.customProgramCacheKey(),old.customProgramCacheKey());
 assert.equal(a.vertexShader,b.vertexShader);assert.equal(m.side,old.side);assert.equal(m.roughness,old.roughness);
 for(const x of [m,old,plain])x.dispose();
});
for(const female of [false,true])test('real V9 '+(female?'female':'male')+' mapped coat cuff preserves original geometry, skin, pose and Low',async(t)=>{
 const old={...gfxFlags},globals={self:globalThis.self,document:globalThis.document,Image:globalThis.Image};
 t.after(()=>{Object.assign(gfxFlags,old);for(const [k,v] of Object.entries(globals)){if(v===undefined)delete globalThis[k];else globalThis[k]=v;}});
 globalThis.self=globalThis;globalThis.Image=class{set src(s){queueMicrotask(()=>this.onload?.());}};
 globalThis.document={baseURI:'file:///',createElement:()=>({getContext:()=>null})};
 t.mock.method(GLTFLoader.prototype,'loadAsync',geometryOnly);t.mock.method(T.TextureLoader.prototype,'load',()=>new T.Texture());
 Object.assign(gfxFlags,{ultra:false,nativeTex:true,compact:false,phoneMode:false});
 const p=await PirateGLB.create({female,body:'v9',lod:'hi'});assert.ok(p.v9&&p._v9Body);
 const mesh=p.atlasMeshes.find(m=>m.isSkinnedMesh&&(m.geometry.userData.basePos||m.geometry.attributes.position)===p._v9Body);
 assert(mesh);const material=Array.isArray(mesh.material)?mesh.material[0]:mesh.material;if(!material.map)material.map=new T.Texture();
 await equip(p,'cloth_coat',{colors:{coat:'#344f62',accent:'#dcb665'}});
 assert.ok(p.items.outfit.nativeCut);
 const sourcePos=mesh.geometry.attributes.position.array.slice();
 const scene=new T.Scene(),hands=createViewHands(scene),camera=new T.PerspectiveCamera(78,1.8,.085,1000),motion=createMotion();
 const group=scene.getObjectByName('Local view hands'),w={camYaw:0,eyeRay:{}},data={v4:p,gear:{outfit:'cloth_coat',skinColor:5}};
 motion.tick(.016,0,{speed:4},{},'foot');
 function sample(high){
  gfxFlags.nativeTex=high;hands.update(camera,null,w,'foot',2,null,motion,data);
  return group.children.map(h=>{
    const [hand,sleeve]=h.children,geo=sleeve.geometry,attrs=geo.attributes;
    return {pose:[...h.position.toArray(),...h.quaternion.toArray(),...hand.position.toArray(),...hand.quaternion.toArray()],position:attrs.position.array.slice(),normal:attrs.normal.array.slice(),color:attrs.color.array.slice(),index:geo.index.array.slice(),mask:attrs.aNativeMask.array.slice(),handGeom:hand.geometry,materialKey:sleeve.material.customProgramCacheKey()};
  });
 }
 const base=sample(false),high=sample(true);
 for(let i=0;i<2;i++){
  const a=base[i],b=high[i];for(const k of ['pose','position','normal','color','index']){assert.equal(b[k].length,a[k].length,k+' count');assert.ok(b[k].every((v,j)=>Object.is(v,a[k][j])),k+' equality');}assert.equal(b.handGeom===a.handGeom,true,'hand geometry identity');
  assert.equal(a.mask.length,b.mask.length);let marked=0;
  for(let j=0;j<b.mask.length;j+=2){assert.equal(a.mask[j],b.mask[j]);const diff=b.mask[j+1]-a.mask[j+1];assert.ok(Math.abs(diff)<1e-6||Math.abs(diff-2)<1e-6);if(diff>1.9){assert.equal(b.mask[j],0);marked++;}}
  assert.ok(marked>0,'actual cuff tag exists');assert.notEqual(a.materialKey,b.materialKey);
 }
 assert.ok(sample(false).every((r,i)=>r.mask.every((v,j)=>v===base[i].mask[j])),'quality swap restores exact original mask');
 assert.ok(mesh.geometry.attributes.position.array.every((v,i)=>v===sourcePos[i]),'source body untouched');
 await equip(p,'shirt');data.gear={...data.gear,outfit:'shirt'};
 const linen=sample(true);for(const h of linen)assert.ok(!Array.from(h.mask).some((x,i)=>i%2===1&&x>1.5),'plain shirt no cuff decoration');
 gfxFlags.phoneMode=true;const phone=sample(true);for(const h of phone)assert.ok(!Array.from(h.mask).some((x,i)=>i%2===1&&x>1.5));
 console.log(female?'female':'male','real native coat cuff-only tags and pose exact');
});
