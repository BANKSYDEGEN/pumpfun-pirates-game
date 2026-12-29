import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {compactTavernCylinder} from '../js/tavern/timbers.js';
const attrs=['position','normal','uv'];
const word=(a)=>new Uint32Array(a.array.buffer,a.array.byteOffset,a.array.length);
function verify(before,after){
 assert.equal(after.index.count,before.index.count);assert.deepEqual(after.groups,before.groups);
 for(const name of attrs){
  const a=before.attributes[name],b=after.attributes[name],aa=word(a),bb=word(b);assert.equal(a.itemSize,b.itemSize);
  for(let i=0;i<before.index.count;i++)for(let k=0;k<a.itemSize;k++)assert.equal(aa[before.index.array[i]*a.itemSize+k],bb[after.index.array[i]*b.itemSize+k]);
 }
}
test('all actual cap, bell, lantern and pole cylinder profiles retain exact ordered indexed vertex records',()=>{
 let removed=0;
 for(const n of [4,6,8,10,12,14,16,20,24])for(const ratio of [0,.1,.35,.7,1,1.3,2.1]){
  const before=new T.CylinderGeometry(ratio,1,1,n),after=compactTavernCylinder(before.clone());verify(before,after);
  assert.ok(after.attributes.position.count<=before.attributes.position.count);removed+=before.attributes.position.count-after.attributes.position.count;
  const repeat=compactTavernCylinder(after.clone());verify(after,repeat);assert.equal(repeat.attributes.position.count,after.attributes.position.count);
  before.dispose();after.dispose();repeat.dispose();
 }
 assert.ok(removed>300,'repeated exact cap vertices are actually removed');
});
test('coincident surface positions with distinct normals or UVs are not welded',()=>{
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([1,2,3,1,2,3,1,2,3,1,2,3],3));g.setAttribute('normal',new T.Float32BufferAttribute([0,1,0,0,1,0,0,0,1,0,1,0],3));g.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,0,0,0,0],2));g.setIndex([0,1,2,3,1,2]);
 const old=g.clone();compactTavernCylinder(g);assert.equal(g.attributes.position.count,3);verify(old,g);old.dispose();g.dispose();
});
