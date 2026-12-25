import './helpers/threeRegister.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {worldWardrobeLit,compactMappedHeadProgram,ITEM_BY_ID} from '../js/pirateItems.js';
import {worldWardrobeReadFloor} from '../js/pirateGLB.js';
import {GEAR_RENDERS,raulItemOf} from '../js/pirateGear.js';
import {readFileSync} from 'node:fs';
const read=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8');
test('world wardrobe includes entire fitted catalog except intentional glowing ghost/pet assets and baked/preview',()=>{
 let ordinary=0,exception=[];
 for(const d of Object.values(ITEM_BY_ID)){
  const excluded=d.meshy||d.glow||d.id.includes('_ghost_');
  assert.equal(worldWardrobeLit({worldLitWardrobe:true},d),!excluded,d.id);
  assert.equal(worldWardrobeLit({},d),false,d.id);
  assert.equal(worldWardrobeLit({worldLitWardrobe:true,forCrew:true},d),false,d.id);
  if(excluded)exception.push(d.id);else ordinary++;
 }
 console.log({ordinary,exception});
 assert.ok(ordinary>50);
 for(const [slot,ids] of Object.entries(GEAR_RENDERS))for(const id of ids){
  const mapped=raulItemOf(slot,id,{});
  if(mapped)assert.ok(ITEM_BY_ID[mapped],slot+':'+id);
 }
});
test('bounded wardrobe floor composes existing shader and cache, skips unlit intentional mats and is idempotent',()=>{
 for(const m of [new T.MeshLambertMaterial(),new T.MeshToonMaterial()]){
  m.onBeforeCompile=s=>{s.fragmentShader='//prior\n'+s.fragmentShader};
  m.customProgramCacheKey=()=> 'prior';
  assert.equal(worldWardrobeReadFloor(m),m);worldWardrobeReadFloor(m);
  const s={fragmentShader:'#include <opaque_fragment>'};m.onBeforeCompile(s);
  assert.ok(s.fragmentShader.startsWith('//prior'));assert.equal((s.fragmentShader.match(/float clothLight/g)||[]).length,1);
  assert.equal(m.customProgramCacheKey(),'prior|wardrobe-read2');assert.match(s.fragmentShader,/max\(0\.,\.12\+darkClothLift-clothLight\)/);
 }
 const a=new T.MeshLambertMaterial(),b=new T.MeshLambertMaterial();
 a.onBeforeCompile=s=>{s.fragmentShader+='//a'};
 b.onBeforeCompile=s=>{s.fragmentShader+='//b'};
 const ka=a.customProgramCacheKey(),kb=b.customProgramCacheKey();
 assert.notEqual(ka,kb);worldWardrobeReadFloor(a);worldWardrobeReadFloor(b);
 assert.equal(a.customProgramCacheKey(),ka+'|wardrobe-read2');
 assert.equal(b.customProgramCacheKey(),kb+'|wardrobe-read2');
 assert.notEqual(a.customProgramCacheKey(),b.customProgramCacheKey());
 const m=new T.MeshBasicMaterial();const hook=m.onBeforeCompile;worldWardrobeReadFloor(m);assert.equal(m.onBeforeCompile,hook);
});
test('world load and captain paths opt in while figure preview default remains off; no ambient/exposure changes',()=>{
 const walk=read('js/onfoot/pirate.js'),fig=read('js/pirates.js'),body=read('js/pirateGLB.js'),item=read('js/pirateItems.js'),gear=read('js/pirateGear.js');
 assert.match(walk,/worldLitWardrobe = true/);assert.match(fig,/worldLitWardrobe = false/);
 assert.match(fig,/p\.worldLitWardrobe = worldLitWardrobe;/);assert.match(fig,/clip: 'steer', worldLitWardrobe:true/);
 assert.match(body,/\.14-pirateLight/);assert.match(body,/p\.worldLitWardrobe&&!p\.forCrew/);
 assert.equal((item.match(/itemMaterial\(src, low, two, worldWardrobeLit\(p,def\)\)/g)||[]).length,2);
 assert.match(item,/if\(worldWardrobeLit\(p,def\)\)\{/);
 assert.match(gear,/worldWardrobeReadFloor\(mat\)/);
});

test('mapped opaque compact crowns share program while preserving per-material cull semantics',()=>{
 const p={lod:'lo',_compactV9:true,worldLitWardrobe:true};
 const stock=(side,extra={})=>worldWardrobeReadFloor(new T.MeshLambertMaterial({name:'item_lo',side,map:new T.Texture(),vertexColors:true,...extra}));
 const a=stock(T.DoubleSide),b=stock(T.FrontSide),c=stock(T.DoubleSide);
 assert.ok(compactMappedHeadProgram(p,ITEM_BY_ID.crown,a));
 assert.ok(compactMappedHeadProgram(p,ITEM_BY_ID.crown,b));
 assert.ok(compactMappedHeadProgram(p,ITEM_BY_ID.hat_tricorn,c));
 assert.equal(a.customProgramCacheKey(),b.customProgramCacheKey());assert.equal(a.customProgramCacheKey(),c.customProgramCacheKey());
 assert.equal(b.side,T.DoubleSide);
 const shaders=[a,b,c].map(m=>{const s={...T.ShaderLib.lambert,uniforms:{}};m.onBeforeCompile(s);return s});
 assert.equal(shaders[0].fragmentShader,shaders[1].fragmentShader);
 assert.equal(shaders[0].fragmentShader,shaders[2].fragmentShader);
 assert.match(shaders[1].fragmentShader,/if\(compactHeadFrontOnly>\.5&&!gl_FrontFacing\)discard/);
 assert.match(shaders[1].fragmentShader,/clothLight/);
 assert.deepEqual(shaders.map(s=>s.uniforms.compactHeadFrontOnly.value),[0,1,0]);
 assert.notEqual(shaders[0].uniforms.compactHeadFrontOnly,shaders[1].uniforms.compactHeadFrontOnly);
 assert.equal(compactMappedHeadProgram(p,ITEM_BY_ID.crown,b),false,'idempotent');
 for(const [rig,def,m] of [
  [{...p,worldLitWardrobe:false},ITEM_BY_ID.crown,stock(T.FrontSide)],
  [{...p,forCrew:true},ITEM_BY_ID.crown,stock(T.FrontSide)],
  [{...p,lod:'hi'},ITEM_BY_ID.crown,stock(T.FrontSide)],
  [{...p,_compactV9:false},ITEM_BY_ID.crown,stock(T.FrontSide)],
  [p,ITEM_BY_ID.crown_imperial,stock(T.FrontSide)],
  [p,ITEM_BY_ID.crown,stock(T.FrontSide,{map:null})],
  [p,ITEM_BY_ID.crown,stock(T.FrontSide,{transparent:true})],
  [p,ITEM_BY_ID.crown,stock(T.FrontSide,{alphaTest:.5})],
  [p,ITEM_BY_ID.crown,stock(T.BackSide)],
 ]){
  const k=m.customProgramCacheKey(),side=m.side;assert.equal(compactMappedHeadProgram(rig,def,m),false);
  assert.equal(m.customProgramCacheKey(),k);assert.equal(m.side,side);
 }
 const custom=new T.MeshLambertMaterial({name:'item_lo',map:new T.Texture(),side:T.DoubleSide});
 custom.onBeforeCompile=s=>{s.fragmentShader+='//retint'};custom.customProgramCacheKey=()=> 'retint';
 worldWardrobeReadFloor(custom);assert.equal(compactMappedHeadProgram(p,ITEM_BY_ID.crown,custom),false);
});

test('Sea Boots only share the stock mapped program when every original vertex alpha is one',()=>{
 const p={lod:'lo',_compactV9:true,worldLitWardrobe:true};
 const stock=side=>worldWardrobeReadFloor(new T.MeshLambertMaterial({name:'item_lo',side,map:new T.Texture(),vertexColors:true}));
 const crown=stock(T.DoubleSide);compactMappedHeadProgram(p,ITEM_BY_ID.crown,crown);
 const values=new Float32Array([.12,.31,.09,1,.53,.4,.75,1,.88,.12,.27,1]),original=new T.BufferAttribute(values,4);
 const make=c=>new T.Mesh(new T.BufferGeometry().setAttribute('color',c),stock(T.FrontSide));
 const a=make(original),b=make(original);
 for(const o of [a,b]){
   assert.ok(compactMappedHeadProgram(p,ITEM_BY_ID.boots_sea,o.material,o));
   assert.equal(o.geometry.attributes.color.itemSize,3);
   assert.deepEqual(o.geometry.attributes.color.array,new Float32Array([.12,.31,.09,.53,.4,.75,.88,.12,.27]));
   assert.equal(o.material.customProgramCacheKey(),crown.customProgramCacheKey());
 }
 assert.equal(a.geometry.attributes.color,b.geometry.attributes.color,'immutable shared RGB view per authored source');
 assert.equal(original.itemSize,4);assert.deepEqual(original.array,values);
 for(const bad of [new T.BufferAttribute(new Float32Array([.2,.3,.5,.99]),4),new T.BufferAttribute(new Float32Array([.2,.3,.5,0]),4),new T.BufferAttribute(new Float32Array([.2,.3,.5]),3)]){
   const o=make(bad);assert.equal(compactMappedHeadProgram(p,ITEM_BY_ID.boots_sea,o.material,o),false);
   assert.equal(o.material.side,T.FrontSide);assert.equal(o.geometry.attributes.color,bad);
 }
 original.array[3]=.9;original.needsUpdate=true;
 const changed=make(original);assert.equal(compactMappedHeadProgram(p,ITEM_BY_ID.boots_sea,changed.material,changed),false);
 assert.equal(changed.geometry.attributes.color,original);
});
