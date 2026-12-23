import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {register} from 'node:module';
register('./helpers/threeLoader.mjs',import.meta.url);
const T=await import('three');
const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js');
const {MeshoptDecoder}=await import('three/addons/libs/meshopt_decoder.module.js');
const {useMaleUltra,maleV8Geometry,maleMotion,stepMaleMotion,setShoulderFit,fitMovingBeard}=await import('../js/pirateV8Ultra.js');
const {locomotionClip}=await import('../js/onfoot/locomotion.js');
const {applyV8Finish}=await import('../js/pirateGLB.js');

// Use the existing asset, skipping image decoding in Node. Test the same
// Meshopt positions, joint weights, UV splits and clips as the WebGL loader.
async function load(){
  const path=new URL('../assets/pirates/pirate_male_v7_hi.glb',import.meta.url);
  const raw=readFileSync(path), bytes=raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength);
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  loader.register(()=>({name:'physicsOnly',loadMaterial:()=>Promise.resolve(new T.MeshBasicMaterial())}));
  const prev=globalThis.self;
  let asset;
  try{globalThis.self=globalThis;asset=await loader.parseAsync(bytes,'');}
  finally{if(prev===undefined)delete globalThis.self;else globalThis.self=prev}
  let mesh;asset.scene.traverse(o=>{if(o.isSkinnedMesh)mesh=o});
  return {mesh,asset};
}
test('only high-detail male V8 gets the PC Ultra finish',()=>{
  const p={v8:true,lod:'hi',female:false},flags={ultra:true};
  assert.ok(useMaleUltra(p,flags));
  for(const mod of [{female:true},{v8:false},{lod:'lo'}])assert.ok(!useMaleUltra({...p,...mod},flags));
  for(const mod of [{ultra:false},{phoneMode:true},{compact:true}])assert.ok(!useMaleUltra(p,{...flags,...mod}));
  const shader=ultra=>applyV8Finish({fragmentShader:'#include <opaque_fragment>'},false,false,ultra).fragmentShader;
  assert.doesNotMatch(shader(false),/vHollow8/); assert.match(shader(true),/vHollow8/);
  assert.doesNotMatch(shader(true),/sampler2D|texture2D/);
});
test('shoulders stay local, weights normalize, no change to the saved head, UVs or original mesh',async()=>{
  const {mesh}=await load(),src=mesh.geometry;
  const orig=src.attributes.position.array.slice(),J=src.attributes.skinWeight.array.slice();
  const profile=maleV8Geometry(mesh);
  const {view,bare,dressed}=profile;
  assert.equal(profile,maleV8Geometry(mesh));assert.notEqual(view,src);
  assert.equal(view.index,src.index);assert.equal(view.attributes.uv,src.attributes.uv);
  const P=src.attributes.position;
  let changes=0, peak=0;
  for(let j=0;j<P.count;j++){
    const x=P.getX(j),y=P.getY(j),z=P.getZ(j);
    const d=Math.hypot(bare.position.getX(j)-x,bare.position.getY(j)-y,bare.position.getZ(j)-z);
    if(d>0){assert.ok(y>.60&&y<.833&&Math.abs(x)>.064&&Math.abs(x)<.308&&Math.abs(z)<.114);changes++;peak=Math.max(d,peak)}
    const sum=[0,1,2,3].reduce((s,k)=>s+bare.skinWeight.getComponent(j,k),0);
    assert.ok(Math.abs(sum-1)<.00001);
    const normal=new T.Vector3().fromBufferAttribute(bare.normal,j);
    assert.ok(Number.isFinite(normal.x+normal.y+normal.z));
  }
  assert.ok(changes>300&&peak<.022);
  const local=new T.BufferGeometry();
  setShoulderFit(profile,local,true);assert.equal(local.attributes.position,P);
  assert.equal(local.attributes.skinWeight,dressed.skinWeight);assert.equal(view.attributes.position,bare.position);
  setShoulderFit(profile,local,false);assert.equal(local.attributes.position,bare.position);
  assert.equal(local.attributes.skinWeight,bare.skinWeight);
  assert.deepEqual(src.attributes.position.array,orig);assert.deepEqual(src.attributes.skinWeight.array,J);
});
test('walk and run drive small, separate tip offsets with no idle oscillator',async t=>{
  const {asset,mesh}=await load(),root=mesh.skeleton.bones.find(b=>b.name==='root');
  const mixer=new T.AnimationMixer(asset.scene);
  for(const rate of [30,60,120]){
    const peaks=[];
    for(const name of ['idle','walk','run','steer','cannon']){
      mixer.stopAllAction();let clip=asset.animations.find(a=>a.name===name);
      if(name==='walk'||name==='run')clip=locomotionClip(clip);
      mixer.clipAction(clip).reset().play();
      const m=maleMotion(root),dt=1/rate;
      let hair=0,beard=0;
      for(let k=0;k<rate*3;k++){
        mixer.update(dt);stepMaleMotion(m,dt,name);
        hair=Math.max(hair,Math.abs(m.uniform.value.x));beard=Math.max(beard,Math.abs(m.uniform.value.y));
      }
      if(name==='walk'||name==='run'){
        assert.ok(beard>.001&&hair>beard&&hair<.013&&beard<.012);
        peaks.push(hair);
        t.diagnostic(rate+' Hz '+name+' peak hair / beard '+hair.toFixed(5)+' / '+beard.toFixed(5));
      }else assert.equal(hair+beard,0);
      for(let k=0;k<rate/2;k++)stepMaleMotion(m,dt,'idle');
      assert.deepEqual(m.uniform.value.toArray(),[0,0]);
    }
    assert.ok(peaks[1]>peaks[0]);
  }
});
test('a covered head or face suppresses the matching bounce and a stale frame resets it',()=>{
  const root={position:{y:.405}},m=maleMotion(root);
  stepMaleMotion(m,.016,'run');root.position.y=.38;
  stepMaleMotion(m,.016,'run','run',true,false);
  assert.equal(m.uniform.value.x,0);assert.ok(m.uniform.value.y>0);
  stepMaleMotion(m,.016,'run','run',false,true);
  assert.ok(m.uniform.value.x>0);assert.equal(m.uniform.value.y,0);
  stepMaleMotion(m,.9,'run');assert.deepEqual(m.uniform.value.toArray(),[0,0]);
});
test('accessory beard keeps the material hook and reads its own wearer motion',()=>{
  for(const id of ['beard_forked','beard_black','beard_moustache']){
    const m=maleMotion(null),mesh=new T.Mesh(new T.BufferGeometry(),new T.MeshToonMaterial());
    mesh.material.onBeforeCompile=s=>{s.original=true};
    fitMovingBeard(mesh,id,m);
    const s={vertexShader:'#include <begin_vertex>',fragmentShader:'#include <opaque_fragment>',uniforms:{}};
    mesh.material.onBeforeCompile(s);
    assert.ok(s.original);assert.equal(s.uniforms.uV8Bounce,m.uniform);
    assert.match(s.vertexShader,/fringe8\*uV8Bounce.y/);
  }
});

