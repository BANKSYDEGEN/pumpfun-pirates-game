import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { register } from 'node:module';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

register('./helpers/threeLoader.mjs', import.meta.url);
const { BufferAttribute, BufferGeometry } = await import('three');
const { femaleHairCover } = await import('../js/femaleHair.js');

// Use the same Draco vertex order as GLTFLoader, without a browser, worker or CDN.
const decoderURL = new URL('../vendor/three-0.165.0/examples/jsm/libs/draco/gltf/draco_decoder.js', import.meta.url);
const createDecoder = runInNewContext(readFileSync(decoderURL, 'utf8') + '\nDracoDecoderModule');
const draco = await createDecoder({});

function loadBody(lod) {
  const glb = readFileSync(new URL(`../assets/pirates/pirate_female_v7_${lod}.glb`, import.meta.url));
  const jsonEnd = 20 + glb.readUInt32LE(12);
  const doc = JSON.parse(glb.toString('utf8', 20, jsonEnd));
  const ext = doc.meshes[0].primitives[0].extensions.KHR_draco_mesh_compression;
  const view = doc.bufferViews[ext.bufferView];
  const start = jsonEnd + 8 + (view.byteOffset || 0);
  const decoder = new draco.Decoder();
  const buffer = new draco.DecoderBuffer();
  const mesh = new draco.Mesh();
  const values = new draco.DracoFloat32Array();
  try {
    buffer.Init(glb.subarray(start, start + view.byteLength), view.byteLength);
    const status = decoder.DecodeBufferToMesh(buffer, mesh);
    assert.ok(status.ok(), status.error_msg());
    const position = decoder.GetAttributeByUniqueId(mesh, ext.attributes.POSITION);
    assert.ok(decoder.GetAttributeFloatForAllPoints(mesh, position, values));
    const xyz = Float32Array.from({ length: mesh.num_points() * 3 }, (_, i) => values.GetValue(i));
    return new BufferGeometry().setAttribute('position', new BufferAttribute(xyz, 3));
  } finally {
    for (const obj of [values, mesh, buffer, decoder]) draco.destroy(obj);
  }
}

const bodies = { hi: loadBody('hi'), lo: loadBody('lo'), crew: loadBody('crew') };

test('female player meshes share the same vertex order and hair coverage', () => {
  assert.deepEqual(bodies.hi.attributes.position.array, bodies.lo.attributes.position.array);
  assert.deepEqual(femaleHairCover(bodies.hi).array, femaleHairCover(bodies.lo).array);
});

for (const [lod, body] of Object.entries(bodies)) {
  test(`female ${lod} covers every lock and leaves the face, skin and braid tie alone`, () => {
    const pos = body.getAttribute('position');
    const cover = femaleHairCover(body);
    assert.ok(cover instanceof BufferAttribute);
    assert.ok(cover.array instanceof Uint8Array);
    assert.equal(cover.normalized, true);
    assert.equal(cover.itemSize, 1);
    assert.equal(cover.count, pos.count);

    // Sample the interiors in bind space, away from the hairline and the tie's edges.
    function region(name, expected, inside) {
      let samples = 0;
      for (let i = 0; i < pos.count; i++) {
        if (!inside(Math.abs(pos.getX(i)), pos.getY(i), pos.getZ(i))) continue;
        assert.equal(cover.getX(i), expected, `${name} at vertex ${i}`);
        samples++;
      }
      assert.ok(samples > 0, `no vertices sampled in ${name}`);
    }
    region('top', 1, (x, y) => y > 1.23);
    region('back', 1, (x, y, z) => y > .96 && z < -.06);
    region('braid tip', 1, (x, y, z) => x < .06 && y < .4 && z < -.135);
    region('face', 0, (x, y, z) => x < .08 && y > .95 && y < 1.08 && z > .13);
    region('arms and hands', 0, x => x > .32);
    region('braid tie', 0, (x, y, z) => x < .02 && y > .47 && y < .477 && z < -.15);
  });
}

test('unrelated geometry and reordered exports do not get female hair paint', () => {
  assert.equal(femaleHairCover(new BufferGeometry()), null);
  const reordered = bodies.hi.clone();
  const pos = reordered.getAttribute('position');
  const other = pos.count - 1;
  const first = [pos.getX(0), pos.getY(0), pos.getZ(0)];
  pos.copyAt(0, pos, other);
  pos.setXYZ(other, ...first);
  assert.equal(femaleHairCover(reordered), null);
});

