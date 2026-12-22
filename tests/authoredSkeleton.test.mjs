import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {nodeDraco} from './helpers/armDraco.mjs';
import {rebindSkeleton} from '../js/onfoot/bonePirate.js';
import {nativeViewArms} from '../js/nativeViewArm.js';
globalThis.self??=globalThis;
const loader=new GLTFLoader().setDRACOLoader(nodeDraco).setMeshoptDecoder(MeshoptDecoder)
  .register(()=>({name:'EXT_texture_webp',loadTexture:()=>Promise.resolve(new T.Texture())}));
const asset=path=>readFile(new URL('../assets/pirates/'+path,import.meta.url));
const json=b=>JSON.parse(b.subarray(20,20+b.readUInt32LE(12)));
const viewBytes=(b,i)=>{const v=json(b).bufferViews[i],o=28+b.readUInt32LE(12)+(v.byteOffset||0);return b.subarray(o,o+v.byteLength);};
const source=await asset('skeleton_npc/skeleton_npc_rigged.glb');
const low=await asset('skeleton_npc/skeleton_player_lo.glb');
const high=await asset('skeleton_npc/skeleton_player_hi.glb');
function stripTextures(bytes){
  const d=json(bytes), old=bytes.readUInt32LE(12);
  delete d.textures;delete d.images;delete d.samplers;
  d.materials=d.materials.map(()=>({}));
  let s=JSON.stringify(d);s+=' '.repeat((4-s.length%4)%4);
  const h=Buffer.from(bytes.subarray(0,20));
  h.writeUInt32LE(s.length,12);h.writeUInt32LE(bytes.length-old+s.length,8);
  const b=Buffer.concat([h,Buffer.from(s),bytes.subarray(20+old)]);
  return b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);
}
async function meshFor(bytes){
  const gltf=await loader.parseAsync(stripTextures(bytes),'');let mesh;
  gltf.scene.traverse(o=>{if(!mesh&&o.isSkinnedMesh)mesh=o;});
  return {mesh,...gltf};
}
function accessor(b,i){
  const a=json(b).accessors[i],view=viewBytes(b,a.bufferView),start=a.byteOffset||0;
  const width={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16}[a.type];
  const component={5120:1,5121:1,5122:2,5123:2,5125:4,5126:4}[a.componentType];
  const size=a.count*width*component;
  const {bufferView,byteOffset,...shape}=a;
  return {shape,data:view.subarray(start,start+size)};
}
for(const [name,packed,cap] of [['Low',low,600000],['High',high,2050000]])test(name+' lazy download retains authored mesh and bind data byte-for-byte',()=>{
  const d=json(source),p=json(packed);
  assert.deepEqual(p.skins[0].joints,d.skins[0].joints);
  assert.deepEqual(p.nodes,d.nodes);
  const A=d.meshes[0].primitives[0], B=p.meshes[0].primitives[0];
  for(const k of ['POSITION','NORMAL','TEXCOORD_0','JOINTS_0','WEIGHTS_0'])
    assert.deepEqual(accessor(source,A.attributes[k]),accessor(packed,B.attributes[k]),k);
  assert.deepEqual(accessor(source,A.indices),accessor(packed,B.indices));
  assert.deepEqual(accessor(source,d.skins[0].inverseBindMatrices),accessor(packed,p.skins[0].inverseBindMatrices));
  assert.ok(packed.length<cap);
  assert.equal(p.images.length,name==='Low'?1:3);
});
for(const female of [false,true])for(const lod of ['lo','hi'])test((female?'female':'male')+' '+lod+' game rig keeps fitted original geometry, motion, wardrobe and both source arm silhouettes',async()=>{
  const authored=(await meshFor(lod==='lo'?low:high)).mesh;
  const {mesh:body,scene,animations}=await meshFor(await asset('pirate_'+(female?'female':'male')+'_v7_'+lod+'.glb'));
  const g=rebindSkeleton(authored,body,female),s=authored.geometry;
  const b=new T.SkinnedMesh(g,authored.material);body.parent.add(b);b.bind(body.skeleton,body.bindMatrix);
  const pos=g.attributes.position,si=g.attributes.skinIndex,sw=g.attributes.skinWeight;
  assert.equal(pos.count,7728);
  assert.equal(g.index.count,30000);
  assert.deepEqual(g.index.array,s.index.array);
  assert.deepEqual(g.attributes.uv.array,s.attributes.uv.array);
  assert.deepEqual(g.attributes.skeletonBind.array,s.attributes.position.array);
  assert.ok(g.boundingBox.min.y>-.025&&g.boundingBox.max.y<1.45);
  for(let i=0;i<pos.count;i++){
    let w=0;
    for(let j=0;j<4;j++){assert.ok(si.getComponent(i,j)<body.skeleton.bones.length);w+=sw.getComponent(i,j);}
    assert.ok(Math.abs(w-1)<1e-5);
  }
  const installed={handL:{id:'hook_l'},legR:{id:'peg_r'},boots:{id:'boots_buckle'}};
  const gear={items:installed};g.syncWardrobe(gear);
  assert.ok(g.drawRange.count<g.index.count-500&&g.drawRange.count>22000);
  g.syncWardrobe({items:{boots:{id:'sandals'}}});
  assert.equal(g.drawRange.count,g.index.count);
  assert.deepEqual(g.userData.baseIndex.array,s.index.array);
  const ear=new T.SkinnedMesh(new T.BoxGeometry(.01,.03,.01).translate(.2,1,.03));
  const oldEar=ear.geometry;
  g.syncWardrobe({items:{ears:{obj:ear}}});
  assert.notEqual(ear.geometry,oldEar);
  assert.ok(ear.geometry.attributes.position.getX(0)<oldEar.attributes.position.getX(0)-.024);
  g.syncWardrobe({items:{}});assert.equal(ear.geometry,oldEar);
  g.syncWardrobe({items:{ears:{obj:ear}}});
  g.dispose();assert.equal(ear.geometry,oldEar);
  for(const side of [-1,1]){
    const a=nativeViewArms(b,side,female);
    assert.equal(a.source,b); assert.ok(a.open.index.count>=300);
    assert.ok(a.gun.index.count>=300);assert.notDeepEqual(a.open.attributes.position.array,a.gun.attributes.position.array);
  }
  scene.updateMatrixWorld(true);b.skeleton.update();
  const out=new T.Vector3();
  const v=i=>b.applyBoneTransform(i,out.fromBufferAttribute(pos,i)).clone();
  const samples=Array.from({length:40},(_,i)=>i*170);
  const before=samples.map(v);
  const mixer=new T.AnimationMixer(scene);
  mixer.clipAction(animations.find(a=>a.name==='run')).play();
  mixer.update(.32);scene.updateMatrixWorld(true);b.skeleton.update();
  const moved=samples.map((i,j)=>v(i).distanceTo(before[j]));
  assert.ok(moved.filter(x=>x>.025).length>=10);
});
