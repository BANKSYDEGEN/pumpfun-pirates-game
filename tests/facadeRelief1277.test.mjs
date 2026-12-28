import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {createHash} from 'node:crypto';
import {catalog,houseGeometry} from '../js/island/townHouses.js';
import {libMaterial,libApply} from '../js/island/libTex.js';
const bytes=a=>Buffer.from(a.array.buffer,a.array.byteOffset,a.array.byteLength);
const byOld=[0,1,2,3,4,5,6,7,8,9,10,11,12];
const mask={17:1,18:2,19:4,20:6,21:7};
test('relief IDs are confined to High vacant facades; remapped geometry retains original immutable baseline',()=>{
 const digest=createHash('sha256');
 for(const low of [false,true])for(const spec of catalog()){
  const g=houseGeometry(spec,low),uv=g.attributes.uv;
  digest.update(JSON.stringify([spec,low,g.attributes.position.count,g.index.count,g.boundingBox.min.toArray(),g.boundingBox.max.toArray()]));
  digest.update(bytes(g.index));
  const ids=new Set();
  for(let i=0;i<uv.count;i++){
   const tag=Math.floor(uv.getX(i)*16);
   ids.add(tag);
   if(low)assert.ok(byOld.includes(tag));
   else if(tag>12)assert.ok(tag>=17&&tag<=21&&uv.getX(i)>1);
  }
  if(!low)assert.ok(ids.has(19));
  if(low)for(const a of Object.values(g.attributes))digest.update(bytes(a));
 }
 assert.equal(digest.digest('hex'),'0484a2285bc50585a21346946597440a70365a069daf37fef2cd8577f52f564b');
});
test('High shared library maps only reserved generated-home codes; Low shaders keep legacy path',()=>{
 const high=libMaterial(new T.MeshToonMaterial(),false),low=libMaterial(new T.MeshToonMaterial(),true);
 const fixture=()=>({uniforms:{},vertexShader:'#include <common>\n#include <begin_vertex>',fragmentShader:'#include <common>\n#include <color_fragment>\n#include <normal_fragment_maps>'});
 const h=fixture(),l=fixture();high.onBeforeCompile(h);low.onBeforeCompile(l);
 assert.match(h.fragmentShader,/libL>=16 && libL<=20/);
 assert.match(h.fragmentShader,/libL==16\?0:libL==17\?1:libL==18\?3:libL==19\?5:6/);
 assert.match(h.vertexShader,/vLibC\.x == 7\.0 \|\| vLibC\.x == 21\.0/);
 assert.doesNotMatch(l.fragmentShader,/facadeRelief/);
 assert.doesNotMatch(l.vertexShader,/vLibC\.x == 21\.0/);
 assert.match(high.customProgramCacheKey(),/_lib_walk_h_facade1$/);
 assert.match(low.customProgramCacheKey(),/_lib_walk_l$/);
 assert.equal(Object.keys(h.uniforms).sort().join(','),Object.keys(l.uniforms).sort().join(','));
 assert.equal(Object.keys(mask).length,5);
});
