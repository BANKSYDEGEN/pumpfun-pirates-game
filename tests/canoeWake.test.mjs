import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {register} from 'node:module';
register('./helpers/threeLoader.mjs',import.meta.url);
const {createOcean}=await import('../js/ocean.js');
const src=(p)=>readFileSync(new URL('../js/'+p,import.meta.url),'utf8');

test('only an actually admitted canoe slot can select the paddle wake; reset when that boat is absent',()=>{
  const main=src('main.js');
  const block=main.slice(main.indexOf('// hull foam collars'),main.indexOf('// ocean follows the player'));
  assert.match(block,/uCanoeHull\.value = -1;[^]+const ch = dock\?\.canoeHull\?\.\(\)/);
  assert.match(block,/if \(ch && s === player && k < MAX_HULLS\) \{ ocean\.uniforms\.uCanoeHull\.value = k;[^]+uHullY\.value\[k\]\.set\(ch\.capY, ch\.slopeZ, ch\.slopeX, ch\.halfBeam\)/);
  assert.match(block,/wakes\.update\(player, list, t\)/);
});
for(const tier of ['low','high'])test('only directional local canoe foam and no new draw or wave cap branch at '+tier,()=>{
 const o=createOcean(tier);try {
   const src=o.mesh.material.fragmentShader, vertex=o.mesh.material.vertexShader;
   assert.equal(o.uniforms.uCanoeHull.value,-1);
   assert.doesNotMatch(vertex,/uCanoeHull/);
   assert.match(vertex,/h = mix\(h, min\(h, cap\), w\)/);
   assert.match(src,/i == uCanoeHull[^]+stern = -lz\*sign\(uHullV\[i\]\)[^]+speed > \.35 && tail > 0\.0[^]+continue;[^]+float collar/);
   assert.match(src,/max\(collar \* \(0\.45 \+ 0\.55 \* spd\), bow \* smoothstep\(0\.05, 0\.8, spd\)\)/);
   assert.equal(o.mesh.children.length,0);
   assert.equal(o.uniforms.uNoise.value.image.data.length,65536);
 } finally {o.mesh.geometry.dispose();o.mesh.material.dispose();o.uniforms.uNoise.value.dispose();}
});
