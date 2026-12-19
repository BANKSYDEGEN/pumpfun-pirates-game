import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.location={search:''};
const {chunkGeo}=await import('../js/island/foot.js');

test('D3 cliff shares one lighting normal at every coincident edge vertex across LODs',()=>{
 function read(g){
   const p=g.attributes.position,n=g.attributes.normal,out=new Map();
   for(let i=0;i<p.count;i++) if(p.getX(i)===20&&!out.has(p.getZ(i))) {
     const norm=[n.getX(i),n.getY(i),n.getZ(i)];
     assert.ok(Math.abs(Math.hypot(...norm)-1)<1e-5);
     out.set(p.getZ(i),[p.getY(i),...norm]);
   }
   return out;
 }
 const geos=[1,2,4].map(lod=>[chunkGeo(2,2,lod),chunkGeo(3,2,lod)]);
 for(const [l,r,count] of [[0,0,81],[0,1,41],[1,2,21]]){
   const a=read(geos[l][0]), b=read(geos[r][1]);let n=0;
   for(const [z,v] of a) if(b.has(z)){assert.deepEqual(v,b.get(z),`z=${z}`);n++}
   assert.equal(n,count);
 }
});
