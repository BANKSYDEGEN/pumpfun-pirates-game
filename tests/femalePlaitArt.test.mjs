import './helpers/threeRegister.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { nodeDraco } from './helpers/armDraco.mjs';
import { femaleV8PlaitMask, femaleHairCover } from '../js/pirateGLB.js';
import { refineFemalePlait,plaitTone,PLAIT_NEUTRAL } from '../js/femalePlait.js';
async function body(lod){
 const raw=readFileSync(new URL('../assets/pirates/pirate_female_v7_'+lod+'.glb',import.meta.url));
 const loader=new GLTFLoader().setDRACOLoader(nodeDraco).setMeshoptDecoder(MeshoptDecoder);
 loader.register(()=>({name:'geometryTest',loadMaterial:()=>Promise.resolve(new T.MeshBasicMaterial())}));
 const gltf=await loader.parseAsync(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength),'');
 let mesh;gltf.scene.traverse(o=>{if(o.isSkinnedMesh&&o.geometry.attributes._tint)mesh=o;});return mesh.geometry;
}
const quant=(P,i)=>[P.getX(i),P.getY(i),P.getZ(i)].map(x=>Math.round(x*20000)).join(',');
for(const lod of ['hi','lo','crew'])test('verified '+lod+' original connected plait: no scalp/tie color edits, continuous tapered weave',async()=>{
 const g=await body(lod),P=g.attributes.position,N=g.attributes.normal,L=femaleV8PlaitMask(g),C=femaleHairCover(g),F=refineFemalePlait(P,N,L,C);
 assert(F&&C&&L);const A=F.position,B=F.normal,R=F.relief;assert.equal(A.count,P.count);assert.equal(R.itemSize,3);assert.equal(R.count,P.count);assert(R.normalized);
 let changed=0,short=9,baseMin=9,maxRatio=0,minRatio=9,phaseSeam=0,dyMax=0,reliefed=0;
 const known=new Map(),p0=new T.Vector3(),p1=new T.Vector3(),q0=new T.Vector3(),q1=new T.Vector3();
 for(let i=0;i<P.count;i++){
  const x=P.getX(i),y=P.getY(i),z=P.getZ(i),w=L.getX(i);
  if(!w||y>=.78){assert.equal(A.getX(i),x);assert.equal(A.getY(i),y);assert.equal(A.getZ(i),z);assert.equal(B.getX(i),N.getX(i));assert.equal(B.getY(i),N.getY(i));assert.equal(B.getZ(i),N.getZ(i));}
  else{changed++;dyMax=Math.max(dyMax,A.getY(i)-y);if(w>.95){short=Math.min(short,A.getY(i));baseMin=Math.min(baseMin,y)}}
  if(!w||y>=.78||C.getX(i)<.5){assert.equal(R.array[3*i],PLAIT_NEUTRAL);assert.equal(R.getZ(i),0);}
  else{if(R.getZ(i)>0)reliefed++;const k=quant(P,i),old=known.get(k),r=[R.getX(i),R.getY(i),R.getZ(i)];if(old){assert.deepEqual(r,old);phaseSeam++;}else known.set(k,r)}
  assert(Number.isFinite(A.getX(i)+A.getY(i)+A.getZ(i)+B.getX(i)+B.getY(i)+B.getZ(i)));
 }
 for(let i=0;i<g.index.count;i+=3){const ids=[g.index.getX(i),g.index.getX(i+1),g.index.getX(i+2)];for(let j=0;j<3;j++){
  const a=ids[j],b=ids[(j+1)%3];if(L.getX(a)<.95||L.getX(b)<.95||P.getY(a)>.74||P.getY(b)>.74)continue;
  const d=p0.fromBufferAttribute(P,a).distanceTo(p1.fromBufferAttribute(P,b));if(d<.0005)continue;
  const r=q0.fromBufferAttribute(A,a).distanceTo(q1.fromBufferAttribute(A,b))/d;maxRatio=Math.max(maxRatio,r);minRatio=Math.min(minRatio,r);
 }}
 assert(short-baseMin>.065&&short-baseMin<.09);assert(dyMax<.09);assert(reliefed>400&&phaseSeam>0);assert(minRatio>.60&&maxRatio<1.36);
 console.log(lod,{changed,short,baseMin,maxRatio,minRatio,phaseSeam,reliefed,bytes:R.array.byteLength});
 assert.equal(plaitTone(PLAIT_NEUTRAL),1);assert(plaitTone(20)>.7&&plaitTone(184)<1.2);
});
