import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {instantiateFlightParrot,animateParrot,perchParrot} from '../js/parrotFlight.js';
THREE.TextureLoader.prototype.load=()=>new THREE.Texture();
const bytes=readFileSync(new URL('../assets/pirates/items/v7/parrot_flight.glb',import.meta.url));
const gltf=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).register(()=>({name:'EXT_texture_webp',loadTexture:()=>Promise.resolve(new THREE.Texture())})).parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
test('Actual macaw bones: glide and power recovery remain finite and smooth, perched pose still anchored',()=>{
 const bird=instantiateFlightParrot(gltf);const mesh=bird.getObjectByProperty('isSkinnedMesh',true), box=new THREE.Box3(), root=bird.position.clone(),v=new THREE.Vector3(),a=new THREE.Vector3();
 let maxEdge=0,maxStep=0;
 for(const glide of [0,.45,1])for(const bank of [-.6,0,.6]){
  let last=null;
  for(let i=0;i<180;i++){
   const t=i/120;
   animateParrot(bird,t,{glide,bank,drive:.85,effort:1.13,brake:0});
   bird.updateMatrixWorld(true);mesh.skeleton.update();
   const positions=[];box.makeEmpty();
   for(let n=0;n<mesh.geometry.attributes.position.count;n++){
    mesh.getVertexPosition(n,v).applyMatrix4(mesh.matrixWorld);
    assert.ok(Number.isFinite(v.x+v.y+v.z));positions.push(v.x,v.y,v.z);box.expandByPoint(v);
   }
   if(last)for(let n=0;n<positions.length;n+=3)maxStep=Math.max(maxStep,a.set(positions[n]-last[n],positions[n+1]-last[n+1],positions[n+2]-last[n+2]).length());
   maxEdge=Math.max(maxEdge,...box.getSize(v).toArray());last=positions;assert.ok(root.equals(bird.position));
  }
 }
 assert.ok(maxEdge<1.5,'bounded actual macaw dimensions '+maxEdge);
 assert.ok(maxStep<.13,'no per-frame mesh teleport '+maxStep);
 perchParrot(bird,1.1);assert.equal(bird.userData.toes.value,0);
 assert.ok(Math.abs(bird.userData.flightBones.body.rotation.x)<.0001);bird.userData.dispose();
});
