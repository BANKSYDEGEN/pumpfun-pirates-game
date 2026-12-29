import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {createHash} from 'node:crypto';
import {cooperageCaskGeometry,createRumWorks,registerRumWorks} from '../js/island/areas/rumWorks.js';
function hash(g){const h=createHash('sha256');for(const n of Object.keys(g.attributes).sort()){const a=g.attributes[n].array;h.update(n);h.update(Buffer.from(a.buffer,a.byteOffset,a.byteLength));}if(g.index){const a=g.index.array;h.update(Buffer.from(a.buffer,a.byteOffset,a.byteLength));}return h.digest('hex');}
test('coopered rack cask closes the ends without overlap or increased triangles',()=>{
 const g=cooperageCaskGeometry(),p=g.attributes.position,n=g.attributes.normal,uv=g.attributes.uv,I=g.index.array;
 assert.equal(I.length/3,96);g.computeBoundingBox();
 for(const [dim,value]of [['x',.47],['y',.69],['z',.47]])assert.ok(Math.abs(g.boundingBox.max[dim]-value)<1e-6&&Math.abs(g.boundingBox.min[dim]+value)<1e-6);
 assert.ok(p.array.every(Number.isFinite)&&n.array.every(Number.isFinite)&&uv.array.every(Number.isFinite));
 for(let i=0;i<I.length;i+=3){const a=new T.Vector3().fromBufferAttribute(p,I[i]),b=new T.Vector3().fromBufferAttribute(p,I[i+1]),c=new T.Vector3().fromBufferAttribute(p,I[i+2]);const normal=new T.Vector3().subVectors(b,a).cross(new T.Vector3().subVectors(c,a));assert.ok(normal.length()>.001);assert.ok(normal.dot(new T.Vector3().fromBufferAttribute(n,I[i]))>0);}
 for(let i=0;i<4;i++){const a=i*13,b=a+12;assert.ok(Math.hypot(p.getX(a)-p.getX(b),p.getY(a)-p.getY(b),p.getZ(a)-p.getZ(b))<1e-6);assert.equal(uv.getX(a),0);assert.equal(uv.getX(b),1);}
 g.dispose();
});
test('actual Rum Works retains previous near and far triangle budgets and all registered blockers',()=>{
 const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
 const expectedHash={true:{near:'f9c29969690089bec62b388c1b65947d966d317b71af7d510f0424468cc018c4',far:'55f10f9ea8fd28c1127fa871529e70d7d616cf31df88e1b0b9ab5e7f569b5bd0'},false:{near:'7953030121fe32aed0ec52a00fc4faf5bcec0152c892181ee3d37367d6c99441',far:'b8701dfb3ab0fb1e9c4d6aaf243749aa4e92fc38d48bafbfc9a2e90331e98625'}};
 const expected={true:[4580,6068,3396,108,1572,568,48,14,384,140],false:[9672,12236,7840,108,4544,856,288,30,384,140]};
 for(const low of [true,false]){
  const {near,far}=createRumWorks({H:()=>20,low});const mesh=[];
  near.traverse(o=>{if(o.isMesh)mesh.push(o)});assert.deepEqual(mesh.map(m=>(m.geometry.index?.count??m.geometry.attributes.position.count)/3),expected[low]);
  assert.equal(mesh.filter(m=>m.name==='rum_works_wood').length,1);
  const blocks=[];registerRumWorks({addBox:(...p)=>blocks.push(['box',...p]),addCirc:(...p)=>blocks.push(['circ',...p])});assert.equal(blocks.length,31);assert.equal(digest(blocks),'09ffa18beae5a1c5b60de20eeda69e2cba3e955bc84fabffd302fa69c4cb66c6');
  // A distinct Far building is retained, not accidentally replaced by High art.
  assert.equal(far.name,'rum_works_distant');assert.ok(far.children.length>0);
  const makeRecord=m=>({name:m.name,tri:(m.geometry.index?.count??m.geometry.attributes.position.count)/3,sha:hash(m.geometry)});
  assert.equal(digest(mesh.filter(m=>low||m.name!=='rum_works_wood').map(makeRecord)),expectedHash[low].near);
  const farRecords=[];far.traverse(m=>{if(m.isMesh)farRecords.push(makeRecord(m))});assert.equal(digest(farRecords),expectedHash[low].far);
 }
});
