import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createOcean,waveHeight} from '../js/ocean.js';

function clean(o){
  o.mesh.geometry.dispose();
  o.mesh.material.dispose();
  o.uniforms.uNoise.value.dispose();
}

test('directional Ultra optics stays in the existing water shader and targets no scene pass',()=>{
  const src=fs.readFileSync(new URL('../js/ocean.js',import.meta.url),'utf8');
  const below=src.slice(src.indexOf('export function createOcean'),src.indexOf('export const SKY_R'));
  assert.match(below,/#ifdef ULTRA_Q\s+\/\/ Compact directional microfacet lobe/);
  assert.match(below,/#ifdef ULTRA_Q\s+col \+= uSunColor\*ultraSunGlint[^]*?#else[^]*?hzGlint/);
  assert.match(below,/dFdx\(p\).*dFdy\(p\)/);
  assert.match(below,/if \(shelf > \.001\)/);
  assert.match(below,/vec3 stormBody/);
  assert.doesNotMatch(below,/WebGLRenderTarget|CubeCamera|renderer\.render|new THREE\.TextureLoader/);
  assert.equal((below.match(/new THREE\.DataTexture/g)||[]).length,1);
  assert.equal((below.match(/new THREE\.Mesh\(/g)||[]).length,1);
});

test('all qualities keep their mesh buffers, bounded fish slots and original texture budget',()=>{
  const low=createOcean('low'),high=createOcean('high'),ultra=createOcean('ultra');
  try {
    assert.deepEqual(low.mesh.material.defines,{LOW_Q:1});
    assert.deepEqual(high.mesh.material.defines,{});
    assert.deepEqual(ultra.mesh.material.defines,{ULTRA_Q:1});
    assert.equal(low.uniforms.uFish,undefined);
    assert.equal(high.uniforms.uFish,undefined);
    assert.equal(ultra.uniforms.uFish.value.length,6);
    for(const o of [low,high,ultra]){
      assert.equal(o.mesh.geometry.userData.reach,5600);
      assert.equal(o.uniforms.uNoise.value.image.data.length,65536);
      assert.equal(o.uniforms.uCoast.value,null);
      assert.ok(Number.isFinite(waveHeight(-4,8,2)));
    }
  } finally {for(const o of [low,high,ultra])clean(o);}
});
