import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createOcean, waveHeight } from '../js/ocean.js';
import { seaLife } from '../js/seaLife.js';

test('water has a bounded Ultra fish budget and consumes no fish data on standard tiers', () => {
  for (const tier of ['low', 'high']) {
    const ocean = createOcean(tier);
    ocean.clearSwimmers();
    ocean.addSwimmer(1, -1, 2, 0);
    assert.equal(ocean.uniforms.uFishCount, undefined);
  }
  const ocean = createOcean('ultra');
  for (let i = 0; i < 10; i++) ocean.addSwimmer(i, -1, 12, i);
  assert.equal(ocean.uniforms.uFishCount.value, 6);
  assert.deepEqual(ocean.uniforms.uFish.value[5].toArray(), [5, -1, 12, 5]);
  ocean.clearSwimmers();
  assert.equal(ocean.uniforms.uFishCount.value, 0);
});

test('shore schools move, stay underwater and disappear off the harbor', () => {
  const ocean = createOcean('ultra');
  const root = { visible: true };
  ocean.bindCoast(root, new THREE.Matrix3(), {}, () => -5);
  const focus = {x: 0, z: 0};
  ocean.updateShoreSwimmers(2, focus);
  assert.equal(ocean.uniforms.uFishCount.value, 6);
  const old = ocean.uniforms.uFish.value[0].clone();
  assert.ok(old.y < waveHeight(old.x, old.z, 2));
  ocean.clearSwimmers();
  ocean.updateShoreSwimmers(2.5, focus);
  assert.notEqual(old.x, ocean.uniforms.uFish.value[0].x);
  root.visible = false;
  ocean.clearSwimmers();
  ocean.updateShoreSwimmers(3, focus);
  assert.equal(ocean.uniforms.uFishCount.value, 0);
});

test('offshore school feeds its existing swimming path, with no feature while inactive', () => {
  const frames = [];
  const update = seaLife(new THREE.Scene(), {isFree: () => true}, () => 0, 'ultra',
    () => {}, (...fish) => frames.push(fish));
  update(2, {x: 0, z: 0}, false);
  assert.equal(frames.length, 0);
  update(2, {x: 0, z: 0}, true);
  assert.equal(frames.length, 6);
  assert.ok(frames.every(([x,y,z]) => Number.isFinite(x+z) && y < -0.08));
});
