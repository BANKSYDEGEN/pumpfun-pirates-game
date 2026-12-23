import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {nodeDraco} from './helpers/armDraco.mjs';
const T=await import('three');
const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js');
const {MeshoptDecoder}=await import('three/addons/libs/meshopt_decoder.module.js');
const {rebindSkeleton}=await import('../js/onfoot/bonePirate.js');
const {prestigeFinish,hideLivingCrownPad}=await import('../js/onfoot/skeletonV9.js');
const {nativeViewArms}=await import('../js/nativeViewArm.js');
const data=n=>readFileSync(new URL('../assets/pirates/'+n,import.meta.url));
const json=b=>JSON.parse(b.subarray(20,20+b.readUInt32LE(12)));
const low=data('skeleton_npc/skeleton_player_lo.glb'), high=data('skeleton_npc/skeleton_player_hi.glb'), v9=data('skeleton_npc/skeleton_player_v9.glb');
const read=n=>readFileSync(new URL('../'+n,import.meta.url),'utf8');
function strip(bytes){
 const d=json(bytes),old=bytes.readUInt32LE(12);
 delete d.textures;delete d.images;delete d.samplers;
 d.materials=d.materials.map(()=>({}));
 let text=JSON.stringify(d);text+=' '.repeat((4-text.length%4)%4);
 const h=Buffer.from(bytes.subarray(0,20));h.writeUInt32LE(text.length,12);h.writeUInt32LE(bytes.length-old+text.length,8);
 const b=Buffer.concat([h,Buffer.from(text),bytes.subarray(20+old)]);return b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);
}
globalThis.self??=globalThis;
const loader=new GLTFLoader().setDRACOLoader(nodeDraco).setMeshoptDecoder(MeshoptDecoder);
async function mesh(bytes){
 const gl=await loader.parseAsync(strip(bytes),'');let m;gl.scene.traverse(o=>{if(!m&&o.isSkinnedMesh)m=o;});return m;
}
test('V9 asset retains exact authored hierarchy bind data, UVs, no extra eye object and same bounding silhouette',()=>{
 const a=json(high),b=json(v9);assert.deepEqual(a.nodes,b.nodes);assert.deepEqual(a.skins,b.skins);
 assert.equal(b.meshes.length,a.meshes.length);assert.equal(b.meshes[0].primitives.length,1);
 assert.equal(b.accessors[0].count,13911);assert.equal(b.accessors[5].count/3,18793);
 assert.ok(b.meshes[0].primitives[0].attributes._S9!=null);
 for(let i=0;i<3;i++){assert.ok(Math.abs(a.accessors[0].min[i]-b.accessors[0].min[i])<.001);assert.ok(Math.abs(a.accessors[0].max[i]-b.accessors[0].max[i])<.001);}
 assert.ok(v9.length<2700000);assert.equal(json(low).accessors[0].count,7728);
});
test('hollow shader adds only jaw lining and ivory grain; retains original teeth callback and no eye emission',()=>{
 const mat=new T.MeshStandardMaterial(),p={_performance:{mouth:{value:new T.Vector4()},face:{value:new T.Vector4()}}};
 mat.customProgramCacheKey=()=> 'teeth-old';mat.onBeforeCompile=s=>{s.uniforms.skeletonTeeth={value:0};s.vertexShader='attribute vec3 skeletonBind;\n'+s.vertexShader;};
 prestigeFinish(mat,p);
 const s={uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'#include <map_fragment>\n#include <opaque_fragment>'};mat.onBeforeCompile(s);
 assert.equal(s.uniforms.skeletonTeeth.value,0);assert.equal(s.uniforms.skMouth,p._performance.mouth);
 assert.equal((s.vertexShader.match(/attribute vec3 skeletonBind/g)||[]).length,1);
 assert.doesNotMatch(s.fragmentShader,/skLight|skIris|skGlint|ghostLight|eyeball|skGlow/);
 assert.match(s.fragmentShader,/vSkData.z>.5/);
 assert.match(s.vertexShader,/skMouth.x/);
 assert.equal(mat.customProgramCacheKey(),'teeth-old|prestige-v9-hollow-ivory');
});
test('reversible V9 crown scalp pad does not cover empty skull and restores prior visibility',()=>{
 const g=new T.BufferGeometry(),sync=hideLivingCrownPad(g),pad=new T.Object3D(),other=new T.Object3D();other.visible=false;
 sync({items:{head:{hairPad:pad}}});assert.equal(pad.visible,false);
 sync({items:{head:{hairPad:other}}});assert.equal(pad.visible,true);assert.equal(other.visible,false);
 g.dispose();assert.equal(other.visible,false);
});
for(const female of [false,true])test('V9 '+(female?'female':'male')+' retains original fitted limbs, two view arms and reversible prosthetic masks',async()=>{
 const old=await mesh(high),next=await mesh(v9),body=await mesh(data('pirate_'+(female?'female':'male')+'_v7_hi.glb'));
 const g=rebindSkeleton(next,body,female),legacy=rebindSkeleton(old,body,female),bones=body.skeleton;
 const a=g.attributes,p=a.position,j=a.skinIndex,w=a.skinWeight,model=new T.SkinnedMesh(g,next.material),original=new T.SkinnedMesh(legacy,old.material);
 model.bind(bones,body.bindMatrix);original.bind(bones,body.bindMatrix);
 assert.ok(p.array.every(Number.isFinite));assert.ok(j.array.every(v=>v<bones.bones.length));
 for(let i=0;i<w.count;i++)assert.ok(Math.abs(w.getX(i)+w.getY(i)+w.getZ(i)+w.getW(i)-1)<1e-5);
 for(const side of [-1,1]){
   const a=nativeViewArms(model,side,female),b=nativeViewArms(original,side,female);
   assert.ok(a.open.index.count>=300&&a.gun.index.count>=300);
   const extent=q=>{q.computeBoundingBox();return [...q.boundingBox.min.toArray(),...q.boundingBox.max.toArray()]};
   for(const key of ['open','gun'])assert.ok(extent(a[key]).every((v,i)=>Math.abs(v-extent(b[key])[i])<.0001),key);
 }
 const all=g.index.count;
 g.syncWardrobe({items:{handL:{id:'hook_l'},legR:{id:'peg_r'},boots:{id:'boots_buckle'}}});
 assert.ok(g.drawRange.count<all-500);
 g.syncWardrobe({items:{boots:{id:'sandals'}}});assert.equal(g.drawRange.count,all);
 const ear=new T.SkinnedMesh(new T.BoxGeometry(.015,.02,.02));const oldEar=ear.geometry;
 g.syncWardrobe({items:{ears:{obj:ear}}});assert.notEqual(ear.geometry,oldEar);g.dispose();assert.equal(ear.geometry,oldEar);
});
test('no V9 GLB prefetch, no changes to Prestige unlock, gold teeth still opt in',()=>{
 assert.doesNotMatch(read('sw.js'),/skeleton_player_v9\.glb/);
 assert.match(read('sw.js'),/skeletonV9\.js/);
 assert.match(read('js/onfoot/skinChoice.js'),/skeleton: valid && p.skeletonUnlocked === true/);
 assert.match(read('js/onfoot/bonePirate.js'),/id==='tooth_gold'\?1:id==='grill_gold'\?2:id==='grill_diamond'\?3:0/);
});
