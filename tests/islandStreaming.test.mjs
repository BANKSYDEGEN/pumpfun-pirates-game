import { test } from 'node:test';
import assert from 'node:assert/strict';
import './helpers/threeRegister.mjs';

const T = await import('three');
const { createAreas, AREA_MODS } = await import('../js/island/areas/index.js');
const { createHorizonForest } = await import('../js/island/forestHorizon.js');
const { terrainStep } = await import('../js/island/foot.js');

test('terrain promotes at the original edge, without rebuilding Low on every camera sway', () => {
  const low = [[0, 2], [150, 4], [330, 8]];
  const high = [[0, 1], [110, 2], [300, 4], [560, 8]];
  for (const levels of [low, high]) {
    for (let i = 1; i < levels.length; i++) {
      const [edge, coarse] = levels[i], fine = levels[i - 1][1];
      assert.equal(terrainStep(levels, -1, edge), coarse);
      let current = coarse, changes = 0;
      for (let j = 0; j < 60; j++) {
        const next = terrainStep(levels, current, edge + (j % 2 ? 2 : -2));
        if (current !== next) changes++;
        current = next;
        assert.equal(current, fine);
      }
      assert.equal(changes, 1);
      assert.equal(terrainStep(levels, current, edge + 15), coarse);
    }
    assert.equal(terrainStep(levels, 8, -50), levels[0][1]);
    assert.equal(terrainStep(levels, 1, 1000), 8);
  }
});

test('nearest district first, one preview per tick, one visible tier through swaying, immediate map mode', () => {
  const previews = [], builds = [];
  function district(id, x) {
    return {
      id, rect: [x, x, -1, 1],
      buildFar() {
        previews.push(id);
        const g = new T.Group();
        g.name = id + '-far';
        return g;
      },
      build({farPreview}) {
        builds.push(id);
        const near = new T.Group();
        near.name = id + '-near';
        return {near, far: farPreview || this.buildFar()};
      },
    };
  }
  const backup = AREA_MODS.splice(0, AREA_MODS.length,
    district('hills', 280), district('port', 20), district('plaza', 0));
  try {
    const root = new T.Group();
    const stream = createAreas({root, low: true});
    const at = (x, all = false) => stream.update({x, z: 0}, 0, all);
    at(0);
    assert.deepEqual(builds, ['plaza']);
    assert.deepEqual(previews, ['plaza']);
    at(0);
    assert.deepEqual(builds, ['plaza', 'port']);
    assert.deepEqual(previews, ['plaza', 'port']);
    at(0);
    assert.deepEqual(previews, ['plaza', 'port', 'hills']);
    assert.ok(root.getObjectByName('hills-far').visible);
    for (const x of [-118, -122, -120, -121, -119]) {
      at(x);
      assert.equal(root.getObjectByName('plaza-near').visible, true);
      assert.equal(root.getObjectByName('plaza-far').visible, false);
    }
    at(-126);
    assert.equal(root.getObjectByName('plaza-near').visible, false);
    assert.equal(root.getObjectByName('plaza-far').visible, true);
    at(0, true);
    assert.equal(stream.loaded.length, 3);
    assert.equal(previews.length, 3);
    assert.equal(root.children.filter(o => o.visible).length, 3);
    at(1200);
    assert.equal(root.children.length, 0);
  } finally {
    AREA_MODS.splice(0, AREA_MODS.length, ...backup);
  }
});

test('tree cards bridge thinned and full-batch gaps with no duplicates and reuse unchanged GPU data', t => {
  const image = globalThis.Image;
  globalThis.Image = class {};
  t.after(() => { if (image === undefined) delete globalThis.Image; else globalThis.Image = image; });
  t.mock.method(T.TextureLoader.prototype, 'load', (url, ready) => { ready(); return new T.Texture(); });
  function ground(y) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute([0,y,-24, 360,y,-24, 360,y,24, 0,y,24], 3));
    g.setIndex([0,2,1, 0,3,2]);
    return g;
  }
  const spots = [[72,5,0,.3], [123,5,0,.4], [169,5,0,.5], [252,5,0,.6]];
  for (const low of [true, false]) {
    const {mesh, fill} = createHorizonForest({low});
    const chunk = {mesh: {visible:true, geometry:ground(5)}};
    const rendered = new Set([spots[1], spots[3]]);
    const update = () => fill(spots, () => chunk, rendered, 0, 0);
    update();
    assert.equal(mesh.count, 1);
    assert.equal(mesh.instanceMatrix.array[12], 169);
    const version = mesh.instanceMatrix.version, form = mesh.geometry.attributes.horizonForm.version;
    for (let i = 0; i < 8; i++) update();
    assert.equal(mesh.instanceMatrix.version, version);
    assert.equal(mesh.geometry.attributes.horizonForm.version, form);
    chunk.mesh.geometry = ground(9);
    update();
    assert.equal(mesh.instanceMatrix.array[13], Math.fround(8.7));
    rendered.clear();
    update();
    assert.equal(mesh.count, 3);
    chunk.mesh.visible = false;
    update();
    assert.equal(mesh.visible, false);
    chunk.mesh.visible = true;
    fill(spots.slice(0,2), () => chunk, rendered, 0, 0);
    assert.equal(mesh.count, 1);
    assert.equal(mesh.instanceMatrix.array[12], 123);
  }
});
