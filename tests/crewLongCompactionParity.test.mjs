import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {compactLongCrew,compactLongCrewForDetail} from '../js/crewNativeV7.js';

// Exact released v1192 reference, intentionally kept independent.
function compactLongCrewLegacy(source, step=.10) {
 const A=source.attributes,P=A.position,I=A.aInfo,O=A.aOrigin,K=A.aPart,C=A.color,U=A.uv;
 const remap=new Int32Array(P.count).fill(-1),pick=[],indices=[],map=new Map();
 const orig=O.array,info=I.array,pp=P.array,cc=C.array,uv=U.array,part=K.array;
 const inv=1/step,cell=v=>Math.round(v*inv)+64,shade=v=>Math.round(v*5);
 let last=-1;
 for(let i=0;i<P.count;i++){
  const j=i*3,k=i*4;
  if(last<0||orig[j]!==orig[last*3]||orig[j+1]!==orig[last*3+1]||orig[j+2]!==orig[last*3+2]||info[k]!==info[last*4]||info[k+1]!==info[last*4+1]||info[k+2]!==info[last*4+2]||info[k+3]!==info[last*4+3]){last=i;map.clear();}
  if(part[i]>=4.5)continue; // telescope / wheel are below useful pixel size
  const slot=uv[i*2]<-.5?-1:Math.floor(uv[i*2]*.5);
  const x=cell(pp[j]),y=cell(pp[j+1]),z=cell(pp[j+2]),r=shade(cc[j]),g=shade(cc[j+1]),b=shade(cc[j+2]);
  // All normal crew materials/coordinates fit these packed integer fields.
  // Rare outliers retain an exact string key rather than wrapping.
  const key=x>=0&&x<128&&y>=0&&y<128&&z>=0&&z<128&&r>=0&&r<8&&g>=0&&g<8&&b>=0&&b<8
   ? ((((((part[i]*8+slot+1)*128+x)*128+y)*128+z)*8+r)*8+g)*8+b
   : [part[i],slot,x,y,z,r,g,b].join(',');
  let id=map.get(key);
  if(id===undefined){id=pick.length;map.set(key,id);pick.push(i);}
  remap[i]=id;
 }
 const unique=new Set(),ix=source.index.array,n=pick.length;
 for(let i=0;i<ix.length;i+=3){
  const a=remap[ix[i]],b=remap[ix[i+1]],c=remap[ix[i+2]];
  if(a<0||b<0||c<0||a===b||b===c||c===a)continue;
  const x=Math.min(a,b,c),y=x===a?b:x===b?c:a,z=x===a?c:x===b?a:b;
  const key=n<200000?(x*n+y)*n+z:x+','+y+','+z;
  if(unique.has(key))continue;unique.add(key);indices.push(a,b,c);
 }
 const geometry=new THREE.BufferGeometry(),versions={};
 function sync(){
  for(const [name,attr] of Object.entries(source.attributes)){
   if(versions[name]===attr.version)continue;
   let dst=geometry.getAttribute(name);
   if(!dst){dst=new THREE.BufferAttribute(new attr.array.constructor(pick.length*attr.itemSize),attr.itemSize,attr.normalized);geometry.setAttribute(name,dst);}
   for(let i=0;i<pick.length;i++)for(let j=0;j<attr.itemSize;j++)dst.array[i*attr.itemSize+j]=attr.array[pick[i]*attr.itemSize+j];
   dst.needsUpdate=true;versions[name]=attr.version;
  }
 }
 sync();geometry.setIndex(indices);geometry.boundingSphere=source.boundingSphere?.clone()||null;
 return {geometry,source,sync};
}

