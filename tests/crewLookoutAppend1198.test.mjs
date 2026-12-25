import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {mergeCrewLookout,addCrew,addLookout,applyShipCrewRoster} from '../js/crew.js';
import {crewPropGeometry} from '../js/crewProps.js';

function geom(n,indices,Type=T.Uint16BufferAttribute,morph=false){
  const g=new T.BufferGeometry();
  const p=new Float32Array(n*3),u=new Float32Array(n*2),c=new Uint8Array(n*3);
  for(let i=0;i<p.length;i++)p[i]=(i%17)-8;
  for(let i=0;i<u.length;i++)u[i]=(i%9)/8;
  for(let i=0;i<c.length;i++)c[i]=i%255;
  g.setAttribute('position',new T.BufferAttribute(p,3));
  g.setAttribute('uv',new T.BufferAttribute(u,2));
  g.setAttribute('color',new T.BufferAttribute(c,3,true));
  g.setIndex(new Type(indices,1));
  g.addGroup(0,indices.length,0);
  if(morph){g.morphTargetsRelative=true;g.morphAttributes.position=[new T.BufferAttribute(p.slice(),3)];}
  return g;
}
function attr(a,b){
 assert.equal(a.constructor,b.constructor); assert.equal(a.array.constructor,b.array.constructor);
 assert.equal(a.count,b.count);assert.equal(a.itemSize,b.itemSize);assert.equal(a.normalized,b.normalized);assert.equal(a.gpuType,b.gpuType);
 assert.deepEqual(a.array,b.array);
}
function compare(a,b){
 attr(a.index,b.index);
 assert.deepEqual(Object.keys(a.attributes),Object.keys(b.attributes));
 for(const k in a.attributes)attr(a.attributes[k],b.attributes[k]);
 assert.deepEqual(a.groups,b.groups);assert.equal(a.morphTargetsRelative,b.morphTargetsRelative);
 assert.deepEqual(Object.keys(a.morphAttributes),Object.keys(b.morphAttributes));
 for(const k in a.morphAttributes)for(let i=0;i<a.morphAttributes[k].length;i++)attr(a.morphAttributes[k][i],b.morphAttributes[k][i]);
 assert.deepEqual(a.drawRange,b.drawRange);assert.deepEqual(a.userData,b.userData);
}
test('typed append matches Three exact index class, width threshold, groups, attributes and morphs',()=>{
 for(const [n,old,extra,morph]of [[3,[0,1,2],[0,1,2],true],[65534,[0,1,2],[0],false],[65535,[0,1,2],[0],false],[3,[65535,0,1],[0],false],[3,[0,1,2],[0,1,2],false]]){
  const a=geom(n,old,n===3&&old[0]===0?T.Uint32BufferAttribute:T.Uint16BufferAttribute,morph),b=geom(3,extra,T.Uint16BufferAttribute,morph);
  const oldIndex=a.index.array.slice(),newIndex=b.index.array.slice();
  const x=mergeGeometries([a,b],false),y=mergeCrewLookout(a,b);
  compare(x,y);assert.deepEqual(a.index.array,oldIndex);assert.deepEqual(b.index.array,newIndex);
  a.dispose();b.dispose();x.dispose();y.dispose();
 }
});
test('foreign index normalized, modified getter, and unusual Uint8 use generic semantics',()=>{
 for(const mode of ['normalized','getter','uint8']){
  const a=geom(4,[0,1,2],mode==='uint8'?T.Uint8BufferAttribute:T.Uint16BufferAttribute),b=geom(3,[0,1,2]);
  if(mode==='normalized')a.index.normalized=true;
  if(mode==='getter'){const base=a.index.getX.bind(a.index);a.index.getX=i=>(base(i)+1)%4;}
  const x=mergeGeometries([a,b],false),y=mergeCrewLookout(a,b);compare(x,y);
  a.dispose();b.dispose();x.dispose();y.dispose();
 }
});
test('live addLookout retains old seats, exact prop spans, repeated reuse and disposal on roster rebuild',()=>{
 const body=new T.Group(),ship=new T.Group();ship.add(body);
 const lod=addCrew(ship,{guns:[{x:2,y:2,z:0,sx:1,i:0},{x:-2,y:2,z:0,sx:-1,i:0}],helm:{x:0,y:3,z:-2}});
 body.add(lod);let old=lod.children[0].geometry,oldDisposed=0;old.addEventListener('dispose',()=>oldDisposed++);
 const orig=old.index.array.slice();
 addLookout(ship,body,{at:{x:0,y:7,z:1},v:5});const first=lod.children[0].geometry;
 assert.equal(oldDisposed,1);assert.deepEqual(first.index.array.slice(0,orig.length),orig);
 const before=first.index.array.slice();let firstDisposed=0;first.addEventListener('dispose',()=>firstDisposed++);
 addLookout(ship,body,{at:{x:0,y:8,z:2},v:5});const second=lod.children[0].geometry;
 assert.equal(firstDisposed,1);assert.deepEqual(second.index.array.slice(0,before.length),before);
 assert.equal(lod.userData.seats.filter(c=>c.scope).length,2);
 const props=crewPropGeometry(second);assert.ok(props.index.count>0);props.dispose();
 let secondDisposed=0;second.addEventListener('dispose',()=>secondDisposed++);
 assert.equal(applyShipCrewRoster(body,{'port:1':'mara'}),true);assert.equal(secondDisposed,1);
 assert.equal(lod.userData.seats.filter(c=>c.scope).length,2);
 lod.children[0].geometry.dispose();
});
test('incompatible attributes/morphs/mixed indices retain exact Three null result; source ownership untouched',()=>{
 const saved=console.error;console.error=()=>{};
 try{
  for(const kind of ['attributes','morph','mixed']){
   const a=geom(4,[0,1,2]),b=geom(3,[0,1,2]);
   if(kind==='attributes')b.deleteAttribute('color');
   if(kind==='morph')b.morphTargetsRelative=true;
   if(kind==='mixed')b.setIndex(null);
   const old=a.index,other=b.index,ver=a.index.version,groups=a.groups.slice();
   assert.equal(mergeGeometries([a,b],false),null);assert.equal(mergeCrewLookout(a,b),null);
   assert.equal(a.index,old);assert.equal(b.index,other);assert.equal(a.index.version,ver);assert.deepEqual(a.groups,groups);
   a.dispose();b.dispose();
  }
 }finally{console.error=saved;}
});
test('large-only threshold bypasses generic index reads at 500k, with exact width at 65534/65535',()=>{
 const original=T.BufferAttribute.prototype.getX;
 for(const [base,corners,Type,fast]of [[65534,499998,T.Uint16BufferAttribute,false],[65534,500000,T.Uint16BufferAttribute,true],[65535,500000,T.Uint32BufferAttribute,true]]){
  // All old references are zero. Appended offset itself determines exact width.
  const a=geom(base,new Uint16Array(corners-1)),b=geom(1,[0]);
  const want=mergeGeometries([a,b],false);let reads=0;
  T.BufferAttribute.prototype.getX=function(i){if(this===a.index||this===b.index)reads++;return original.call(this,i);};
  let actual;try{actual=mergeCrewLookout(a,b);}finally{T.BufferAttribute.prototype.getX=original;}
  assert.ok(actual.index instanceof Type);assert.equal(reads,fast?0:corners);
  compare(want,actual);a.dispose();b.dispose();want.dispose();actual.dispose();
 }
});
