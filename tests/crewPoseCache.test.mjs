import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { updateNativeCrew } from '../js/crewNativeV7.js';

// Load the actual shipped male V7 high rig and animation tracks. Remove
// image bindings only: Node has no image decoder, and this test compares
// actual sampled bones, matrices and palette bytes, not appearance.
async function realRig() {
 const bytes=await readFile(new URL('../assets/pirates/pirate_male_v7_hi.glb',import.meta.url));
 const len=bytes.readUInt32LE(12),j=JSON.parse(bytes.toString('utf8',20,20+len));
 delete j.images;delete j.textures;delete j.samplers;
 j.materials=j.materials.map(()=>({}));
 const raw=Buffer.from(JSON.stringify(j));const padded=Buffer.alloc((raw.length+3)&~3,32);raw.copy(padded);
 const bin=bytes.subarray(20+len);const head=Buffer.alloc(20);
 bytes.copy(head,0,0,12);head.writeUInt32LE(20+padded.length+bin.length,8);head.writeUInt32LE(padded.length,12);head.writeUInt32LE(0x4e4f534a,16);
 const glb=Buffer.concat([head,padded,bin]);
 return new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(glb.buffer.slice(glb.byteOffset,glb.byteOffset+glb.byteLength),'');
}
const gl=await realRig();
const seats=Array.from({length:24},(_,i)=>({o:[i%2?2:-2,0,Math.floor(i/2)-6],info:[i<18?0:i<22?1:i===22?2:3,i%2?1:-1,i/24,i<18?Math.floor(i/2):i<22?3:i===22?1.1:0],cap:i===23}));
const clips=Object.fromEntries(gl.animations.map(a=>[a.name,a]));
function fixture() {
 const actors=seats.map(seat=>{
  const root=SkeletonUtils.clone(gl.scene),body=root.getObjectByProperty('isSkinnedMesh',true);
  const head=root.getObjectByName('head')||body.skeleton.bones[2], gear=new T.Object3D();
  gear.position.set(.1,.2,.3);head.add(gear);root.updateMatrixWorld(true);
  const mixer=new T.AnimationMixer(root),counter={mixer:0,world:0,skin:0};
  for(const [o,n,k] of [[mixer,'update','mixer'],[root,'updateMatrixWorld','world'],[body.skeleton,'update','skin']]) {
   const orig=o[n].bind(o);o[n]=(...args)=>{counter[k]++;return orig(...args);};
  }
  return {seat,root,parts:[body,gear],mixer,skeleton:body.skeleton,motion:{},clip:'',action:null,counter};
 });
 const a=actors[0],width=a.skeleton.bones.length*4+3,stride=width*4;
 const draws=[new T.InstancedMesh(a.parts[0].geometry,new T.MeshBasicMaterial(),seats.length),new T.InstancedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial(),seats.length)];
 const mesh={material:{uniforms:{uFireP:{value:-100},uFireS:{value:-100},uGap:{value:.13},uDk:{value:new T.Vector4(0,1,1,1)},uDk2:{value:new T.Vector4(1,.5,0,0)},uS:{value:1.35},uCapOff:{value:0}}}};
 const Tm={p:{clips,_faceTick(){}},k:1,y0:0,meshes:[{source:{isSkinnedMesh:true},local:a.parts[0].matrixWorld.clone()},{source:{isSkinnedMesh:false}}]};
 return {mesh,batches:[{T:Tm,actors,draws,stride,data:new Float32Array(stride*seats.length),palette:new T.DataTexture(new Float32Array(stride*seats.length),width,seats.length,T.RGBAFormat,T.FloatType)}]};
}
const Y=new T.Vector3(0,1,0),q=new T.Quaternion(),pos=new T.Vector3(),scale=new T.Vector3(),mat=new T.Matrix4(),tmp=new T.Matrix4(),norm=new T.Matrix4();
function reference(state, motions) {
 const b=state.batches[0];
 for(let i=0;i<b.actors.length;i++){
  const a=b.actors[i],p=motions[i],clip=b.T.p.clips[p.clip]||b.T.p.clips.idle;
  if(a.clip!==p.clip){a.mixer.stopAllAction();a.action=a.mixer.clipAction(clip);a.action.play();a.clip=p.clip;}
  a.action.time=p.clip==='cannon'?T.MathUtils.clamp(p.at,0,Math.max(0,clip.duration-.001)):T.MathUtils.euclideanModulo(p.at,Math.max(.001,clip.duration));
  a.mixer.update(0);a.root.updateMatrixWorld(true);a.skeleton.update();b.data.set(a.skeleton.boneMatrices,i*b.stride);
  pos.set(p.x,p.y,p.z);q.setFromAxisAngle(Y,p.yaw);const k=p.hidden?1e-7:b.T.k*p.size;scale.setScalar(k);mat.compose(pos,q,scale);norm.makeTranslation(0,-b.T.y0,0);mat.multiply(norm);
  for(let j=0;j<b.draws.length;j++)b.draws[j].setMatrixAt(i,tmp.copy(mat).multiply(b.T.meshes[j].source.isSkinnedMesh?b.T.meshes[j].local:a.parts[j].matrixWorld));
 }
 b.palette.needsUpdate=true;for(const m of b.draws)m.instanceMatrix.needsUpdate=true;
}
function totals(state){return state.batches[0].actors.reduce((sum,a)=>sum+a.counter.mixer,0);}
test('native cached deck poses match full evaluation bit for bit with load, volley, moving, hidden captain and rescaled ship',()=>{
 const newState=fixture(),oldState=fixture();const b=newState.batches[0],ref=oldState.batches[0],u=newState.mesh.material.uniforms;
 let optMs=0,oldMs=0;
 for(let i=0;i<540;i++){
  const t=i/60;
  if(i===100)u.uFireP.value=t;if(i===270)u.uFireS.value=t;if(i===300)u.uCapOff.value=1;if(i===350)u.uCapOff.value=0;if(i===450)u.uS.value=2.1;
  let n=performance.now();updateNativeCrew(newState,t,1/60,i);optMs+=performance.now()-n;
  n=performance.now();reference(oldState,b.actors.map(a=>a.motion));oldMs+=performance.now()-n;
  assert.deepEqual(b.data,ref.data);
  for(let j=0;j<b.draws.length;j++)assert.deepEqual(b.draws[j].instanceMatrix.array,ref.draws[j].instanceMatrix.array);
 }
 const oldCalls=totals(oldState),newCalls=totals(newState);
 console.log(JSON.stringify({oldCalls,newCalls,removed:1-newCalls/oldCalls,oldMs,optMs}));
 assert.ok(newCalls<oldCalls*.6);
});
test('stationary cannon cohort does not repeatedly upload unchanged instance matrices or palette',()=>{
 const s=fixture(),b=s.batches[0];b.actors=b.actors.slice(0,18);
 updateNativeCrew(s,0,1/60,0);
 const versions=b.draws.map(m=>m.instanceMatrix.version),palette=b.palette.version;
 for(let i=1;i<=60;i++)updateNativeCrew(s,i/60,1/60,i);
 assert.deepEqual(b.draws.map(m=>m.instanceMatrix.version),versions);
 assert.equal(b.palette.version,palette);
 assert.equal(totals(s),18);
});
