import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {withoutLegacyBerthPlaques} from '../js/island/plazaShops.js';
for(const low of [false,true])test('real '+(low?'Low':'High')+' jetty GLB removes only old sign, retains timber floor and adjacent bollards',async()=>{
 const b=await readFile(new URL('../assets/island/docks'+(low?'_low':'')+'.glb',import.meta.url));
 const scene=(await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength),'')).scene;
 scene.updateMatrixWorld(true);
 for(let j=1;j<=5;j++){
  const C=scene.getObjectByName('dock_J'+j),y=[2.907,2.821,2.75,2.75,2.75][j-1];const oldZ=17-C.position.z;
  for(const lod of C.children){
   const ray=(x,z,h,far)=>new T.Raycaster(new T.Vector3(C.position.x+x,h,C.position.z+z),new T.Vector3(0,-1,0),0,far).intersectObject(lod,true);
   for(const x of [-4.6,4.6])assert.ok(ray(x,oldZ,y+3,2.8).length,'stock old plaque present');
   const inv=C.matrixWorld.clone().invert();let removed=0;
   lod.traverse(m=>{if(!m.isMesh)return;const n=m.geometry.index.count,g=withoutLegacyBerthPlaques(m.geometry,inv.clone().multiply(m.matrixWorld),y,oldZ);removed+=n-g.index.count;m.geometry=g;});
   assert.ok(removed>0);
   for(const x of [-4.6,4.6]){
    assert.equal(ray(x,oldZ,y+3,2.8).length,0,'old name plaque gone on '+C.name+' '+lod.name);
    assert.ok(ray(x,oldZ,y+.15,.30).length,'deck not cut');
    assert.ok(ray(x<0?-5.5:5.5,19-C.position.z,y+2,1.95).length,'adjacent bollard preserved');
   }
  }
 }
});
