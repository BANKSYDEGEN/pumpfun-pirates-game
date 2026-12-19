import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { keepClothingBodyTriangle, sashTris } from '../js/pirateItems.js';
import { finishGear, TINTS } from '../js/pirateGLB.js';
import { gfxFlags } from '../js/phoneMode.js';

const accent = TINTS.indexOf('accent');
function pantsPatch(backing = 'none') {
  const p = [0,.1,0, .045,.1,0, 0,.145,0];
  const tint = [accent,accent,accent];
  if (backing === 'full') { p.push(0,.1,-.012, .045,.1,-.012, 0,.145,-.012); tint.push(-1,-1,-1); }
  if (backing === 'centre') { p.push(.012,.112,-.012, .018,.112,-.012, .012,.121,-.012); tint.push(-1,-1,-1); }
  // Waistband defines the top. Separate from the patch, it cannot back it.
  p.push(0,.3,0, .045,.3,0, 0,.34,0); tint.push(-1,-1,-1);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
  g.setAttribute('_tint',new THREE.Float32BufferAttribute(tint,1));
  g.setIndex(Array.from({length:tint.length},(_,i)=>i));
  return g;
}

test('never opens a body triangle across the neckline or a cuff seam', () => {
  assert.equal(keepClothingBodyTriangle(0,1,2,[1,1,0]),true);
  assert.equal(keepClothingBodyTriangle(1,2,0,[1,1,0]),true);
  assert.equal(keepClothingBodyTriangle(0,1,2,[1,1,1]),false);
});

test('accent-tinted pants shell and centre-only-backed seam stay intact', () => {
  assert.equal(sashTris(pantsPatch('none'),null)[0],0);
  assert.equal(sashTris(pantsPatch('centre'),null)[0],0);
  assert.equal(sashTris(pantsPatch('full'),null)[0],1);
});

test('fabric detail only switches on Ultra, without adding maps or uniforms', () => {
  try {
    const m = (ultra, item) => {
      gfxFlags.ultra=ultra;
      const material=finishGear(new THREE.MeshToonMaterial(),item);
      const shader={vertexShader:'#include <begin_vertex>',fragmentShader:'#include <opaque_fragment>',uniforms:{}};
      material.onBeforeCompile(shader);
      assert.deepEqual(shader.uniforms,{});
      assert.equal(material.map,null);
      return { shader, key:material.customProgramCacheKey() };
    };
    assert.doesNotMatch(m(false,'outfit cloth_shirt').shader.fragmentShader,/interlace/);
    assert.doesNotMatch(m(true,'head hat_tricorn').shader.fragmentShader,/interlace/);
    for(const item of ['outfit cloth_shirt','pants classic_pants','cape cape_captain']) {
      const v=m(true,item);
      assert.match(v.shader.fragmentShader,/interlace/);
      assert.match(v.key,/woven-v2/);
    }
  } finally { gfxFlags.ultra=false; }
});
