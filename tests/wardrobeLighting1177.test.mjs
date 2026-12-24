import './helpers/threeRegister.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {worldWardrobeLit,ITEM_BY_ID} from '../js/pirateItems.js';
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
