import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import * as T from '../vendor/three-0.165.0/build/three.module.min.js';
import { FISH, FISH_CM } from '../js/inventory/catalog.js';

register('./helpers/threeLoader.mjs', import.meta.url);
globalThis.location = { search: '?coast=1' };
const FM = await import('../js/island/foot.js');
const { freshwaterShoals } = await import('../js/island/riverWater.js');
const { SUMMIT, summitDistance } = await import('../js/island/summit.js');
const { freshwaterFishMesh } = await import('../js/seaLife.js');

const pier = { x: -205, y: 22.6, z: -97 };
const river = FM.MAP_PATHS().river;
const far = { x: 800, y: 0, z: -500 };
const matrix = new T.Matrix4(), pos = new T.Vector3();

function shoals(low, world = FM) {
  const parent = new T.Group(), members = new Map();
  function makeMesh(clock, capacity, eyeDepth, kind, compact) {
    assert.equal(compact, low);
    assert.ok(!members.has(kind), 'one shared mesh per kind');
    const mesh = freshwaterFishMesh(clock, capacity, eyeDepth, kind, compact);
    assert.equal(mesh.name, 'foot_freshwater_' + kind);
    assert.ok(mesh.renderOrder > 3 && mesh.material.transparent);
    members.set(kind, mesh);
    return mesh;
  }
  const update = freshwaterShoals({ FM: world, RIVERP: river, low, parent, makeMesh });
  return { update, parent, members };
}

for (const low of [false, true]) test('all eight ambient species swim at enlarged scenery lengths in the actual lagoon, low=' + low, () => {
  const { update, members } = shoals(low);
  update(far, 0);
  assert.equal(members.size, 0);
  const seen = new Set(), tag = {};
  for (const focus of [pier, {x:-214, y:19, z:-99}, {x:-205, y:17, z:-125}]) {
    for (let t = 1; t < 35; t += .37) {
      const previous = members.size;
      update(focus, t);
      assert.ok(members.size - previous <= 1, 'at most one new model per update');
      let count = 0;
      for (const [kind, mesh] of members) {
        assert.equal(mesh.visible, mesh.count > 0);
        assert.ok(mesh.count <= mesh.instanceMatrix.count);
        if (kind === 'leviathan' || kind === 'koi') assert.ok(mesh.count <= 1);
        for (let i = 0; i < mesh.count; i++) {
          count++;
          seen.add(kind);
          mesh.getMatrixAt(i, matrix);
          assert.ok(matrix.elements.every(Number.isFinite));
          pos.setFromMatrixPosition(matrix);
          const [min, max] = FISH_CM[kind], size = matrix.getMaxScaleOnAxis();
          assert.ok(size * 100 >= min*1.25 && size * 100 <= max*1.25, kind + ' ' + size);
          const surface = FM.waterAt(pos.x, pos.z, tag);
          assert.equal(tag.k, 'lake');
          assert.ok(pos.y + size * .32 < surface && pos.y - size * .32 > tag.h);
          assert.ok(Math.abs(pos.x - pier.x) > 2.2 || pos.z < pier.z - .5, 'clear of pier');
          if (kind === 'leviathan') assert.ok(pos.y < surface - 3);
        }
      }
      assert.ok(count > 0 && count <= (low ? 25 : 64));
    }
  }
  assert.deepEqual(seen, new Set(Object.keys(FISH)));
  update(far, 100);
  for (const mesh of members.values()) assert.equal(mesh.count, 0);
});

test('reordering schools keeps a swimmer’s pose when it changes instance slots', () => {
  const { update, members } = shoals(false);
  for (let i = 1; i <= 10; i++) update(pier, i);
  const snapper = members.get('snapper');
  const shader = { ...T.ShaderLib.phong, uniforms: {} };
  snapper.material.onBeforeCompile(shader);
  const { data, width } = shader.uniforms.swimBones.value.image;
  const row = index => data.slice(index * width * 4, (index + 1) * width * 4);
  const first = row(0), firstPose = new T.Matrix4();
  snapper.getMatrixAt(0, firstPose);
  const center = { x: -205, y: 18, z: -122 };
  update(center, 11);
  assert.notDeepEqual(row(0), first);
  update(center, 10);
  let found = false;
  for (let j = 1; j < snapper.count; j++) {
    snapper.getMatrixAt(j, matrix);
    if (!matrix.equals(firstPose)) continue;
    assert.deepEqual(row(j), first);
    found = true;
  }
  assert.ok(found);
});

