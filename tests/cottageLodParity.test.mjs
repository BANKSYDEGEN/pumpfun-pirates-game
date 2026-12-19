import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import area,{ COTTAGES, COL_SIZES, WELL, WELL_RIM } from '../js/island/areas/cottages.js';
const ctx={MATS:{toon:new T.MeshBasicMaterial({vertexColors:true}),glow:new T.MeshBasicMaterial({vertexColors:true})},OUT:{plain:new T.MeshBasicMaterial()},low:false,H:(x,z)=>10+.02*(x+380)+.011*(z+135)};
const meshes=g=>{const a=[];g.traverse(o=>{if(o.isMesh)a.push(o)});return a;};
const tris=o=>(o.geometry.index?.count??o.geometry.attributes.position.count)/3;
const m0=g=>meshes(g).find(o=>o.userData.bucket==='toon');
const color=(...v)=>new T.Color(...v);
const roofs=[0xc8552e,0xb8472a,0xd2693a,0xa94428].map(h=>new T.Color(h));
function roofBounds(mesh){
 const b=new T.Box3(),p=mesh.geometry.attributes.position,c=mesh.geometry.attributes.color;
 const v=new T.Vector3();
 for(let i=0;i<c.count;i++){
  const k=color(c.getX(i),c.getY(i),c.getZ(i));
  if(roofs.some(x=>Math.abs(k.r-x.r)+Math.abs(k.g-x.g)+Math.abs(k.b-x.b)<.00002)) b.expandByPoint(v.fromBufferAttribute(p,i));
 }
 return b;
}
test('far cottages retain identical pitched roof extents, red hues and visible mass using one merged material batch',()=>{
 assert.equal(typeof area.buildFar,'function');
 const far=area.buildFar(ctx),near=area.build({...ctx,farPreview:far}).near;
 assert.equal(meshes(far).length,1);
 assert.ok(tris(m0(far))<1000, String(tris(m0(far))));
 assert.ok(tris(m0(far))<tris(m0(near))*.35);
 const a=roofBounds(m0(near)),b=roofBounds(m0(far));
 for(const p of ['min','max'])assert.ok(a[p].distanceTo(b[p])<.001,`${p} roof bounding box changed`);
});
test('cold proxy reuses the same object on near load and does not participate in collision registration',()=>{
 const p=area.buildFar(ctx),b=area.build({...ctx,farPreview:p});assert.equal(b.far,p);
 assert.equal(b.near.name,'area_cottages');assert.equal(b.far.name,'area_cottages_far');
 const calls={boxes:[],circs:[],pois:[],interact:[]};
 area.register({poi:(...x)=>calls.pois.push(x),addBox:(...x)=>calls.boxes.push(x),addCirc:(...x)=>calls.circs.push(x),INTERACT:calls.interact});
 assert.deepEqual(calls.boxes,COTTAGES.map(c=>[c.x,c.z,...COL_SIZES[c.kind],c.ry]));
 assert.deepEqual(calls.circs[0],[WELL.x,WELL.z,1.5]);
 assert.ok(calls.interact.some(p=>p.x===WELL_RIM.x&&p.z===WELL_RIM.z));
});
