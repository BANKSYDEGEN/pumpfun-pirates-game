import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import * as THREE from '../vendor/three-0.165.0/build/three.module.min.js';
register('./helpers/threeLoader.mjs', import.meta.url);
const C = await import('../js/island/coliseum.js');
const CO = await import('../js/island/coast.js');
const { Kit } = await import('../js/island/kit.js');

test('Coliseum exposes 8 groups of 3 distinct, ring-facing spectator seats clear of entrances', () => {
  const S = C.COLISEUM_CREW_SEATS;
  const [cx, cz] = CO.t2w(C.COLISEUM_RING.lx, C.COLISEUM_RING.lz);
  assert.equal(S.length, 24);
  assert.ok(Object.isFrozen(S));
  for (const [i, p] of S.entries()) {
    assert.deepEqual([p.slot, p.crew], [Math.floor(i / 3), i % 3]);
    assert.ok(Object.isFrozen(p));
    const [lx, lz] = CO.w2t(p.x, p.z);
    assert.ok(C.inFoot(lx, lz) && !C.inFoot(lx, lz, 5.5), 'bench belongs to the outer cavea, not the ring or aisle');
    const facing = Math.sin(p.yaw) * (cx - p.x) + Math.cos(p.yaw) * (cz - p.z);
    assert.ok(Math.abs(facing - Math.hypot(cx - p.x, cz - p.z)) < 0.001);
    for (const gate of [C.MAIN_GATE, C.FISH_GATE, C.BATTERY_GATE, C.CASTLE_GATE]) {
      const d = Math.hypot((gate.shellLx ?? gate.lx) - lx, gate.lz - lz);
      assert.ok(d > (gate.opening ?? gate.w) / 2 + 2.5, 'seat clears each preserved gate mouth');
    }
    for (const q of S.slice(i + 1)) assert.ok(Math.hypot(p.x - q.x, p.z - q.z) > 1.15);
  }
});

test('all 24 exported seating points sit on visible batched geometry; arena inlays are flush and outline-free', () => {
  const k = new Kit();
  const colors = { WOOD_D: 0x704421, IRON: 0x2b2f36 };
  const boxes = [], circs = [];
  C.buildArt({ k, W: (k, g, c, mat, m, outline) => k.add(g, c, { mat, m, outline }), box: (...a) => new THREE.BoxGeometry(...a), cyl: (...a) => new THREE.CylinderGeometry(...a), T: CO.t2w, H: () => C.FOOT.y,
    addBox: (...args) => boxes.push(args), addCirc: (...args) => circs.push(args), addDeck() {}, F: [], C: colors });
  const root=k.build({toon:new THREE.MeshBasicMaterial()},{});
  root.updateMatrixWorld(true);
  const stands=root.children.filter(m=>m.userData.visualSection==='coliseum_stands');
  const seal=root.children.filter(m=>m.userData.visualSection==='coliseum_seal');
  assert.equal(stands.length,1);
  assert.equal(seal.length,1);
  assert.ok([...stands,...seal].every(m=>m.userData.noMerge && m.material.isMeshStandardMaterial));
  for (const p of C.COLISEUM_CREW_SEATS) {
    const ray = new THREE.Raycaster(new THREE.Vector3(p.x, p.y + .15, p.z), new THREE.Vector3(0, -1, 0), 0, .3);
    const hits = ray.intersectObjects(stands);
    assert.ok(hits.length && Math.abs(hits[0].point.y - p.y) < 0.00001, 'pelvis anchor coincides with actual bench top');
  }
  const [centerX,centerZ]=CO.t2w(C.COLISEUM_RING.lx,C.COLISEUM_RING.lz);
  const floorRay=new THREE.Raycaster(new THREE.Vector3(centerX,C.FOOT.y+.22,centerZ),new THREE.Vector3(0,-1,0),0,.3);
  const floorHit=floorRay.intersectObjects(seal)[0];
  assert.ok(floorHit && Math.abs(floorHit.point.y-(C.FOOT.y+.105))<.00001,'floor seal is flush');
  const { lx, lz, rx, rz } = C.COLISEUM_RING;
  for (let i = -10; i <= 10; i++) for (let j = -10; j <= 10; j++) {
    if (i * i + j * j > 100) continue;
    const [x, z] = CO.t2w(lx + i * rx / 10, lz + j * rz / 10);
    assert.ok(!circs.some(([a, b, r]) => Math.hypot(x - a, z - b) < r + .3));
    assert.ok(!boxes.some(([a, b, w, d, yaw]) => {
      const dx = x - a, dz = z - b, c = Math.cos(yaw), s = Math.sin(yaw);
      return Math.abs(dx * c - dz * s) < w / 2 + .3 && Math.abs(dx * s + dz * c) < d / 2 + .3;
    }), 'no permanent collider intrudes into the marked ring');
  }
});
