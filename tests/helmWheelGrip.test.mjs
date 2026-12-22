import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { nodeDraco } from './helpers/armDraco.mjs';
import { createViewHands } from '../js/viewHands.js';
import { createMotion } from '../js/viewMotion.js';
import { createStations } from '../js/viewStations.js';

globalThis.self ??= globalThis;
const loader = new GLTFLoader().setDRACOLoader(nodeDraco).setMeshoptDecoder(MeshoptDecoder)
  .register(() => ({ name: 'EXT_texture_webp', loadTexture: () => Promise.resolve(new T.Texture()) }));
const meshCache = new Map();
async function avatarMesh(path) {
  if (!meshCache.has(path)) {
    const bytes = await readFile(new URL('../assets/pirates/' + path, import.meta.url));
    const { scene } = await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '');
    let mesh;
    scene.traverse(o => { if (!mesh && o.isSkinnedMesh) mesh = o; });
    meshCache.set(path, mesh);
  }
  return meshCache.get(path);
}

const pt = new T.Vector3(), morph = new T.Vector3();
function contact(mesh, body, pivot, size) {
  const attr = mesh.geometry.attributes.position;
  const rel = new T.Matrix4().copy(body.matrixWorld).invert().multiply(mesh.matrixWorld);
  const amount = mesh.morphTargetInfluences?.[0] || 0;
  let min = Infinity, close = 0;
  for (let i = 0; i < attr.count; i++) {
    pt.fromBufferAttribute(attr, i);
    if (amount) pt.lerp(morph.fromBufferAttribute(mesh.geometry.morphAttributes.position[0], i), amount);
    pt.applyMatrix4(rel).sub(pivot);
    const radial = Math.hypot(pt.x, pt.y) / size, depth = Math.abs(pt.z) / size;
    const bevel = Math.max(0, depth - .018) * .93;
    const d = size * Math.max(.39 + bevel - radial, radial - .45 + bevel, depth - .026);
    min = Math.min(min, d);
    if (d < .009) close++;
  }
  return { min, close };
}

for (const gender of ['male', 'female']) for (const lod of ['lo', 'hi']) for (const i of [0, 1]) {
  const side = i ? 'R' : 'L', id = 'hook_' + side.toLowerCase();
  test(`${gender} ${lod} ${side} wheel grip makes contact without cutting through the timber`, async () => {
    const [obj, mesh] = await Promise.all([
      avatarMesh(`items/v8_mariner_hook_r1/${id}_${gender}_${lod}.glb`),
      avatarMesh(`pirate_${gender}_v7_${lod}.glb`),
    ]);
    const scene = new T.Scene(), body = new T.Group(), camera = new T.PerspectiveCamera();
    body.position.set(2.3, 3.2, 5.4);
    body.rotation.set(.12, .41, -.17);
    body.scale.setScalar(1.27);
    scene.add(body);
    const size = gender === 'male' ? 1.35 : 1.6;
    const wheel = new T.Vector3(0, 1.28, 0);
    const steer = { value: 0 };
    body.userData = { body, anchors: [{ role: 'captain', wheel }], crew: { uS: { value: size }, uSteer: steer } };
    const player = { mesh: body, yaw: .41, hp: 100 }, game = { t: 1 };
    const view = createViewHands(scene), motion = createMotion();
    const station = createStations({ scene, player: () => player, dock: () => null, game });
    const wrists = scene.getObjectByName('Local view hands').children;
    const hookArm = wrists[i], handArm = wrists[1-i], hook = hookArm.getObjectByName('hook'), hand = handArm.getObjectByName('grip');
    const gold = i === 1;
    obj.userData.gold = gold;
    const look = {
      gear: { hook: gold ? 'hook_gold' : 'hook', hookSide: side, outfit: 'coat' },
      v4: { female: gender === 'female', lod, v7: true, atlasMeshes: [mesh], items: { ['hand' + side]: { id, obj } } },
    };
    const apply = (vr = null) => {
      station.update(motion, camera.position, null, player, 'helm', vr);
      view.update(camera, null, {}, 'helm', 1, vr, motion, look);
      scene.updateMatrixWorld(true);
    };
    for (let k = -50; k <= 50; k++) {
      steer.value = k * .02;
      apply();
      assert.equal(hook.visible, true);
      assert.equal(hookArm.getObjectByName('grip').visible, false);
      assert.equal(hookArm.getObjectByName('open').visible, false);
      assert.ok(hand.visible && hand.geometry.userData.sourceArm);
      assert.ok(hook.geometry.userData.sourceHook);
      assert.equal(hook.material, obj.material);
      assert.ok(hookArm.position.distanceTo(motion.reach[i]) < .0001);
      assert.ok(hookArm.getObjectByName('sleeve').position.distanceTo(hook.position) < .0001);
      const metal = contact(hook, body, wheel, size), skin = contact(hand, body, wheel, size);
      assert.ok(metal.min >= -.00025 && skin.min >= -.00025, `metal ${metal.min} / skin ${skin.min}`);
      if (motion.rimLift[i] < .001) assert.ok(metal.min < .0018 && metal.close > 3, 'real metal touches the timber');
      if (motion.rimLift[1-i] < .001) assert.ok(skin.min < .002 && skin.close > 15, 'real skin touches the timber');
    }
    steer.value = 0;
    apply();
    const anchor = motion.reach[i].clone();
    const track = (p, closed) => ({ tracked: true, b: [false, closed], position: p, quaternion: new T.Quaternion() });
    const free = anchor.clone().add(new T.Vector3(0, .4, 0));
    const vr = { left: track(free, false), right: track(free, false) };
    apply(vr);
    assert.ok(hookArm.position.equals(free));
    assert.equal(hook.scale.x, 1, 'unheld VR hook stays at controller scale');
    vr[i ? 'right' : 'left'] = track(anchor, true);
    apply(vr);
    assert.ok(hookArm.position.distanceTo(anchor) < .0001);
    assert.ok(contact(hook, body, wheel, size).min < .0018);
  });
}
