import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {joinery} from '../js/tavern/timbers.js';
import {setPhase,clearPhase} from '../js/skyCycle.js';
import {readFileSync} from 'node:fs';
const context={fillRect(){},scale(){},translate(){}};
globalThis.document={createElement:()=>({getContext:()=>context})};
test('the same live hall material follows shared noon, twilight and midnight at both detail tiers',()=>{
 for(const low of [false,true]){
  const parent=new T.Group(),j=joinery(parent,low);
  j.box(15,2,0,1,1,1,0xffffff,'plain');
  j.box(15,3,0,1,1,1,0xffdd88,'glow');
  j.finish();
  const mat=parent.children.find(o=>o.material.uniforms?.daylight).material;
  const glow=parent.children.find(o=>o.material.isMeshBasicMaterial).material;
  const orig=glow.color.getHex();
  try{
   setPhase(.5);j.light(1,0);assert.equal(mat.uniforms.daylight.value,1);
   setPhase(.25);j.light(2,0);assert.ok(mat.uniforms.daylight.value>0&&mat.uniforms.daylight.value<1);
   setPhase(.92);j.light(3,0);assert.equal(mat.uniforms.daylight.value,0);
   setPhase(.5);j.light(4,0);assert.equal(mat.uniforms.daylight.value,1);
   assert.equal(parent.children.length,2);assert.equal(glow.color.getHex(),orig);
  }finally{clearPhase();j.dispose();parent.traverse(o=>{o.geometry?.dispose();o.material?.dispose();});}
 }
});
test('only existing ambient and solar contributions scale with the exterior daylight',()=>{
 const src=readFileSync(new URL('../js/tavern/timbers.js',import.meta.url),'utf8');
 assert.match(src,/float exteriorDay=mix\(1\.,\.44\+\.56\*daylight,outSun\)/);
 assert.match(src,/outSun\*daylight\+\.4\*sun\*exteriorDay/);
 assert.match(src,/if\(mat==='glow'\)m=new T.MeshBasicMaterial/);
});
