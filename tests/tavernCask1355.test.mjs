import {test} from 'node:test';
import assert from 'node:assert/strict';
import {furnishings} from '../js/tavern/furniture.js';
import {casks,hit} from '../js/tavern/layout.js';

for(const low of [false,true])test(`real ${low?'Low':'High'} tavern casks have bowed closed-profile staves, aligned UVs and preserved footprint`,()=>{
 const n=low?10:14,rows=low?5:7,shellCount=rows*(n+1),seamCount=n*(rows-1)*4,shells=[],seams=[];
 const mesh=(p,ix,uv,color,mat,us,vs)=>{
  if(mat!=='wood')return;
  const one=casks.find(([x,z])=>{for(let i=0;i<p.length;i+=3)if(Math.hypot(p[i]-x,p[i+2]-z)>.61||p[i+1]<.007||p[i+1]>1.322)return false;return true;});
  if(!one)return;
  if(p.length/3===shellCount)shells.push({p,ix,uv,us,vs,one});
  if(!low&&p.length/3===seamCount)seams.push({p,ix,uv,one});
 };
 furnishings({low,mesh,box(){},cyl(){},beam(){},ball(){},rand:()=>.5});
 assert.equal(shells.length,casks.length);assert.equal(seams.length,low?0:casks.length);
 for(const {p,ix,uv,us,vs,one:[x,z]}of shells){
  assert.equal(ix.length/3,2*n*(rows-1));assert.equal(us,1.18);assert.equal(vs,.66);
  assert.ok(ix.every(i=>i>=0&&i<shellCount));assert.ok(uv.every(Number.isFinite));
  const radius=k=>Math.hypot(p[k*(n+1)*3]-x,p[k*(n+1)*3+2]-z);
  const y=k=>p[k*(n+1)*3+1];
  assert.equal(y(0),.008);assert.equal(y(rows-1),1.321);
  assert.ok(radius(Math.floor(rows/2))>.60&&radius(0)<.48&&radius(rows-1)<.49);
  for(let k=0;k<rows;k++){const a=k*(n+1)*3,b=a+n*3;assert.ok(Math.hypot(p[a]-p[b],p[a+1]-p[b+1],p[a+2]-p[b+2])<1e-7);}
  assert.ok(hit(x,z,.31,.78),'existing cask collision retained');
 }
 for(const {ix} of seams)assert.equal(ix.length/3,2*n*(rows-1));
 const newTri=2*n*(rows-1)*(low?1:2),oldTri=8*n+(low?0:24*n);
 assert.ok(newTri<=oldTri);
});