function sourceFrom(rows,indices){
 const g=new THREE.BufferGeometry();
 for(const [name,size,at] of [['position',3,0],['normal',3,1],['color',3,2],['uv',2,3],['aPart',1,4],['aOrigin',3,5],['aInfo',4,6]]){
  g.setAttribute(name,new THREE.Float32BufferAttribute(rows.flatMap(r=>r[at]),size));
 }
 g.setIndex(indices);g.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,2,0),30);
 return g;
}
function row(p,uv=0,part=0,col=[.1,.2,.4],origin=[0,0,0],info=[0,1,.2,0],tag=0){
 return [p,[tag,1,0],col,[uv,tag],[part],origin,info];
}
function compare(a,b){
 const ga=a.geometry,gb=b.geometry;
 assert.equal(ga.index.array.constructor,gb.index.array.constructor);
 assert.deepEqual(ga.index.array,gb.index.array);
 assert.deepEqual(ga.boundingSphere,gb.boundingSphere);
 assert.deepEqual(Object.keys(ga.attributes),Object.keys(gb.attributes));
 for(const k of Object.keys(ga.attributes)){
  const x=ga.attributes[k],y=gb.attributes[k];
  assert.equal(x.array.constructor,y.array.constructor);
  assert.equal(x.normalized,y.normalized);assert.equal(x.itemSize,y.itemSize);
  assert.deepEqual(new Uint8Array(x.array.buffer,x.array.byteOffset,x.array.byteLength),new Uint8Array(y.array.buffer,y.array.byteOffset,y.array.byteLength),k);
 }
}
test('exact LOD output with packed-band overlaps, outliers, seam winding and live updates',()=>{
 const rows=[
  row([0,0,0],0,0),row([0,0,0],-1,.125,[.1,.2,.4],[0,0,0],[0,1,.2,0],1),
  row([-6.4,0,0],0,.0625),row([0,0,0],0,0), // fractional band collides with existing packed numeric key
  row([1,0,0],0,0),row([0,1,0],0,0),row([1,1,0],0,0),
  row([9,0,0],8,0,[2,.2,.1]),row([9,0,0],8,0,[2,.2,.1],[0,0,0],[0,1,.2,0],1),
  row([1,1,0],100,0),row([1,1,0],-3,-1),row([.6,.7,0],1,NaN),row([.6,.7,0],1,NaN),
  row([1,1,0],0,5), // props always omitted
  row([0,0,0],0,0,[.1,.2,.4],[1,0,0]),row([1,0,0],0,0,[.1,.2,.4],[1,0,0]),row([0,1,0],0,0,[.1,.2,.4],[1,0,0]),
  row([0,0,0],0,0,[.1,.2,.4],[1,0,0],[0,1,.3,0]),row([1,0,0],0,0,[.1,.2,.4],[1,0,0],[0,1,.3,0]),row([0,1,0],0,0,[.1,.2,.4],[1,0,0],[0,1,.3,0])
 ];
 const indices=[0,4,5,4,5,1,5,2,4,0,5,4,3,4,6,7,4,5,8,4,5,9,10,4,11,4,5,12,4,5,13,4,5,14,15,16,17,18,19];
 const source=sourceFrom(rows,indices),a=compactLongCrewLegacy(source),b=compactLongCrew(source);
 compare(a,b);
 for(const k of ['color','aOrigin','aInfo']){const attr=source.attributes[k];for(let i=0;i<attr.count;i++)attr.setX(i,i/100);attr.needsUpdate=true;}
 a.sync();b.sync();compare(a,b);
 const vers=b.geometry.attributes.color.version;b.sync();assert.equal(b.geometry.attributes.color.version,vers);
 source.dispose();a.geometry.dispose();b.geometry.dispose();
});
test('pathological high-valence corner stays bounded; exact original winding and duplicate order retained',()=>{
 const rows=[row([0,0,0])],indices=[];
 for(let i=1;i<=90;i++)rows.push(row([.11*(i%10+1),.11*(Math.floor(i/10)+1),.11]));
 for(let i=1;i<90;i++){
  indices.push(0,i,i+1,i,i+1,0,i+1,0,i,0,i+1,i,0,i+1,i);
 }
 const source=sourceFrom(rows,indices),a=compactLongCrewLegacy(source),b=compactLongCrew(source);
 compare(a,b);assert.equal(b.geometry.index.count,89*2*3);
 source.dispose();a.geometry.dispose();b.geometry.dispose();
});
test('seeded mixed-role, UV and color clusters remain byte-exact over varied grid steps',()=>{
 let seed=0x8ebe1234;
 const r=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
 const rnd=a=>a[Math.floor(r()*a.length)];
 for(const step of [.1,.025,.9,3]){
  const rows=[],indices=[];
  for(let i=0;i<1500;i++){
   const origin=[Math.floor(i/300),0,0],info=[Math.floor(i/300)%3,1,.2,0];
   rows.push(row([rnd([-.2,.1,.2,1,2,10]),rnd([0,.1,.2,5]),rnd([0,.1,.9,3])],rnd([-1,-.2,0,1,3,4,8,16,999]),rnd([0,.0625,.5,1,2,4,5]),[rnd([0,.2,.5,1,3]),.2,.7],origin,info,r()));
   if(i%3===2)indices.push(i-2,i-1,i,i-1,i,i-2,i,i-1,i-2);
  }
  const source=sourceFrom(rows,indices),a=compactLongCrewLegacy(source,step),b=compactLongCrew(source,step);
  compare(a,b);source.dispose();a.geometry.dispose();b.geometry.dispose();
 }
});
test('foreign incomplete or bad indices retain exact legacy exceptional behaviour',()=>{
 const source=sourceFrom([row([0,0,0]),row([1,0,0]),row([0,1,0]),row([0,0,1])],[0,1,2,0,1,999,0,2,888,0,2,3,1,2]);
 const a=compactLongCrewLegacy(source),b=compactLongCrew(source);compare(a,b);
 source.dispose();a.geometry.dispose();b.geometry.dispose();
});

test('Low and mobile detail use the exact memory-conservative legacy bake; desktop High uses optimized bake',()=>{
 const source=sourceFrom([row([0,0,0]),row([1,0,0]),row([0,1,0]),row([0,0,1])],[0,1,2,0,2,3]);
 const old=Map.prototype.clear,paths=[];
 Map.prototype.clear=function(){const stack=new Error().stack;if(stack.includes('compactLongCrewLegacy'))paths.push('legacy');else if(stack.includes('compactLongCrew ('))paths.push('optimized');return old.call(this);};
 let low,high;
 try{low=compactLongCrewForDetail(source,true);assert.ok(paths.length&&paths.every(p=>p==='legacy'));paths.length=0;high=compactLongCrewForDetail(source,false);assert.ok(paths.length&&paths.every(p=>p==='optimized'));}
 finally{Map.prototype.clear=old;}
 compare(low,high);
 source.dispose();low.geometry.dispose();high.geometry.dispose();
});

test('only marked compact face paint retains exact alpha-mask UV triangles in either long crew path',()=>{
 const rows=[row([0,0,0],10.1),row([.001,0,0],10.2),row([0,.001,0],10.3),
             row([0,0,0],12.1),row([.001,0,0],12.2),row([0,.001,0],12.3)];
 const source=sourceFrom(rows,[0,1,2,3,4,5]);source.userData.crewPaintSlots=3;
 for(const low of [true,false]){
  const g=compactLongCrewForDetail(source,low).geometry;
  assert.deepEqual(g.attributes.uv.array,source.attributes.uv.array);
  assert.equal(g.index.count,6);g.dispose();
 }
 source.userData.crewPaintSlots=0;
 const base=compactLongCrewLegacy(source),actual=compactLongCrew(source);compare(base,actual);
 source.dispose();base.geometry.dispose();actual.geometry.dispose();
});
