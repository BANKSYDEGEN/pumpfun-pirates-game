import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import './helpers/threeRegister.mjs';
import {nodeDraco} from './helpers/armDraco.mjs';
const T=await import('three');
const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js');
const {MeshoptDecoder}=await import('three/addons/libs/meshopt_decoder.module.js');
const {femaleV8PlaitMask,femaleHairCover}=await import('../js/pirateGLB.js');
const {femaleUltraGeometry,setShoulderFit,createPerformance,stepPerformance,cueFace,cueMouth}=await import('../js/pirateV8Ultra.js');

async function femaleBody(){
  const raw=readFileSync(new URL('../assets/pirates/pirate_female_v7_hi.glb',import.meta.url));
  const bytes=raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength);
  const loader=new GLTFLoader().setDRACOLoader(nodeDraco).setMeshoptDecoder(MeshoptDecoder);
  loader.register(()=>({name:'noImageDecode',loadMaterial:()=>Promise.resolve(new T.MeshBasicMaterial())}));
  const old=globalThis.self; globalThis.self=globalThis;
  try {
    const {scene}=await loader.parseAsync(bytes,'');
    let mesh;scene.traverse(o=>{if(o.isSkinnedMesh&&o.geometry.attributes._tint)mesh=o;});return mesh.geometry;
  }finally{if(old===undefined)delete globalThis.self;else globalThis.self=old;}
}
test('female Ultra restores authored cloth fit without replacing independently bound hair/UVs',async()=>{
  const src=await femaleBody();
  src.setAttribute('_hairCover',femaleHairCover(src));
  src.setAttribute('_v8Plait',femaleV8PlaitMask(src));
  const orig=src.attributes.position.array.slice(),weights=src.attributes.skinWeight.array.slice();
  const profile=femaleUltraGeometry(src);
  assert.equal(profile,femaleUltraGeometry(src));assert.equal(profile.dressed.position,src.attributes.position);
  const {view,dressed,bare}=profile, P=src.attributes.position;
  let count=0,peak=0;
  for(let i=0;i<P.count;i++){
    const x=P.getX(i),y=P.getY(i),z=P.getZ(i),d=Math.hypot(bare.position.getX(i)-x,bare.position.getY(i)-y,bare.position.getZ(i)-z);
    if(d>0){
      count++;peak=Math.max(d,peak);
      assert.ok(Math.abs(x)>.081&&Math.abs(x)<.233&&y>.730&&y<.884&&Math.abs(z+.005)<.072);
      assert.ok(src.attributes._hairCover.getX(i)<=.001&&src.attributes._v8Plait.getX(i)<=.001);
    }
  }
  assert.ok(count>100&&peak<.012);
  const wornA=new T.BufferGeometry(),wornB=new T.BufferGeometry();
  for(const [k,a] of Object.entries(view.attributes)){wornA.setAttribute(k,a);wornB.setAttribute(k,a);}
  const fittedWeights=wornA.attributes.skinWeight.clone(),fittedJoints=wornA.attributes.skinIndex.clone();
  wornA.setAttribute('skinWeight',fittedWeights);wornA.setAttribute('skinIndex',fittedJoints);
  setShoulderFit(profile,wornA,true);
  assert.equal(wornA.attributes.position,dressed.position);assert.equal(wornA.attributes.normal,dressed.normal);
  assert.equal(wornB.attributes.position,bare.position);assert.equal(view.attributes.position,bare.position);
  assert.equal(wornA.attributes.skinWeight,fittedWeights);assert.equal(wornA.attributes.skinIndex,fittedJoints);
  assert.equal(wornA.attributes.uv,src.attributes.uv);
  assert.equal(wornA.attributes._v8Plait,src.attributes._v8Plait);
  setShoulderFit(profile,wornA,false);
  assert.equal(wornA.attributes.position,bare.position);assert.equal(wornA.attributes.normal,bare.normal);
  assert.deepEqual(src.attributes.position.array,orig);assert.deepEqual(src.attributes.skinWeight.array,weights);
});
test('paint/full covering keeps the approved pose; static dental pieces block only mouth motion until unequipped',()=>{
  const state=createPerformance();
  cueFace(state,'surprise');cueMouth(state,'aa');
  for(let n=0;n<20;n++)stepPerformance(state,.016,2,'idle',{faceCovered:true});
  assert.deepEqual(state.face.value.toArray(),[0,0,0,0]);assert.deepEqual(state.mouth.value.toArray(),[0,0,0,0]);
  for(let n=0;n<20;n++)stepPerformance(state,.016,2,'idle',{mouthCovered:true});
  assert.ok(state.face.value.x>.7);assert.equal(state.face.value.w,0);assert.deepEqual(state.mouth.value.toArray(),[0,0,0,0]);
  for(let n=0;n<20;n++)stepPerformance(state,.016,2,'idle');
  assert.ok(state.mouth.value.x>.7);assert.ok(state.face.value.w>.9);
  const pureViseme=createPerformance();
  cueMouth(pureViseme,'aa');
  for(let n=0;n<20;n++)stepPerformance(pureViseme,.016,0,'idle',{mouthCovered:true});
  assert.deepEqual(pureViseme.face.value.toArray(),[0,0,0,0],'a blocked viseme alone does not move the brows');
});
