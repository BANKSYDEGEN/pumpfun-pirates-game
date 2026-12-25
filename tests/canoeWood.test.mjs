import './helpers/threeRegister.mjs';
import test from 'node:test';
import * as T from 'three';
import assert from 'node:assert/strict';
import {makeCanoeMesh} from '../js/dock/canoe.js';

test('canoe keeps its merged hull, floor, thwarts and gunwales with one shared oak tile',()=>{
 const old=globalThis.document, oldCanvas=globalThis.HTMLCanvasElement;
 const ctx=new Proxy({}, {get:(_,key)=>key==='createLinearGradient'?()=>({addColorStop(){}}):()=>{}});
 let tiles=0;
 globalThis.document={createElement(){tiles++;return {width:0,height:0,getContext:()=>ctx};}};
 globalThis.HTMLCanvasElement=class{};
 try{
  const own=makeCanoeMesh(),peer=makeCanoeMesh(),wait=own.clone(true);
  const parts=['canoe-oak','canoe-thwart','canoe-rail'];
  const counts=[[509,2232],[706,1068],[200,1152]],shaders=[],keys=[];
  let texture;
  for(const [i,name] of parts.entries()){
   const a=own.getObjectByName(name),b=peer.getObjectByName(name),c=wait.getObjectByName(name);
   assert.equal(a.material,b.material);assert.equal(a.material,c.material);
   assert.equal(a.geometry,c.geometry);
   const t=a.material.map;texture??=t;
   assert.equal(t,texture);assert.equal(a.material.emissiveMap,t);
   assert.ok(a.material.emissiveIntensity>0 && a.material.emissiveIntensity<.30);
   assert.deepEqual([a.geometry.attributes.position.count,a.geometry.index.count],counts[i]);
   assert.equal(a.geometry.attributes.uv.count,counts[i][0]);
   assert.ok(a.geometry.attributes.uv.array.every(Number.isFinite));
   assert.equal(a.material.side,T.DoubleSide);
   assert.equal(a.material.shadowSide,i===0?null:T.BackSide);
   const shader={...T.ShaderLib.phong,uniforms:{}};a.material.onBeforeCompile(shader);shaders.push(shader);
   keys.push(a.material.customProgramCacheKey());assert.equal(shader.uniforms.canoeFrontOnly.value,i===0?0:1);
   assert.match(shader.fragmentShader,/if\(canoeFrontOnly>\.5&&!gl_FrontFacing\)discard/);
  }
  assert.equal(new Set(keys).size,1);assert.equal(new Set(shaders.map(s=>s.fragmentShader)).size,1);assert.equal(new Set(shaders.map(s=>s.uniforms.canoeFrontOnly)).size,3);
  assert.equal(tiles,1);
  assert.deepEqual([texture.image.width,texture.image.height],[512,256]);
  const uv=own.getObjectByName('canoe-oak').geometry.attributes.uv;
  for(const start of [0,145]){
   // Grain direction follows the bow while the seam wraps across the section.
   assert.ok(uv.getX(start+11)>uv.getX(start));assert.equal(uv.getX(start+1),uv.getX(start));
   assert.ok(uv.getY(start+1)>uv.getY(start));assert.equal(uv.getY(start+11),uv.getY(start));
  }
  assert.ok(uv.getX(295)>uv.getX(290));assert.ok(uv.getY(294)>uv.getY(290));
  const rail=own.getObjectByName('canoe-rail').geometry.attributes.uv;
  assert.ok(rail.getX(4)>rail.getX(0));assert.ok(rail.getY(3)>rail.getY(0));
  const bench=own.getObjectByName('canoe-thwart').geometry.attributes, top=[];
  for(let i=0;i<bench.position.count;i++){
   if(Math.abs(bench.position.getY(i)-.425)<.00002 && Math.abs(bench.position.getZ(i)+1.81)<.00002&&bench.normal.getY(i)>.99)
    top.push([bench.position.getX(i),bench.uv.getX(i),bench.uv.getY(i)]);
  }
  top.sort((a,b)=>a[0]-b[0]);
  assert.equal(top.length,2);assert.ok(top[1][1]>top[0][1]);assert.equal(top[1][2],top[0][2]);
 }finally{
  globalThis.document=old;globalThis.HTMLCanvasElement=oldCanvas;
 }
});
