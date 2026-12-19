import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import * as T from '../vendor/three-0.165.0/build/three.module.min.js';
register('./helpers/threeLoader.mjs', import.meta.url);
globalThis.location = { search: '?coast=1', href: 'http://local/' };
const BT = await import('../js/island/battery.js');
const CO = await import('../js/island/coast.js');
const F = await import('../js/island/foot.js');
const PV = await import('../js/island/plazaTown.js');
const walkY=(x,z)=>{const [lx,lz]=CO.w2t(x,z);return F.mainMoleDeckAt(x,z) ?? (lx>=90&&lx<=CO.QUAY.lx1&&lz>=0&&lz<=4.8?Math.max(F.H(x,z),PV.bwY(lx)):F.H(x,z));};
const { Kit } = await import('../js/island/kit.js');
const { dressBatteryBoulders } = await import('../js/island/plazaShops.js');

test('battery route paint uses existing terrain and a smaller same-bucket marking mesh', () => {
  const k = new Kit();
  BT.buildArt({ k, W: (k, g, c, mat, m, outline) => k.add(g, c, { mat, m, outline }), box: (...a) => new T.BoxGeometry(...a), cyl: (...a) => new T.CylinderGeometry(...a), T: CO.t2w, H: F.H, walkY, plazaLink: true, addBox() {}, addCirc() {}, torchPost() {}, F: [], C: { STONE: 0xaaaaaa, STONE_D: 0x999999, WOOD: 0x996635, IRON: 0x30343a } });
  const pieces = k.pieces.filter(p => p.key === 'brass_battery');
  assert.equal(pieces.length, 4);
  assert.ok(pieces.every(p => p.bucket === 'toon' && p.o === -1));
  let triangles = 0;
  for (const p of pieces) {
    const g = k.b.get(p.bucket)[p.gi], P = g.attributes.position, N = g.attributes.normal;
    triangles += P.count / 3;
    for (let i = 0; i < P.count; i++) {
      const lift = P.getY(i) - walkY(P.getX(i), P.getZ(i));
      assert.ok(lift > 0.021 && lift < 0.052, 'paint follows the real walk surface');
      assert.ok(N.getY(i) > 0.8, 'front surface faces up');
    }
  }
  assert.ok(triangles < 6 * (64 + 2 * 12)); // old 6 rings + 12 cuboid ticks
  assert.deepEqual(BT.BATTERY_GUIDE[0], [BT.FOOT.lx0, 0]);
  const fakeAtlas = new Proxy({}, { get: () => [0, 0, 1, 1] });
  for (const name of ['buildStreet', 'buildInland', 'buildCoast']) F[name](fakeAtlas, true, []);
  assert.ok(BT.pave(173, 25) > .8, "stone connector covers the grass break between approach and deck");
  const ring = Array.from({length:65},(_,i)=>BT.batteryConcourse(i/64*Math.PI*2));
  const paths=[BT.BATTERY_PLAZA_LINK,BT.BATTERY_LIGHTHOUSE_LINK,BT.BATTERY_GUIDE,ring];
  assert.deepEqual(BT.BATTERY_PLAZA_LINK.at(-1),BT.BATTERY_GUIDE[0]);
  assert.ok(BT.BATTERY_PLAZA_LINK.includes(BT.BATTERY_LIGHTHOUSE_LINK[0]) ||
    BT.BATTERY_PLAZA_LINK.some(([x,z])=>x===BT.BATTERY_LIGHTHOUSE_LINK[0][0]&&z===BT.BATTERY_LIGHTHOUSE_LINK[0][1]));
  for (const path of paths) for (let i = 1; i < path.length; i++) {
    const [x0, z0] = path[i - 1], [x1, z1] = path[i];
    const len = Math.hypot(x1 - x0, z1 - z0), n = Math.ceil(len * 4);
    let prev;
    for (let j = 0; j <= n; j++) {
      const [x, z] = CO.t2w(x0 + (x1 - x0) * j / n, z0 + (z1 - z0) * j / n);
      const h = walkY(x,z);
      assert.ok(!F.hitCollider(x, z, 0.45), 'route center stays clear');
      assert.ok(prev === undefined || Math.abs(h - prev) < 0.16, 'no abrupt vertical step');
      prev = h;
    }
  }
});

test('rock finish changes only local rock colors, never texture layers, normals or positions', () => {
  const g = new T.BufferGeometry();
  for (const [name, array, size] of [
    ['position', [0,8,0, 5,8,0, 0,22,0, 0,9,0], 3],
    ['normal', [0,1,0, 0,1,0, 0,1,0, 0,1,0], 3],
    ['uv', [0,0, 0,0, 0,0, .1,0], 2],
    ['color', Array(12).fill(.33), 3],
  ]) g.setAttribute(name, new T.Float32BufferAttribute(array, size));
  const before = g.clone().attributes;
  assert.equal(dressBatteryBoulders(g, [[160, 42, 1.5]]), 1);
  assert.notDeepEqual([...g.attributes.color.array.slice(0, 3)], [...before.color.array.slice(0, 3)]);
  assert.deepEqual([...g.attributes.color.array.slice(3)], [...before.color.array.slice(3)]);
  for (const k of ['position', 'normal', 'uv']) assert.deepEqual(g.attributes[k].array, before[k].array);
});
