import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as T from 'three';
import { dressWoodFinish, aoTwin } from '../js/shipKit.js';

const code = () => ({vertexShader:T.ShaderLib.toon.vertexShader,fragmentShader:T.ShaderLib.toon.fragmentShader,uniforms:{}});
test('ship varnish leaves palettes, maps, alpha and transparent logo/sails as they were',()=>{
  const map = new T.Texture(), nrm=new T.Texture();
  const m=new T.MeshToonMaterial({map,normalMap:nrm,color:0xc41720,opacity:.8,transparent:true});
  const state={color:m.color.getHex(),map:m.map,nrm:m.normalMap,key:m.customProgramCacheKey()};
  assert.equal(dressWoodFinish(m,'sail',true),m);
  assert.equal(dressWoodFinish(m,'hull',false),m);
  assert.equal(m.customProgramCacheKey(),state.key);
  dressWoodFinish(m,'hull',true);
  assert.equal(m.map,state.map);assert.equal(m.normalMap,state.nrm);assert.equal(m.color.getHex(),state.color);
  assert.equal(m.opacity,.8);assert.equal(m.transparent,true);assert.equal(m.isMeshToonMaterial,true);
  const p=code();m.onBeforeCompile(p);
  assert.match(p.vertexShader,/vShipWoodY = position.y/);
  assert.match(p.fragmentShader,/shipWet = 1\.0 - smoothstep/);
  assert.deepEqual(p.uniforms,{});
});
test('uses the existing directional response and survives vertex AO material twins',()=>{
  const m=new T.MeshToonMaterial();dressWoodFinish(m,'timber',true);
  const t=aoTwin(m,'wood'), p=code(); t.onBeforeCompile(p);
  assert.match(t.customProgramCacheKey(),/_ship_timber$/);
  assert.match(p.fragmentShader,/shipWet = 0\.0/);
  assert.match(p.fragmentShader,/reflectedLight\.directDiffuse/);
  assert.doesNotMatch(p.fragmentShader,/texture2D\(/);
  assert.equal(t.vertexColors,true);
});
test('the shared hull builder gates to desktop UHD art, not flags or skin-defined overrides',()=>{
  const src=readFileSync(new URL('../js/ships.js',import.meta.url),'utf8');
  assert.match(src,/const finish = art && gfxFlags\.ultra && !KIT\.lo/);
  assert.match(src,/dressWoodFinish\(K\.hull, 'hull', finish\)/);
  assert.match(src,/\[K\.deck, K\.cabin, K\.upper\]/);
  assert.match(src,/finish \? '\+finish'/);
});
