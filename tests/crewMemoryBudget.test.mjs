import test from 'node:test';
import assert from 'node:assert/strict';
import { crewAppearance, crewPirateV4, crewPirateV4Dressed, crewUniformCache } from '../js/crewV4.js';
import { SKIN_SWATCHES, HAIR_SWATCHES } from '../js/pirateGear.js';
import { TINTS } from '../js/pirateGLB.js';
import { Color, Group, PerspectiveCamera, Scene } from 'three';
import { addCrew } from '../js/crew.js';

function pose() {
  // The first and fourth corner coincide. A tint or velvet seam can split
  // them even if the raw position, UV and base colour are identical.
  const pos = Float32Array.of(0,0,0, 1,.5,0, 0,1,0, 0,0,0, 0,1,0, -1,.5,0);
  return { pos, nrm: new Float32Array(18), col: new Float32Array(18).fill(.75),
    uv: new Float32Array(12), part: new Float32Array(6) };
}
function uniform(top = false) {
  const skin = TINTS.indexOf('skin'), hair = TINTS.indexOf('hair');
  const body = () => ({ ...pose(), tint: Int16Array.of(skin, skin, -1, hair, -1, hair) });
  const gear = () => ({ ...pose(), vel: Float32Array.of(1, 0, 0, .5, 0, 0) });
  const rig = () => ({ top, body: { idle: body(), cannon: body() }, idle: gear(), cannon: gear() });
  return { m: rig(), f: rig() };
}
function assertExpanded(raw, compact) {
  const expanded = compact.toNonIndexed();
  assert.deepEqual(Object.keys(expanded.attributes), Object.keys(raw.attributes));
  for (const [name, attr] of Object.entries(raw.attributes)) assert.deepEqual(expanded.attributes[name].array, attr.array, name);
}
test('dressed seats share only static streams, with distinct skin, hair, velvet and unchanged triangles', () => {
  for (const top of [false, true]) {
    const chunks = uniform(top), untouched = structuredClone(chunks);
    const bases = new Map();
    for (let v = 0; v < 16; v++) {
      const look = crewAppearance(v), skin = new Color(SKIN_SWATCHES[look.skinColor - 1][1]);
      const hair = new Color(HAIR_SWATCHES[look.hairColor - 1][1]);
      for (const pose of ['idle', 'cannon']) {
        const raw = crewPirateV4Dressed(v, pose, chunks, 'shirt');
        const compact = crewPirateV4Dressed(v, pose, chunks, 'shirt', true);
        assertExpanded(raw, compact);
        assert.equal(crewPirateV4Dressed(v, pose, chunks, 'shirt', true).attributes.color, compact.attributes.color);
        const colors = raw.attributes.color.array;
        assert.deepEqual(colors.slice(0, 3), Float32Array.from(skin.toArray()));
        assert.deepEqual(colors.slice(9, 12), Float32Array.from(hair.toArray()));
        assert.deepEqual(colors.slice(27, 30), Float32Array.from(hair.clone().multiplyScalar(.5).toArray()));
        const key = look.female + pose, prev = bases.get(key);
        if (prev) {
          assert.equal(prev.index, compact.index);
          for (const name of ['position', 'normal', 'uv', 'aPart']) assert.equal(prev.attributes[name], compact.attributes[name]);
        } else bases.set(key, compact);
      }
    }
    assert.equal(new Set([...bases.values()].map(g => g.index)).size, 4);
    assert.deepEqual(chunks, untouched);
    const next = crewPirateV4Dressed(0, 'idle', uniform(top), 'shirt', true);
    assert.notEqual(next.index, bases.get(crewAppearance(0).female + 'idle').index);
  }
});
test('bare seats reuse a pose without mutating the captain or other seats', () => {
  const template = uniform().m.body.idle;
  const bare = (v, compact) => crewPirateV4(v, 'idle', { bare: true, female: false, template, compact });
  const a = bare(1, true), b = bare(3, true);
  assert.equal(a.index, b.index);
  assertExpanded(bare(1, false), a);
  assertExpanded(bare(3, false), b);
});
test('completed uniform bakes evict the coldest first while active owners remain valid', async () => {
  const parts = (n) => ({ pos: new Float32Array(n) });
  const chunks = (n) => ({ f: { body: { idle: parts(n), cannon: parts(n) }, idle: parts(n), cannon: parts(n) } });
  for (const cache of [crewUniformCache(32, 8), crewUniformCache(256, 2)]) {
    const put = (tag, n = 1) => {
      const data = chunks(n), promise = Promise.resolve(data);
      cache.put(tag, promise, data);
      return promise;
    };
    const a = put('a'), b = put('b');
    assert.equal(cache.get('a'), a);
    const c = put('c');
    assert.equal(cache.get('b'), undefined);
    assert.equal((await b).f.idle.pos.byteLength, 4);
    put('oversized', 50);
    assert.equal(cache.get('oversized'), undefined);
    assert.equal(cache.get('a'), a);
    assert.equal(cache.get('c'), c);
  }
});
test('one indexed crew draw retains station boundaries when a large crew needs 32-bit offsets', () => {
  const guns = Array.from({ length: 140 }, (_, i) => ({ x: 4, y: 3, z: i, i, sx: 1 }));
  const lod = addCrew(new Group(), { guns });
  const geo = lod.children[0].geometry, A = geo.attributes, indices = geo.index.array;
  assert.ok(A.position.count > 65535);
  assert.ok(indices instanceof Uint32Array);
  assert.equal(A.aOrigin.count, A.position.count);
  assert.equal(A.aInfo.count, A.position.count);
  const seen = new Set();
  for (let i = 0; i < indices.length; i += 3) {
    const seat = A.aInfo.getW(indices[i]);
    seen.add(seat);
    for (let j = 0; j < 3; j++) {
      const k = indices[i + j];
      assert.equal(A.aInfo.getW(k), seat);
      assert.equal(A.aOrigin.getZ(k), Math.fround(guns[seat].z + .42));
    }
  }
  assert.equal(seen.size, guns.length);
});
test('replacing a ship crew releases old near and distant buffers before either LOD draws again', async t => {
  const previous = globalThis.document;
  globalThis.document = { hidden: false };
  t.after(() => { globalThis.document = previous; });
  const scene = new Scene(), camera = new PerspectiveCamera(65, 1, .1, 300);
  const renderer = { info: { render: { frame: 0 } } };
  const ship = new Group();
  const lod = addCrew(ship, { guns: [{ x: 4, y: .5, z: 1, sx: 1 }], helm: { x: 0, y: .5, z: 3 } });
  const state = lod.userData.nativeV7, mesh = state.mesh;
  t.after(() => state.group.userData.dispose());
  scene.add(lod);
  state.dirty = false;
  state.ready = true;
  camera.updateMatrixWorld();
  mesh.onBeforeRender(renderer, scene, camera);
  function draw(z) {
    lod.position.z = z;
    scene.updateMatrixWorld();
    renderer.info.render.frame++;
    scene.onBeforeRender(renderer, scene, camera);
  }
  draw(-10);
  const source = mesh.geometry;
  assert.equal(state.propsSource, source);
  draw(-110);
  assert.equal(state.long.source, source);
  const long = state.outer.geometry, props = state.props;
  let views = 0, palettes = 0;
  for (const g of [long, props.geometry]) g.addEventListener('dispose', () => views++);
  state.batches.push({ palette: { dispose() { palettes++; } }, draws: [], actors: [] });
  state.headCandidates = [{}];
  mesh.geometry = source.clone();
  source.dispose();
  assert.equal(views, 2);
  assert.equal(state.propsSource, null);
  assert.equal(state.viewSource, null);
  assert.equal(props.parent, null);
  assert.equal(state.long, null);
  assert.notEqual(state.outer.geometry, long);
  await state.setGear({ hat: 'none' });
  assert.equal(palettes, 1);
  assert.equal(state.headCandidates.length, 0);
  draw(-110);
  assert.equal(state.long.source, mesh.geometry);
  assert.equal(views, 2);
});
