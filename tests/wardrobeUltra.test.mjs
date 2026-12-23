import test from 'node:test';
import assert from 'node:assert/strict';
import './helpers/threeRegister.mjs';
const {tailoredTop}=await import('../js/pirateTailoring.js');
const mix=await import('../js/privateerMixPreview.js');
const {ultraOutfitter,finishUltraWardrobe}=await import('../js/wardrobeUltra.js');
const {gfxFlags}=await import('../js/phoneMode.js');
const names=['root','spine','head','braid','tails','upperarmL','forearmL','upperarmR','forearmR','thighL','shinL','thighR','shinR'];
const p={v7:true,v8:true,v9:true,lod:'hi',forCrew:false};
const old={...gfxFlags};
const valid=g=>{
  assert.ok(g.attributes.position.array.every(Number.isFinite));
  assert.ok(g.index.array.every(i=>i<g.attributes.position.count));
  assert.ok(g.attributes.skinIndex.array.every(i=>i<names.length));
  for(let i=0;i<g.attributes.skinWeight.count;i++){
    let v=0;for(let j=0;j<4;j++)v+=g.attributes.skinWeight.getComponent(i,j);
    assert.ok(Math.abs(v-1)<1e-5);
  }
};
const equal=(a,b)=>{
  for(const k of Object.keys(a.attributes))assert.deepEqual(a.attributes[k].array,b.attributes[k].array,k);
  assert.deepEqual(a.index.array,b.index.array);
};
test('only Ultra V9 high non-crew qualifies; legacy and mobile do not',()=>{
 try{
  Object.assign(gfxFlags,{ultra:true,compact:false,phoneMode:false});
  assert.equal(ultraOutfitter(p),true);
  for(const q of [{lod:'lo'},{forCrew:true},{v9:false},{v7:false}])assert.equal(ultraOutfitter({...p,...q}),false);
  for(const q of [{compact:true},{phoneMode:true},{ultra:false}]){
    Object.assign(gfxFlags,{ultra:true,compact:false,phoneMode:false},q);
    assert.equal(ultraOutfitter(p),false);
  }
 }finally{Object.assign(gfxFlags,old)}
});
test('Low patterns byte-identical even if a detail flag is passed',()=>{
 for(const f of [false,true]){
   for(const id of ['shirt','suit','cloth_coat','cloth_tshirt','cloth_tank','cloth_singlet'])
    equal(tailoredTop(f,names,id,true,{}),tailoredTop(f,names,id,true,{atelier:true}));
   for(let cut=0;cut<4;cut++){
    equal(mix.tailoredTop(f,names,'suit',true,{style:13+cut*5}),mix.tailoredTop(f,names,'suit',true,{style:13+cut*5,atelier:true}));
    for(let h=0;h<4;h++)equal(mix.previewPiece(f,names,'suit',true,cut,'hat',h),mix.previewPiece(f,names,'suit',true,cut,'hat',h,true));
    for(let a=1;a<=3;a++)equal(mix.previewPiece(f,names,'suit',true,cut,'trim',a),mix.previewPiece(f,names,'suit',true,cut,'trim',a,true));
   }
 }
});
test('Ultra fittings stay weighted to existing bones across both rigs and every cut',()=>{
 for(const f of [false,true]){
  for(const id of ['shirt','suit','cloth_coat','cloth_tshirt']){
   const base=tailoredTop(f,names,id,false,{}),detail=tailoredTop(f,names,id,false,{atelier:true}); valid(detail);
   assert.ok(detail.attributes.position.count>base.attributes.position.count);
   assert.deepEqual(detail.userData.fitPattern.attributes.position.array,base.attributes.position.array);
   assert.deepEqual(detail.userData.fitPattern.index.array,base.index.array);
  }
  for(let cut=0;cut<4;cut++){
    const g=mix.tailoredTop(f,names,'suit',false,{style:13+cut*5,atelier:true});
    valid(g);
    for(let h=0;h<4;h++)valid(mix.previewPiece(f,names,'suit',false,cut,'hat',h,true));
    for(let a=1;a<=3;a++)valid(mix.previewPiece(f,names,'suit',false,cut,'trim',a,true));
  }
 }
});
test('shader decoration preserves original program and never adds a module to low/crew',async()=>{
  const {MeshToonMaterial}=await import('three');
  const material=new MeshToonMaterial();
  material.customProgramCacheKey=()=> 'existing';
  material.onBeforeCompile=s=>{s.uniforms.existing=1;};
  try{
   Object.assign(gfxFlags,{ultra:true,phoneMode:false,compact:false});
   finishUltraWardrobe({...p,forCrew:true},{id:'shirt',slot:'outfit'},material,()=>null);
   assert.equal(material.customProgramCacheKey(),'existing');
   finishUltraWardrobe(p,{id:'shirt',slot:'outfit'},material,()=>null);
   const s={uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'#include <opaque_fragment>'};
   material.onBeforeCompile(s);
   assert.equal(s.uniforms.existing,1);assert.ok(s.uniforms.outfitterMark);
   assert.match(s.fragmentShader,/texture2D\(outfitterMark/);
   assert.equal(material.customProgramCacheKey(),'existing|wardrobe-ultra-v1');
   finishUltraWardrobe(p,{id:'shirt',slot:'outfit'},material,()=>null);
   assert.equal(material.customProgramCacheKey(),'existing|wardrobe-ultra-v1');
  }finally{Object.assign(gfxFlags,old)}
});
