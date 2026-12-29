import './helpers/threeRegister.mjs';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {nodeDraco} from './helpers/armDraco.mjs';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {pirateLookRevision,PirateGLB} from '../js/pirateGLB.js';
import {equip} from '../js/pirateItems.js';
import {gfxFlags} from '../js/phoneMode.js';
import {v9Ready,v9VisualReady} from '../js/pirateV9.js';
async function geometryOnly(url){
  const path=new URL('../'+new URL(url,'file:///').pathname.slice(1),import.meta.url);
  const raw=readFileSync(path);
  const loader=new GLTFLoader().setDRACOLoader(nodeDraco).setMeshoptDecoder(MeshoptDecoder);
  loader.register(()=>({name:'geometryTest',loadMaterial:()=>Promise.resolve(new T.MeshBasicMaterial())}));
  return loader.parseAsync(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength),'');
}
test('production V9 visual selection supports compact and full, retains historical comparisons',()=>{
 for(const o of [{},{phone:true},{compact:true},{lod:'lo'},{lod:'lo',phone:true,v8Display:true}])assert.equal(pirateLookRevision({...o,compactV9:true}),9);
 for(const o of [{body:'v7'},{query:'?pirateLook=v7'},{alternate:true},{body:'v5'}])assert.equal(pirateLookRevision({...o,compactV9:true}),7);
 assert.equal(pirateLookRevision({body:'v8',compactV9:true}),8);
});
for(const female of [false,true])test((female?'female':'male')+' has genuine V9 body with bounded detail budget on canonical and crew compact rigs',async t=>{
 const before={...gfxFlags},original={self:globalThis.self,document:globalThis.document,Image:globalThis.Image};
 t.after(()=>{Object.assign(gfxFlags,before);for(const [k,v] of Object.entries(original)){if(v===undefined)delete globalThis[k];else globalThis[k]=v}});
 globalThis.self=globalThis;globalThis.Image=class{set src(s){queueMicrotask(()=>this.onload?.())}};
 globalThis.document={baseURI:'file:///',createElement:()=>({getContext:()=>null})};
 t.mock.method(GLTFLoader.prototype,'loadAsync',geometryOnly);t.mock.method(T.TextureLoader.prototype,'load',()=>new T.Texture());
 Object.assign(gfxFlags,{ultra:false,compact:true,phoneMode:true,nativeTex:false});
 for(const crew of [false,true]){
   const sex=female?'female':'male',bodyURL=crew?'assets/pirates/pirate_'+sex+'_v7_crew.glb':null;
   const opts={female,lod:'lo',bodyURL,maleClipURL:crew?'assets/pirates/pirate_male_v7_crew.glb':null};
   const legacy=await PirateGLB.create({...opts,body:'v7'}),p=await PirateGLB.create(opts);
   if(crew)p.forCrew=true;
   assert.equal(p.characterVersion,9);assert.equal(p.characterDetail,'compact');assert.ok(v9VisualReady(p));assert.equal(v9Ready(p),false);
   assert.equal(p._url,legacy._url);assert.equal(p._performance,undefined);assert.equal(p.motionV9,undefined);
   const old=legacy.atlasMeshes[0].geometry,g=p.atlasMeshes[0].geometry;
   if(female){assert.equal(g.index.count,old.index.count);assert.equal(g.attributes.position.count,old.attributes.position.count);}
   else{
     const n=p._maleProfile.view.userData.noseRefinement;
     assert.equal(n.faces,crew?10:13);
     assert.equal(n.sourceTriangles,old.index.count/3);
     assert.equal(n.sourceVertices,old.attributes.position.count);
     assert.equal(g.index.count-old.index.count,n.faces*29*3);
     assert.equal(g.attributes.position.count-old.attributes.position.count,n.faces*22);
     assert.ok(g.index.count/old.index.count<1.05);
     assert.deepEqual(g.attributes.uv.array.slice(0,old.attributes.uv.array.length),old.attributes.uv.array);
   }
   const A=old.attributes.position.array,B=g.attributes.position.array;
   let changed=0;for(let i=0;i<A.length;i++)if(Math.abs(A[i]-B[i])>.000001)changed++;
   assert.ok(changed>10,'real V9 shoulder geometry, not just a version label');
   for(const id of ['shirt','suit','classic_pants','hat_tricorn','boots_classic']){
     const m=await equip(p,id);assert.equal(m.userData.characterVersion,9,id);
     if(m.isSkinnedMesh)assert.equal(m.skeleton,p.atlasMeshes[0].skeleton,id);
     assert.ok(v9VisualReady(p),'gear must retain V9 profile '+id);
   }
   p.play('run');p.update(1/60);assert.ok(v9VisualReady(p));
   console.log(sex,crew?'crew derivative':'canonical',g.index.count/3,'triangles',changed,'changed positions');
 }
});

test('compact world male and female body share exactly one source/key while keeping per-rig hair and lighting',async t=>{
 const before={...gfxFlags},original={self:globalThis.self,document:globalThis.document,Image:globalThis.Image};
 t.after(()=>{Object.assign(gfxFlags,before);for(const [k,v] of Object.entries(original)){if(v===undefined)delete globalThis[k];else globalThis[k]=v}});
 globalThis.self=globalThis;globalThis.Image=class{set src(s){queueMicrotask(()=>this.onload?.())}};
 globalThis.document={baseURI:'file:///',createElement:()=>({getContext:()=>null})};
 t.mock.method(GLTFLoader.prototype,'loadAsync',geometryOnly);t.mock.method(T.TextureLoader.prototype,'load',()=>new T.Texture());
 Object.assign(gfxFlags,{ultra:false,compact:true,phoneMode:true,nativeTex:false});
 const rigs=await Promise.all([false,true].map(female=>PirateGLB.create({female,lod:'lo'})));
 const shaders=[],keys=[];
 for(const p of rigs){
   const m=p.atlasMeshes[0].material, shader={...T.ShaderLib.lambert,uniforms:{}};
   p.worldLitWardrobe=true;m.onBeforeCompile(shader);shaders.push(shader);keys.push(m.customProgramCacheKey());
   assert.ok(p._compactV9);
   assert.equal(shader.uniforms.v7SolidHair.value,p.female?1:0);
   assert.deepEqual(m.defaultAttributeValues._hairCover,[0]);
   assert.equal(shader.uniforms.v7Skin,p._v7Tint.v7Skin);assert.equal(shader.uniforms.v7Hair,p._v7Tint.v7Hair);
   assert.match(shader.fragmentShader,/if\(v7SolidHair<\.5\)/);assert.match(shader.fragmentShader,/if\(v7SolidHair>\.5\)/);
   assert.match(shader.fragmentShader,/pirateReflectance/);
   p.worldLitWardrobe=false;assert.doesNotMatch(m.customProgramCacheKey(),/compact-shared-hair1/);
   const preview={...T.ShaderLib.lambert,uniforms:{}};m.onBeforeCompile(preview);assert.equal(preview.uniforms.v7SolidHair,undefined);
 }
 assert.equal(keys[0],keys[1]);assert.equal(shaders[0].vertexShader,shaders[1].vertexShader);assert.equal(shaders[0].fragmentShader,shaders[1].fragmentShader);
 assert.notEqual(shaders[0].uniforms.v7SolidHair,shaders[1].uniforms.v7SolidHair);
 assert.notEqual(shaders[0].uniforms.v7Skin,shaders[1].uniforms.v7Skin);
});
