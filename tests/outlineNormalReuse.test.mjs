import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const T=await import('three');
const {outlineFor}=await import('../js/toon.js');
function reference(g) {
  const {position:p,normal:src}=g.attributes;
  const m=new Map(),acc=[],ids=[];
  for(let i=0;i<p.count;i++){
    const k=[p.getX(i),p.getY(i),p.getZ(i)].map(v=>v.toFixed(3)).join(',');
    let a=m.get(k);if(a===undefined){a=acc.length;acc.push([0,0,0]);m.set(k,a);}
    acc[a][0]+=src.getX(i);acc[a][1]+=src.getY(i);acc[a][2]+=src.getZ(i);
    ids[i]=a;
  }
  return new Float32Array(ids.flatMap(a=>{const v=acc[a],l=Math.hypot(...v)||1;return v.map(c=>c/l);}));
}
test('rounded outline groups are byte-identical, with unchanged geometry ownership',()=>{
  const box=new T.BoxGeometry(2,3,4,7,3,4), indexed=new T.CylinderGeometry(1,2,3,14,10);
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute([0,0,0,.0001,0,0,1,0,0,1.0001,0,0],3));
  g.setAttribute('normal',new T.Float32BufferAttribute([1,0,0,-1,0,0,-1,0,0,0,1,0],3));
  for(const src of [box,indexed,indexed.toNonIndexed(),g]){
    const mesh=new T.Mesh(src), outline=outlineFor(mesh);
    assert.deepEqual(Buffer.from(outline.geometry.attributes.normal.array.buffer),Buffer.from(reference(src).buffer));
    assert.equal(outline.geometry.attributes.position,src.attributes.position);
    assert.equal(outline.geometry.index,src.index);
    assert.notEqual(outline.geometry,src);
    const next=outlineFor(mesh);
    assert.notEqual(next.geometry,outline.geometry);
    outline.geometry.dispose();assert.equal(next.geometry.attributes.normal.count,src.attributes.position.count);
    next.geometry.dispose();
  }
});
