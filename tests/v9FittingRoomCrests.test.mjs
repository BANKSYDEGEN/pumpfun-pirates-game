import test from 'node:test';
import assert from 'node:assert/strict';
import './helpers/threeRegister.mjs';
import {MeshBasicMaterial,MeshToonMaterial} from 'three';
import {gfxFlags} from '../js/phoneMode.js';
import {finishUltraWardrobe,v9BadgeSurface} from '../js/wardrobeUltra.js';
const actor={v7:true,v9:true,lod:'hi'};
const prior={...gfxFlags};
test('real logo uses one existing mesh; Low in-world and crew keep their shaders',()=>{
try{
 Object.assign(gfxFlags,{ultra:false,phoneMode:false,compact:false});
 const shape={id:'shirt',slot:'outfit'},tex={}, make=()=>new MeshBasicMaterial();
 for(const p of [{...actor,lod:'lo',localWardrobe:true},{...actor,forCrew:true,wardrobePreview:true},actor,{...actor,wardrobePreview:true,v9:false}]){
   const m=make(),k=m.customProgramCacheKey();finishUltraWardrobe(p,shape,m,()=>tex);assert.equal(m.customProgramCacheKey(),k);
 }
 const p={...actor,lod:'lo',wardrobePreview:true}; const m=make();
 m.onBeforeCompile=s=>{s.uniforms.original=7};
 finishUltraWardrobe(p,shape,m,()=>tex);
 const sh={uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'#include <opaque_fragment>'};
 m.onBeforeCompile(sh);assert.equal(sh.uniforms.original,7);assert.equal(sh.uniforms.outfitterMark.value,tex);
 assert.equal(sh.uniforms.outfitterData.value.x,1);
 const high=new MeshToonMaterial();
 assert.equal(v9BadgeSurface({...actor,localWardrobe:true},'privateer_sash'),true);
 assert.equal(v9BadgeSurface({...actor,localWardrobe:true,lod:'lo'},'privateer_sash'),false);
 finishUltraWardrobe({...actor,localWardrobe:true},{id:'privateer_sash',slot:'trim'},high,()=>tex);
 assert.ok(high.userData.wardrobeUltra);
}finally{Object.assign(gfxFlags,prior);}
});
