import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { BONES,swimPose } from '../js/onfoot/swimPose.js';
function body() {
 const scene=new THREE.Group();
 for(const name of BONES){const b=new THREE.Bone();b.name=name;if(name.startsWith('forearm.'))b.position.x=name.endsWith('.L')?.2:-.2;scene.add(b);}
 return {scene};
}
test('lying settles immediately and get-up releases the lie pose on its first standing frame',()=>{
 const p=body();
 assert.equal(swimPose(p,'lie',1/60),true);p.post();assert.equal(p._sw.w,1);
 assert.equal(swimPose(p,'idle',1/60),false);assert.equal(p._sw.w,0);
 assert.equal(swimPose(p,'lie',1/60),true);assert.equal(p._sw.w,1);
 assert.equal(swimPose(p,'walk',1/60),false);assert.equal(p._sw.w,0);
});
test('ordinary swim/ladder/sit still blend normally',()=>{
 for(const state of ['tread','swim','ladder','sit']){
  const p=body();assert.equal(swimPose(p,state,1/60),true);assert.ok(p._sw.w>0&&p._sw.w<1);
  const w=p._sw.w;swimPose(p,state,1/60);assert.ok(p._sw.w>w);
 }
});