// Exercise the actual wardrobe and program hooks. Only asset I/O is stubbed.
// Keep the real decoded positions, including all atlas seams.
test('one swatch controls the player, the display model and the crown without changing skin or iris', async t => {
  const THREE = await import('three');
  const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
  const { PirateGLB } = await import('../js/pirateGLB.js');
  const { HAIR_SWATCHES, SKIN_SWATCHES, crownHairHex, setBodyLook } = await import('../js/pirateGear.js');
  t.mock.method(THREE.TextureLoader.prototype, 'load', () => new THREE.Texture());
  t.mock.method(GLTFLoader.prototype, 'loadAsync', async url => {
    const scene = new THREE.Group();
    const mesh = new THREE.SkinnedMesh(bodies[url.endsWith('_hi.glb') ? 'hi' : 'lo'].clone());
    const head = new THREE.Bone();
    head.name = 'head';
    mesh.add(head);
    mesh.bind(new THREE.Skeleton([head]));
    mesh.userData.v7 = 1;
    mesh.userData.v7tint = { mask: 'assets/pirates/v7_female_tint.webp' };
    mesh.material.map = new THREE.Texture();
    scene.add(mesh);
    return { scene, animations: [] };
  });
  const original = globalThis.document;
  t.after(() => {
    if (original === undefined) delete globalThis.document;
    else globalThis.document = original;
  });
  globalThis.document = { baseURI: 'https://example.invalid/' };
  const keys = new Set();
  for (const opts of [{lod:'hi'}, {lod:'lo'}, {lod:'lo', v8Display:true}, {lod:'hi', body:'v7'}]) {
    const p = await PirateGLB.create({ ...opts, female:true });
    const mesh = p.scene.children[0], shader = { ...THREE.ShaderLib.lambert, uniforms:{} };
    mesh.material.onBeforeCompile(shader);
    keys.add(mesh.material.customProgramCacheKey());
    assert.equal(mesh.geometry.getAttribute('_hairCover'), femaleHairCover(mesh.geometry));
    assert.ok(p._solidHair);
    assert.match(shader.vertexShader, /vHairCover7 = _hairCover/);
    assert.match(shader.fragmentShader, /v7On\.g > \.5 \? v7Hair : vec3\(/);
    assert.match(shader.fragmentShader, /mix\(diffuseColor.rgb, dye7, cover7\)/);
    assert.match(shader.fragmentShader, /nonPerturbedNormal,cover7/);
    assert.doesNotMatch(shader.fragmentShader, /v7Hair \* hair7/);
    const u = shader.uniforms;
    assert.equal(crownHairHex(p, {}), '#d9b25a');
    assert.equal(u.v7On.value.y, 0);
    for (const [i, [,hex]] of HAIR_SWATCHES.entries()) {
      for (const skinColor of [1, SKIN_SWATCHES.length]) {
        setBodyLook(p, {hairColor:i + 1, skinColor, eyeColor:1});
        assert.deepEqual(u.v7On.value.toArray(), [1,1,1]);
        assert.equal('#' + u.v7Skin.value.getHexString(), SKIN_SWATCHES[skinColor - 1][1]);
        assert.equal('#' + u.v7Hair.value.getHexString(), hex);
        assert.equal(crownHairHex(p, {}), hex);
      }
    }
    setBodyLook(p, {skinColor:1});
    assert.deepEqual(u.v7On.value.toArray(), [1,0,0]);
    assert.equal(crownHairHex(p, {}), '#d9b25a');
  }
  assert.equal(keys.size, 4);
  for (const opts of [{female:false}, {female:true,bodyURL:'custom_hi.glb'}]) {
    const p = await PirateGLB.create(opts);
    const mesh = p.scene.children[0], shader = { ...THREE.ShaderLib.lambert, uniforms:{} };
    mesh.material.onBeforeCompile(shader);
    assert.ok(!p._solidHair);
    assert.ok(!keys.has(mesh.material.customProgramCacheKey()));
    assert.doesNotMatch(shader.vertexShader, /_hairCover/);
    assert.match(shader.fragmentShader, /v7Hair \* hair7/);
  }
});
