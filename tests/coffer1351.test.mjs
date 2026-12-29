import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {makeChest,chestTime} from '../js/props.js';
const ctx=new Proxy({}, {get(target,key){if(key==='createLinearGradient')return ()=>({addColorStop(){}});return target[key]??(()=>{});},set(target,key,v){target[key]=v;return true;}});
globalThis.document={createElement:()=>({getContext:()=>ctx})};
const meshes=c=>{const out=[];c.traverse(x=>{if(x.isMesh)out.push(x)});return out;};
test('normal & map drop retain distinct original marker beams, map metadata, and clone isolation',()=>{
 const normal=makeChest(),other=makeChest(), map=makeChest({map:true});
 assert.equal(normal.userData.shared,true);assert.equal(other.userData.shared,true);assert.equal(map.userData.shared,true);assert.equal(map.userData.mapDrop,true);assert.equal(normal.userData.mapDrop,undefined);
 const beams=(c)=>meshes(c).filter(m=>m.material.isShaderMaterial);
 assert.equal(beams(normal).length,1);assert.equal(beams(map).length,1);
 assert.equal(beams(normal)[0].material,beams(other)[0].material);assert.notEqual(beams(map)[0].material,beams(normal)[0].material);
 assert.equal(beams(normal)[0].geometry,beams(map)[0].geometry);
 assert.equal(beams(normal)[0].geometry.parameters.height,26);assert.deepEqual(beams(map)[0].scale.toArray(),[1.35,1.5,1.35]);
 assert.match(beams(normal)[0].material.fragmentShader,/vec3\(1.5, 1.05, 0.45\)/);
 assert.match(beams(map)[0].material.fragmentShader,/vec3\(1.9, 0.22, 0.16\)/);
 chestTime(4.25);assert.equal(beams(normal)[0].material.uniforms.uTime.value,4.25);assert.equal(beams(map)[0].material.uniforms.uTime.value,4.25);
 beams(normal)[0].visible=false;assert.equal(beams(other)[0].visible,true);
 const ring=meshes(map).find(x=>x.geometry.type==='RingGeometry');assert.ok(ring);assert.equal(ring.geometry.parameters.innerRadius,1.5);assert.equal(ring.geometry.parameters.outerRadius,2.0);
});
test('shared hollow body, fitted lid and deterministic compact coin instances remain separate per clone',()=>{
 const a=makeChest(),b=makeChest(),map=makeChest({map:true});
 const ia=meshes(a).filter(m=>m.isInstancedMesh),ib=meshes(b).filter(m=>m.isInstancedMesh),im=meshes(map).filter(m=>m.isInstancedMesh);
 assert.deepEqual(ia.map(m=>m.count),[22,6]);assert.deepEqual(im.map(m=>m.count),[22,6]);
 for(let i=0;i<ia.length;i++){
  assert.equal(ia[i].geometry,ib[i].geometry);assert.equal(ia[i].geometry,im[i].geometry);assert.equal(ia[i].material,ib[i].material);assert.notEqual(ia[i].instanceMatrix,ib[i].instanceMatrix);assert.deepEqual(ia[i].instanceMatrix.array,im[i].instanceMatrix.array);assert.ok([...ia[i].instanceMatrix.array].every(Number.isFinite));assert.ok(ia[i].boundingSphere.radius>0);
 }
 const body=a.children[0],lid=a.children[1];
 assert.equal(body.geometry,b.children[0].geometry);assert.equal(lid.geometry,b.children[1].geometry);
 assert.equal(body.material,lid.material);assert.equal(body.material.vertexColors,true);
 const pos=body.geometry.attributes.position;
 assert.ok([...pos.array].every(Number.isFinite));assert.ok([...body.geometry.attributes.normal.array].every(Number.isFinite));
 assert.ok(Array.from({length:pos.count},(_,i)=>pos.getY(i)).some(y=>Math.abs(y-.77)<1e-5));
 assert.ok(lid.rotation.x<-.55);
 const hinge=new T.Vector3(0,0,-.58).applyEuler(lid.rotation).add(lid.position);
 assert.ok(hinge.distanceTo(new T.Vector3(0,.99,-.56))<1e-6);
 assert.ok(meshes(a).length<27,'compact art must cut calls');
});
