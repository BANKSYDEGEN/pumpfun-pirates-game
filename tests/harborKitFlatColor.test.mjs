import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { Kit,M } from '../js/island/kit.js';
test('flat timber/stone color uses single linear decode with identical painted and outlined vertices',()=>{
 const k=new Kit(),col=0xb06a36,geo=new T.BoxGeometry(1,2,3,3,5,9);
 const n=geo.index.count,t=M(1,2,3,1.1,.3,-.2,[1.2,.9,2]),p=new T.Color().set(col);
 const data=k.add(geo,col,{m:t});
 const a=data.attributes.color.array;
 assert.equal(data.attributes.position.count,n);
 for(let i=0;i<a.length;i+=3)assert.deepEqual(Array.from(a.slice(i,i+3)),[p.r,p.g,p.b].map(Math.fround));
 assert.equal(data.attributes.aMat.array[0],2);
 assert.equal(k.out[0].g.attributes.position.count,n);
 assert.equal(k.pieces[0].key,'p0');assert.equal(k.pieces[0].o,0);
});
test('per-vertex paint, prepaint, sway, explicit material, AO and transform ownership remain independent',()=>{
 const k=new Kit(),fixed=0x8d97a5;
 const colors=[0x203030,0xffffff,0xabcdee];let sampled=0;
 const tri=new T.BufferGeometry();
 tri.setAttribute('position', new T.Float32BufferAttribute([0,0,0,1,0,0,0,1,0],3));
 tri.setAttribute('normal', new T.Float32BufferAttribute([0,0,1,0,0,1,0,0,1],3));
 const pre=tri.clone(); const old=new T.Float32BufferAttribute([.2,.4,.6,.3,.4,.5,.7,.1,.2],3);
 pre.setAttribute('color',old);
 const mat=M(2,3,4,1.1,.2,.4,[-1.2,.5,1.4]),matrix=mat.clone();
 M(100,200,300,0,0,0,2);
 assert.deepEqual(mat.elements,matrix.elements);
 assert.deepEqual(matrix.elements,new T.Matrix4().compose(new T.Vector3(2,3,4),new T.Quaternion().setFromEuler(new T.Euler(.2,1.1,.4,'YXZ')),new T.Vector3(-1.2,.5,1.4)).elements);
 const g=k.add(tri,(_,i)=>{sampled++;return colors[i];},{bucket:'sway',sway:(_,i)=>.25,mat:9,outline:false,m:mat});
 assert.equal(sampled,3);
 for(let i=0;i<3;i++){
  const want=new T.Color(colors[i]);assert.deepEqual(Array.from(g.attributes.color.array.slice(i*3,i*3+3)),[want.r,want.g,want.b].map(Math.fround));
 }
 assert.deepEqual(Array.from(g.attributes.aSway.array),[.25,.25,.25]);
 k.ao=()=>.5;
 const res=k.add(pre,fixed,{keepPaint:true,outline:false});
 assert.equal(res.attributes.color,old);
 assert.deepEqual(Array.from(old.array.slice(0,3)),[.2,.4,.6].map(x=>Math.fround(Math.fround(x)*.5)));
 assert.equal(res.attributes.aMat.array[0],3);
});
