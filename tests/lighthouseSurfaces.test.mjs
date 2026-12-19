import test from 'node:test';
import assert from 'node:assert/strict';
import { gfxFlags } from '../js/phoneMode.js';
import { buildLighthouse } from '../js/lighthouseKit.js';

globalThis.document = { createElement: () => ({
  getContext: () => ({
    createRadialGradient: () => ({addColorStop() {}}),
    fillRect() {},
  }),
}) };

test('Ultra lighthouse masonry preserves silhouettes, batching, and other tiers', () => {
  try {
    gfxFlags.ultra = false;
    const opts = { height: 18, style: 'stone', base: 'apron', seed: 55 };
    const high = buildLighthouse(opts), highBody = high.getObjectByName('lh_body');
    assert.equal(highBody.geometry.getAttribute('lhSurface'), undefined);
    assert.equal(highBody.material.isMeshToonMaterial, true);
    gfxFlags.ultra = true;
    const ultra = buildLighthouse(opts), ultraBody = ultra.getObjectByName('lh_body');
    assert.deepEqual(high.userData, ultra.userData);
    assert.equal(high.children.length, ultra.children.length);
    assert.deepEqual(ultraBody.geometry.attributes.position.array, highBody.geometry.attributes.position.array);
    assert.equal(ultraBody.material.isMeshStandardMaterial, true);
    const kinds = new Set(ultraBody.geometry.attributes.lhSurface.array);
    assert.deepEqual(kinds, new Set([0, 2]));
    const shader = { vertexShader: '#include <common>\n#include <begin_vertex>', fragmentShader: '#include <common>\n#include <color_fragment>' };
    ultraBody.material.onBeforeCompile(shader);
    assert.match(shader.vertexShader, /vLhWall = vec4\(position, lhSurface\)/);
    assert.match(shader.fragmentShader, /mortar = smoothstep/);
    const bands = buildLighthouse({ ...opts, style: 'bands' }).getObjectByName('lh_body');
    assert.equal(bands.material, ultraBody.material);
    assert.deepEqual(new Set(bands.geometry.attributes.lhSurface.array), new Set([0, 1]));
    const low = buildLighthouse({ ...opts, low: true }).getObjectByName('lh_body');
    assert.equal(low.geometry.getAttribute('lhSurface'), undefined);
    assert.equal(low.material.isMeshToonMaterial, true);
  } finally { gfxFlags.ultra = false; }
});
