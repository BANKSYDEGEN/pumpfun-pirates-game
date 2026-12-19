import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const THREE=await import('three');
const {detailTexture,islandSurface}=await import('../js/island/look.js');

test('existing RG detail atlas, same dimensions and cached memory budget for both tiers',()=>{
  for(const [low,size] of [[true,256],[false,512]]){
    const t=detailTexture(low);
    assert.equal(detailTexture(low),t);
    assert.deepEqual([t.image.width,t.image.height,t.image.depth],[size,size,13]);
    assert.equal(t.format,THREE.RGFormat);
    assert.equal(t.userData.bytes,Math.round(size*size*13*2*4/3));
    assert.equal(t.image.data.length,size*size*13*2);
    assert.equal(t.generateMipmaps,true);
  }
});
test('same GPU layer samples and cheap tier, with paver weathering limited to upward normals',()=>{
  const src=readFileSync(new URL('../js/island/look.js',import.meta.url),'utf8');
  const splat=src.slice(src.indexOf('} else if (isM == 13)'),src.indexOf('}${cards ?'));
  assert.equal((splat.match(/isTri\(/g)||[]).length,7,'wet sand reuses dry texel');
  assert.match(splat,/L\[7\]=isTri\(8,/);
  assert.match(splat,/low \? '' :/);
  assert.equal((splat.match(/texture\(uDetail/g)||[]).length,1,'only existing High grain');
  assert.match(src,/\(isM==10\|\|isM==25\)\?smoothstep\(\.60,\.90,normalize\(vON\).y\)/);
  assert.match(src,/low \? '' : FRAG_BUMP/);
  const low=islandSurface(new THREE.MeshToonMaterial(),{low:true});
  const shader={uniforms:{},vertexShader:'#include <common>\n#include <begin_vertex>',fragmentShader:'#include <common>\n#include <color_fragment>\n#include <normal_fragment_maps>\n#include <opaque_fragment>'};
  low.onBeforeCompile(shader);
  assert.doesNotMatch(shader.fragmentShader,/float dryPatch|vec3 dpx = dFdx/);
  assert.equal(shader.uniforms.uDetail.value,detailTexture(true));
});
