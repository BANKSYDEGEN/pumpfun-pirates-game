import test from 'node:test';
import assert from 'node:assert/strict';
import { BufferGeometry, Float32BufferAttribute } from 'three';
import { coastCanopy } from '../js/island/coastalBotany.js';

function broadleaf() {
  const g=new BufferGeometry();
  g.setAttribute('position',new Float32BufferAttribute([
    .7,1.3,0, .51,-.05,0, 2.8,-.15,0, // detailed trunk & long buttress
    .12,4,.4, .2,4.2,.42, .3,3.9,.3, // trunk section not touching root
    .6,7,1.1, 1,7.8,1, 1.4,7.4,.9, // crown card
  ],3));
  g.setAttribute('color',new Float32BufferAttribute(new Float32Array(27).fill(.6),3));
  g.setAttribute('aMat',new Float32BufferAttribute([5,5,5,5,5,5,14,14,14],1));
  g.setAttribute('aCardUv',new Float32BufferAttribute(new Float32Array(18).fill(.7),2));
  g.setIndex([0,1,2,3,4,5,6,7,8]);g.computeVertexNormals();
  return g;
}
test('detailed broadleaf tucks only the authored outer low tip; no trunk/crown or topology change',()=>{
  const source=broadleaf(), detail=coastCanopy(source), old=source.attributes.position.array, dst=detail.attributes.position.array;
  assert.deepEqual(dst.slice(0,6),old.slice(0,6));
  assert.deepEqual(dst.slice(9),old.slice(9));
  assert.ok(dst[6]>1.42&&dst[6]<1.5);
  assert.ok(dst[7]<old[7]);
  assert.deepEqual(detail.attributes.aMat.array.slice(0,6),Float32Array.from([15,15,15,15,15,15]));
  assert.deepEqual(detail.attributes.aMat.array.slice(6),source.attributes.aMat.array.slice(6));
  assert.deepEqual(detail.attributes.aCardUv.array,source.attributes.aCardUv.array);
  assert.deepEqual(detail.index.array,source.index.array);
  assert.deepEqual(detail.attributes.normal.array.slice(9),source.attributes.normal.array.slice(9));
  assert.equal(coastCanopy(source),detail);
  assert.equal(source.attributes.aMat.getX(0),5);
});
test('Low/far retains its original geometry, normals, and cheaper material identifier',()=>{
  const source=broadleaf(), lod=coastCanopy(source,true);
  for(const name of ['position','aMat','normal','aCardUv'])assert.deepEqual(lod.attributes[name].array,source.attributes[name].array);
  assert.equal(coastCanopy(source,true),lod);
  assert.notEqual(lod,coastCanopy(source));
});
