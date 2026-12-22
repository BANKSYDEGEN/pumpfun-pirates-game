import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Kit, M } from '../js/island/kit.js';
import { kitMesh, loadTownKit } from '../js/island/townkit.js';

test('island pieces skip unused UV expansion and share contact samples only within each placement', () => {
  const k = new Kit(), src = new T.BoxGeometry(), uv = src.attributes.uv;
  let calls = 0;
  k.ao = x => { calls++; return x < 0 ? .5 : .75; };
  const expand = src.toNonIndexed;
  src.toNonIndexed = function () {
    assert.equal(this.attributes.uv, undefined);
    return expand.call(this);
  };
  for (const x of [-2, 2]) {
    const g = k.add(src, 0xffffff, { m: M(x), mat: 32, outline: false });
    assert.equal(src.attributes.uv, uv);
    assert.ok(g.attributes.color.array.every(c => c === (x < 0 ? .5 : .75)));
  }
  assert.equal(calls, 2 * src.attributes.position.count);
  src.toNonIndexed = expand;
  const sign = k.add(src, 0, { bucket: 'atlas', outline: false });
  assert.deepEqual(sign.attributes.uv.array, src.toNonIndexed().attributes.uv.array);
  const mat = new T.MeshBasicMaterial();
  const group = k.build({ toon: mat, atlas: mat }, {});
  const tags = group.getObjectByName('island_toon').geometry.attributes.aMat;
  assert.equal(tags.normalized, false);
  assert.equal(tags.array.byteLength, src.index.count * 2);
  assert.ok(tags.array.every(v => v === 32));
  assert.equal(k.aoSamples, null);
});

test('a custom fractional material preserves every ID in its batch', () => {
  const k = new Kit();
  for (const mat of [2, 9.25]) k.add(new T.PlaneGeometry(), 0, { mat, outline: false });
  const tags = k.build({ toon: new T.MeshBasicMaterial() }, {}).children[0].geometry.attributes.aMat;
  assert.deepEqual(tags.array, new Float32Array(12).fill(2).fill(9.25, 6));
});

test('town placements retain normalized RGB, correct indices and transformed normals without template clones', async t => {
  const scene = new T.Group();
  const source = new T.PlaneGeometry(1, 1, 32, 32);
  const data = Uint8Array.from({ length: 4 * source.attributes.position.count }, (_, i) => i * 37);
  source.setAttribute('color', new T.InterleavedBufferAttribute(new T.InterleavedBuffer(data, 4), 3, 0, true));
  const mesh = new T.Mesh(source);
  mesh.name = 'lamp_LOD1';
  mesh.rotation.y = .6;
  scene.add(mesh);
  t.mock.method(GLTFLoader.prototype, 'loadAsync', async () => ({ scene, userData: {} }));
  const kit = await loadTownKit(true), src = kit.geos.lamp;
  assert.equal(kit.geos1.lamp, src);
  assert.equal(kitMesh(kit, [['missing', M()]]), null);
  assert.equal(src.attributes.color.normalized, true);
  assert.equal(src.attributes.color.array.byteLength, 3 * src.attributes.position.count);
  for (let i = 0; i < src.attributes.position.count; i++) {
    for (const axis of ['getX', 'getY', 'getZ']) {
      assert.equal(src.attributes.color[axis](i), source.attributes.color[axis](i));
    }
  }
  const before = src.attributes.position.array.slice();
  const clone = t.mock.method(src, 'clone');
  for (const count of [2, 61]) {
    const list = Array.from({ length: count }, (_, i) => ['lamp', M(i, 4, 5, i * .07, .4, .1, [1, 2, 3])]);
    const expected = mergeGeometries(list.map(([, m]) => src.clone().applyMatrix4(m)));
    clone.mock.resetCalls();
    const result = kitMesh(kit, [['missing', M()], ...list], 'street', true);
    assert.equal(clone.mock.callCount(), 0);
    assert.equal(result.userData.tris, expected.index.count / 3);
    assert.deepEqual(result.geometry.index.array, expected.index.array);
    for (const key of Object.keys(expected.attributes)) {
      assert.deepEqual(result.geometry.attributes[key].array, expected.attributes[key].array, key);
      assert.equal(result.geometry.attributes[key].normalized, expected.attributes[key].normalized);
    }
  }
  assert.deepEqual(src.attributes.position.array, before);
});
