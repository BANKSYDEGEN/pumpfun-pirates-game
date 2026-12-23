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

test('packed outline keys preserve exact ties, negative zero, limits and wide world coordinates',()=>{
  const values=[0,-0,.0001,-.0001,.0005,-.0005,65.53549,65.5355,65.53551,-65.53549,-65.5355,-65.53551,2500.0001,-2500.0002,1e21,-1e21];
  const eps=new Float64Array(1),u=new BigUint64Array(eps.buffer);
  let seed=0x1e5c3;
  for(let i=0;i<2048;i++){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const v=((seed%132000)-66000+.5)/1000;
    eps[0]=v;u[0]--;values.push(eps[0],v);u[0]+=2n;values.push(eps[0]);
  }
  for(const Type of [Float32Array,Float64Array]){
    const p=[],n=[];
    for(let i=0;i<values.length;i++)for(const [j,v] of [[0,values[i]],[1,Number(values[i].toFixed(3))],[2,values[i]+1e-10]]){
      p.push(v,values[i%16],values[i%11]);n.push(j===0?1:0,j===1?1:0,j===2?1:0);
    }
    const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(new Type(p),3));geo.setAttribute('normal',new T.Float32BufferAttribute(n,3));
    const mesh=new T.Mesh(geo),outline=outlineFor(mesh);
    assert.deepEqual(Buffer.from(outline.geometry.attributes.normal.array.buffer),Buffer.from(reference(geo).buffer));
    assert.equal(outline.geometry.attributes.position,geo.attributes.position);
    outline.geometry.dispose();geo.dispose();
  }
});
