import test from 'node:test';
import assert from 'node:assert/strict';
import {register} from 'node:module';
import {readFileSync} from 'node:fs';
import * as T from '../vendor/three-0.165.0/build/three.module.min.js';
register('./helpers/threeLoader.mjs',import.meta.url);
const {prostheticStyle,finishProsthetic,ITEM_BY_ID}=await import('../js/pirateItems.js');

test('only equipped V8 hook or selected intended peg item gets a finish',()=>{
  for(const side of ['l','r']){
    assert.equal(prostheticStyle({v8:true},'hook_'+side),'hook');
    assert.equal(prostheticStyle({v8:true},'peg_ghost_'+side),'ghost');
    assert.equal(prostheticStyle({v8:true},'peg_'+side),'oak');
    assert.equal(prostheticStyle({v8:true,forCrew:true},'peg_ghost_'+side),'');
    assert.equal(prostheticStyle({v8:false},'hook_'+side),'');
    for(const item of ['peg_gold_'+side,'peg_kraken_'+side,'santa_hat','boots_gold','none'])
      assert.equal(prostheticStyle({v8:true},item),'');
    assert.ok(ITEM_BY_ID['hook_'+side].v5hide.length);
    assert.ok(ITEM_BY_ID['peg_ghost_'+side].v5hide.length);
  }
});

test('real light shapes worn metal and desaturated original ghost trim, not a fake light, textures or draw layers',()=>{
  for(const kind of ['hook','ghost','oak'])for(const low of [false,true]){
    const m=low?new T.MeshBasicMaterial({vertexColors:true}):new T.MeshToonMaterial({vertexColors:true});
    const lib=low?T.ShaderLib.basic:T.ShaderLib.toon;
    const s={vertexShader:lib.vertexShader,fragmentShader:lib.fragmentShader,uniforms:{}};
    assert.equal(finishProsthetic(m,kind,low),m);
    m.onBeforeCompile(s);
    assert.match(m.customProgramCacheKey(),new RegExp('_v8_prosthetic_'+kind+(low?'_lo':'')));
    assert.match(s.fragmentShader,/float iron/);
    assert.equal((s.fragmentShader.match(/texture2D|sampler2D/g)||[]).length,(lib.fragmentShader.match(/texture2D|sampler2D/g)||[]).length);
    if(low)assert.doesNotMatch(s.fragmentShader,/vProstheticBind|directionalLights\[0\]/);
    else assert.match(s.fragmentShader,/reflectedLight\.directDiffuse/);
    if(kind==='ghost')assert.match(s.fragmentShader,/vec3\(\.090,\.283,\.181\)/);
    assert.equal(m.transparent,false);
  }
});
test('orthopedic cuff offset, body hiding and fitting anchors remain on the original rigid item path',()=>{
  const s=readFileSync(new URL('../js/pirateItems.js',import.meta.url),'utf8');
  assert.match(s,/const geo = g0\.clone\(\)/);
  assert.match(s,/body\.parent\.add\(m\); m\.bind\(skel, body\.bindMatrix\);/);
  assert.match(s,/P\.getX\(i\) - sx \* V7M_HOOK_SHIFT/);
  assert.match(s,/if \(F\.hide\) it\.v5hide = F\.hide/);
});