test('single snapper kicks up, follows a short gravity arc and makes a fading ripple at reentry', () => {
  const { parent, update, members } = shoals(false);
  const sea = FM.LAKE.y + .05;
  let airborneFrames = 0, peak = -Infinity;
  for (let i = 0; i < 79 * 20; i++) {
    const t = i / 20;
    update(pier, t);
    let up = 0;
    for (const [kind, mesh] of members) for (let j = 0; j < mesh.count; j++) {
      mesh.getMatrixAt(j, matrix);
      const y = matrix.elements[13] - sea;
      if (y > .001) {
        assert.equal(kind, 'snapper');
        up++;
        peak = Math.max(y, peak);
        assert.ok(Math.abs(y - (.1962 - 4.905 * (t - 39.5) ** 2)) < .0001);
        if (t !== 39.5) assert.equal(Math.sign(matrix.elements[9]), Math.sign(39.5 - t));
      }
    }
    assert.ok(up <= 1);
    airborneFrames += up;
  }
  assert.ok(airborneFrames >= 7 && airborneFrames <= 9 && peak > .19);
  const ripple = parent.getObjectByName('lagoon_snapper_ripple');
  assert.equal(ripple.visible, false);
  update(pier, 118.7);
  const snapper = members.get('snapper');
  snapper.getMatrixAt(0, matrix);
  pos.setFromMatrixPosition(matrix);
  const center = ripple.position.clone(), size = ripple.scale.x, opacity = ripple.material.opacity;
  assert.ok(ripple.visible && pos.distanceTo(center) < .03);
  update(pier, 119.1);
  assert.ok(ripple.scale.x > size && ripple.material.opacity < opacity);
  assert.ok(center.distanceTo(ripple.position) < .0001);
  update(far, 119.3);
  assert.equal(ripple.visible, false);
});

test('river schools follow the channel and dry, shallow or tidal samples reject the whole fish', () => {
  const { update, members } = shoals(false);
  const tag = {};
  for (const t of [5, 8, 14]) {
    update({x:-95, z:-82, y:18}, t);
    const perch = members.get('perch');
    assert.ok(perch.count > 0);
    for (let i = 0; i < perch.count; i++) {
      perch.getMatrixAt(i, matrix);
      pos.setFromMatrixPosition(matrix);
      const top = FM.waterAt(pos.x, pos.z, tag);
      assert.equal(tag.k, 'river');
      assert.ok(!tag.mouth && pos.y < top && pos.y > tag.h);
    }
  }
  for (const block of ['dry', 'shallow', 'mouth']) {
    const probe = shoals(false, { LAKE: FM.LAKE, waterAt(x, z, w) {
      w.k = 'lake'; w.h = block === 'shallow' ? 20 : 0; w.mouth = block === 'mouth';
      return block === 'dry' ? null : 20.05;
    } });
    probe.update(pier, 39.5);
    probe.update(pier, 39.8);
    assert.equal(probe.parent.children.length, 0);
  }
});

for (const low of [false, true]) test('both lakes are populated, with native bank/bottom clearance and separate water render layers, low=' + low, () => {
  const { update, members } = shoals(low);
  const tag = {}, lowerCounts = [], upperCounts = [];
  for (const above of [true, false]) {
    const lower = { x: -205, z: -125, y: above ? 22 : 18.7 };
    const upper = { x: SUMMIT.x, z: SUMMIT.z, y: SUMMIT.y + (above ? 2 : -1.1) };
    for (const [focus, summit] of [[lower, false], [upper, true]]) {
      for (let t = 3; t <= 22; t += .43) {
        update(focus, t);
        let count = 0;
        for (const [kind, mesh] of members) for (let i = 0; i < mesh.count; i++) {
          mesh.getMatrixAt(i, matrix);
          pos.setFromMatrixPosition(matrix);
          const top = FM.waterAt(pos.x, pos.z, tag), size = matrix.getMaxScaleOnAxis();
          assert.equal(tag.k, 'lake');
          assert.ok(pos.y + size * .32 < top && pos.y - size * .32 > tag.h);
          assert.equal(mesh.renderOrder, summit ? 4.1 : 3.1);
          if (summit) {
            assert.ok(top > SUMMIT.y - 2 && summitDistance(pos.x, pos.z) < 0);
            assert.notEqual(kind, 'leviathan');
          } else assert.ok(top < FM.LAKE.y + 2);
          count++;
        }
        (summit ? upperCounts : lowerCounts).push(count);
        assert.ok(count <= (low ? 25 : 64));
      }
    }
  }
  const average = counts => counts.reduce((a, b) => a + b, 0) / counts.length;
  assert.ok(average(lowerCounts) >= (low ? 12 : 35), 'lower lake was ' + average(lowerCounts));
  assert.ok(average(upperCounts) >= (low ? 11 : 20), 'upper lake was ' + average(upperCounts));
  update(far, 90);
  for (const mesh of members.values()) assert.equal(mesh.count, 0);
});
