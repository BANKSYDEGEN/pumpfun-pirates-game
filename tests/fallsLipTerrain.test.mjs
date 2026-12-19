import test from 'node:test';
import assert from 'node:assert/strict';
import {register} from 'node:module';
import * as T from '../vendor/three-0.165.0/build/three.module.min.js';
register('./helpers/threeLoader.mjs',import.meta.url);

global.location={search:'?coast=1&roundedlip=0'};
const old=await import('../js/island/foot.js?baseline');
global.location={search:'?coast=1'};
const cur=await import('../js/island/foot.js?refined');
const coord=(x,z)=>[Math.floor((x-cur.TERRAIN.X0)/(cur.TERRAIN.G*cur.TERRAIN.CH)),Math.floor((z-cur.TERRAIN.Z0)/(cur.TERRAIN.G*cur.TERRAIN.CH))];
const chunks=[...new Set([-292,-284,-276,-268,-260,-252,-244].flatMap(x=>[-228,-220,-212,-204,-196,-188,-184].map(z=>coord(x,z).join(','))))].map(s=>s.split(',').map(Number));
const make=(build,step)=>chunks.map(([a,b])=>new T.Mesh(build.chunkGeo(a,b,step),new T.MeshBasicMaterial()));
function height(meshes,x,z) {
 const r=new T.Raycaster(new T.Vector3(x,300,z),new T.Vector3(0,-1,0));return r.intersectObjects(meshes)[0]?.point.y;
}

test('NW waterfall refinement reduces mesh height discrepancy without moving the on-foot terrain',()=>{
 for(let z=-234;z<-182;z+=.5)for(let x=-300;x<-240;x+=.5)assert.equal(cur.H(x,z),old.H(x,z));
 for(const step of [1,2]){
  const src=make(old,step),dst=make(cur,step);
  const count=list=>list.reduce((n,o)=>n+o.geometry.index.count/3,0);
  assert.ok(count(dst)>count(src));
  assert.ok(count(dst)-count(src)<=1500);
  let oldError=0,newError=0;
  for(let z=-225;z<-186;z+=2)for(let x=-289;x<-248;x+=2){
   const expected=cur.H(x,z), a=height(src,x,z),b=height(dst,x,z);
   assert.ok(Number.isFinite(a)&&Number.isFinite(b));
   oldError+=Math.abs(a-expected);newError+=Math.abs(b-expected);
  }
  console.info({step, addedTriangles:count(dst)-count(src), oldError, newError});
  assert.ok(newError<oldError*.55, JSON.stringify({step,oldError,newError}));
 }
});

test('far LOD and unrelated geometry are bit-identical, while saved height and paint keys remain authoritative',()=>{
 for(const step of [4,8])for(const [a,b] of chunks){
  const before=old.chunkGeo(a,b,step),after=cur.chunkGeo(a,b,step);
  assert.deepEqual(after.index.array,before.index.array);
  assert.deepEqual(after.attributes.position.array,before.attributes.position.array);
 }
 for(const step of [1,2]) for(const v of [[-232,-34],[-430,-90],[-165,-134],[-568,-201]]) {
  const [a,b]=coord(...v), before=old.chunkGeo(a,b,step), after=cur.chunkGeo(a,b,step);
  assert.deepEqual(after.index.array,before.index.array);
  assert.deepEqual(after.attributes.position.array,before.attributes.position.array);
 }
 const {X0,Z0,G,IDX}=cur.TERRAIN, x=-280,z=-216,key=IDX((x-X0)/G,(z-Z0)/G);
 const y=cur.H(x,z);
 cur.TERRAIN.set([[key,1.2]]);
 assert.ok(Math.abs(cur.H(x,z)-y-1.2)<1e-5);
 const paint=[4,.62];cur.TERRAIN.paint([[key,paint]]);
 assert.equal(cur.TERRAIN.dump()[key],120);
 assert.equal(cur.TERRAIN.dumpPaint()[key],4062);
 assert.ok(Math.abs(height(make(cur,2),x,z)-cur.H(x,z))<1e-4);
 cur.TERRAIN.set([[key,0]]);cur.TERRAIN.paint([[key,null]]);
 assert.equal(cur.H(x,z),y);
});
