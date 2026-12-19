import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import * as T from '../vendor/three-0.165.0/build/three.module.min.js';
register('./helpers/threeLoader.mjs', import.meta.url);
const { grottoRockGeometry, buildGrottoRock } = await import('../js/island/areas/lagoonArt.js');
const { Kit } = await import('../js/island/kit.js');
const G = { x0: -214, x1: -198, z0: -199, z1: -188, y: 21 };

test('grotto vault leaves the original walk-in chamber open and fits the old shell', () => {
  for (const low of [true, false]) {
    const { g, tint } = grottoRockGeometry(G, low), P = g.attributes.position;
    g.computeBoundingBox();
    assert.ok(g.boundingBox.min.x >= G.x0 && g.boundingBox.max.x <= G.x1);
    assert.ok(g.boundingBox.min.z >= G.z0 - .2 && g.boundingBox.max.z <= G.z1);
    assert.ok(g.boundingBox.max.y <= G.y + 7.5);
    assert.equal(P.count, tint.length / 3);
    if (low) assert.ok(P.count / 3 <= 96, 'four old 12-triangle boxes plus outline shells');
    for (const rgb of tint) assert.ok(rgb > 0 && rgb < 1);
    const mesh = new T.Mesh(g, new T.MeshBasicMaterial({ side: T.DoubleSide }));
    for (const x of [-210,-206,-202]) for (const y of [21.3,22.8,23.5]) {
      const ray = new T.Raycaster(new T.Vector3(x,y,-187.4), new T.Vector3(0,0,-1));
      const hits = ray.intersectObject(mesh);
      assert.ok(hits.length && hits[0].point.z < -198.7, 'no obstruction before rear wall');
    }
    const chestHead = new T.Raycaster(new T.Vector3(-206,22.8,-195), new T.Vector3(0,1,0));
    const roof = chestHead.intersectObject(mesh);
    assert.ok(roof.length && roof[0].point.y >= 26.85);
  }
});

test('the vault stays in the existing toon bucket without a new material, texture or outline', () => {
  const k = new Kit();
  buildGrottoRock(k, G, true);
  assert.deepEqual([...k.b.keys()], ['toon']);
  assert.equal(k.b.get('toon').length, 1);
  assert.equal(k.out.length, 0);
  assert.ok(new Set(k.b.get('toon')[0].attributes.color.array).size > 50);
});

const F = await import('../js/island/foot.js');

test('the dry chest socket is unobstructed in physics and both actual terrain meshes', () => {
  assert.equal(F.H(-206, -196.8), 21);
  assert.equal(F.waterAt(-206, -196.8), null);
  assert.ok(F.waterfallHeight(-206, -196.8) > 29, 'curtain still sees the original cliff profile');
  const ci = Math.floor((-206 - F.TERRAIN.X0) / F.TERRAIN.G / F.TERRAIN.CH);
  const cj = Math.floor((-196.8 - F.TERRAIN.Z0) / F.TERRAIN.G / F.TERRAIN.CH);
  for (const step of [1, 2]) {
    const geo = F.chunkGeo(ci, cj, step);
    const mesh = new T.Mesh(geo, new T.MeshBasicMaterial({ side: T.DoubleSide }));
    for (const x of [-206.5, -206, -205.5]) for (const z of [-197.15, -196.8, -196.45]) {
      const ray = new T.Raycaster(new T.Vector3(x, 70, z), new T.Vector3(0, -1, 0));
      const hit = ray.intersectObject(mesh)[0];
      assert.ok(hit && Math.abs(hit.point.y - 21) < 0.02, 'visible floor does not bury the chest');
    }
    geo.dispose();
  }
});

test('existing saved height deltas keep their original base; clearing the edit restores the dry authored floor', () => {
  const [i, j] = F.TERRAIN.cell(-208, -200), q = F.TERRAIN.IDX(i, j);
  assert.equal(F.H(-208, -200), 21);
  const before = F.TERRAIN.dump();
  const oldHeight = F.TERRAIN.base(q);
  assert.ok(oldHeight > 40);
  try {
    F.TERRAIN.replace({ ...before, [q]: -150 });
    assert.equal(F.H(-208, -200), oldHeight - 1.5);
    assert.equal(F.waterfallHeight(-208, -200), oldHeight - 1.5);
    assert.equal(F.TERRAIN.dump()[q], -150);
  } finally { F.TERRAIN.replace(before); }
  assert.equal(F.H(-208, -200), 21);
  assert.equal(F.waterfallHeight(-208, -200), oldHeight);
  assert.deepEqual(F.TERRAIN.dump(), before);
});
