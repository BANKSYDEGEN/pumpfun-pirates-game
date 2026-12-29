import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {joinery} from '../js/tavern/timbers.js';
import {stampMainWheelChandelier} from '../js/tavern/hall.js';
const ctx={fillRect(){},scale(){},translate(){}};
globalThis.document={createElement:()=>({getContext:()=>ctx})};
test('eight actual carpenter spokes end inside the existing center wheel rim and hub',()=>{
 const beams=[],hubs=[];const j={beam:(...a)=>beams.push(a),cyl:(...a)=>hubs.push(a)};
 assert.equal(stampMainWheelChandelier(j,true),false);assert.equal(beams.length+hubs.length,0);
 assert.equal(stampMainWheelChandelier(j,false),true);assert.equal(beams.length,8);assert.equal(hubs.length,3);
 for(const [a,b,w,h,,mat] of beams){
  assert.equal(mat,'wood');assert.equal(a[1],5.9-.018);assert.equal(b[1],a[1]);
  assert.ok(Math.abs(Math.hypot(a[0],a[2]-3.78)-.13)<1e-9);
  assert.ok(Math.abs(Math.hypot(b[0],b[2]-3.78)-(1.82-.03))<1e-9);
  assert.ok(w<.091&&h<.091);
 }
 for(const [x,,z] of hubs){assert.equal(x,0);assert.equal(z,3.78)}
});
function batch(low,add){
 const p=new T.Group(),map=new Map([['wood',new T.Texture()],['metal',new T.Texture()]]),j=joinery(p,low,map);
 j.box(1,2,3,1,1,1,0x995321,'wood');j.box(4,5,6,1,1,1,0xe2af62,'metal');
 if(add)stampMainWheelChandelier(j,low);j.finish();
 return {p,j};
}
test('same original vertex/index bytes and material draw count; only High gains 232 triangles',()=>{
 for(const low of [true,false]){
  const a=batch(low,false),b=batch(low,true);assert.equal(a.p.children.length,2);assert.equal(b.p.children.length,2);
  let delta=0;
  for(let i=0;i<2;i++){
   const x=a.p.children[i],y=b.p.children[i];assert.equal(x.name,y.name);delta+=(y.geometry.index.count-x.geometry.index.count)/3;
   for(const attr of ['position','normal','uv','color']){
    const u=x.geometry.attributes[attr].array,v=y.geometry.attributes[attr].array;assert.deepEqual(v.slice(0,u.length),u);if(low)assert.equal(v.length,u.length);
   }
   assert.deepEqual(y.geometry.index.array.slice(0,x.geometry.index.count),x.geometry.index.array);if(low)assert.equal(y.geometry.index.count,x.geometry.index.count);
  }
  assert.equal(delta,low?0:232);
  for(const q of [a,b]){q.j.dispose();q.p.traverse(o=>{o.geometry?.dispose();o.material?.dispose()})}
 }
});
