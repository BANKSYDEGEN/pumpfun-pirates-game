import test from 'node:test';
import assert from 'node:assert/strict';
import { bindShipMotion, motionOf, stepShipMotion } from '../js/shipMotion.js';

function ship(...materials) {
  return {
    rotation: { y: 0 },
    userData: { disposals: 0, dispose() { this.disposals++; } },
    children: materials.map(material => ({ material })),
    traverse(fn) { fn(this); this.children.forEach(fn); }
  };
}

// Three clones material data and shares texture maps. Shader callbacks have
// to be reinstalled explicitly, and the default program key depends on them.
function toon(userData) {
  return {
    isMeshToonMaterial: true, userData, map: {}, disposals: 0,
    clone() { return { ...toon({ ...userData }), map: this.map }; },
    dispose() { this.disposals++; },
    customProgramCacheKey() { return this.onBeforeCompile.toString(); },
    onBeforeRender() {},
    onBeforeCompile(shader, renderer) {
      shader.uniforms.sourceClock = renderer.clock;
      if (userData.uEdge) shader.uniforms.uCanvasMotion = { value: { x: 0, y: 0 } };
      if (userData.shipMotion) shader.uniforms.uShipMotion = { value: { x: 0, y: 0 } };
    }
  };
}
const renderer = { clock: { value: 12 } };
function compile(material) {
  const shader = { uniforms: {} };
  material.onBeforeCompile(shader, renderer);
  assert.equal(shader.uniforms.sourceClock, renderer.clock);
  return shader.uniforms;
}
function close(a, b) { assert.ok(Math.abs(a - b) < 1e-10, `${a} differs from ${b}`); }

test('cached hulls and sails get one local material per source and keep the original shader program', () => {
  const hull = toon({ shipMotion: true }), sail = toon({ uEdge: { value: 0 } });
  const wood = toon({}), glow = { userData: { shipMotion: true } };
  const shared = [hull, sail, wood, glow];
  const a = ship(hull, shared), b = ship(hull, shared);
  bindShipMotion(a);
  bindShipMotion(b);
  const [aHull, aSail, aWood, aGlow] = a.children[1].material;
  const [bHull, bSail] = b.children[1].material;
  bindShipMotion(a);
  assert.equal(a.children[0].material, aHull);
  assert.equal(b.children[0].material, bHull);
  assert.equal(aWood, wood);
  assert.equal(aGlow, glow);
  assert.equal(shared[0], hull);
  assert.equal(shared[1], sail);
  for (const [source, first, second] of [[hull, aHull, bHull], [sail, aSail, bSail]]) {
    assert.equal(new Set([source, first, second]).size, 3);
    assert.equal(first.map, source.map);
    assert.equal(first.customProgramCacheKey(), source.customProgramCacheKey());
    assert.equal(second.customProgramCacheKey(), source.customProgramCacheKey());
    assert.equal(first.onBeforeRender, source.onBeforeRender);
  }
  const flowA = compile(aHull).uShipMotion, flowB = compile(bHull).uShipMotion;
  assert.equal(compile(aSail).uCanvasMotion, flowA);
  assert.equal(compile(bSail).uCanvasMotion, flowB);
  assert.notEqual(flowA, flowB);
  stepShipMotion(a, { dt: 0.1, speed: 10 });
  assert.ok(flowA.value.x > 0);
  assert.deepEqual(flowB.value, { x: 0, y: 0 });
  assert.deepEqual(compile(hull).uShipMotion.value, { x: 0, y: 0 });

  const stateA = motionOf(a);
  a.userData.dispose();
  assert.equal(a.userData.disposals, 1);
  assert.notEqual(motionOf(a), stateA);
  assert.equal(aHull.disposals, 1);
  assert.equal(aSail.disposals, 1);
  for (const m of [bHull, bSail, hull, sail, wood]) assert.equal(m.disposals, 0);
  stepShipMotion(b, { dt: 0.1, speed: 5 });
  assert.ok(flowB.value.x > 0);
  b.userData.dispose();
  assert.equal(bHull.disposals, 1);
  assert.equal(bSail.disposals, 1);
});

test('a yaw crossing at ±π is a small signed turn, while a network snap adds no turn', () => {
  for (const sign of [1, -1]) {
    const boat = ship(), { flow, trail } = motionOf(boat);
    const dt = 1 / 60;
    boat.rotation.y = sign * (Math.PI - 0.005);
    stepShipMotion(boat, { dt });
    boat.rotation.y *= -1;
    stepShipMotion(boat, { dt });
    assert.ok(flow.value.y * sign > trail.value.y * sign && trail.value.y * sign > 0);
    const previous = Math.abs(flow.value.y);
    boat.rotation.y = 0;
    stepShipMotion(boat, { dt });
    assert.ok(flow.value.y * sign > 0 && Math.abs(flow.value.y) < previous);
  }
});

test('the same half-second maneuver produces matching flow and slower trails at 30 and 60 fps', () => {
  function run(fps) {
    const boat = ship(), state = motionOf(boat);
    stepShipMotion(boat, { dt: 1 / fps });
    for (let i = 1; i <= fps / 2; i++) {
      boat.rotation.y = -0.6 * i / fps;
      stepShipMotion(boat, { dt: 1 / fps, speed: -8 });
    }
    return state;
  }
  const a = run(30), b = run(60);
  for (const part of ['flow', 'trail']) {
    const v = a[part].value;
    close(v.x, b[part].value.x);
    close(v.y, b[part].value.y);
    assert.ok(v.x > 0 && v.x < 0.8 && v.y < 0 && v.y > -0.6);
  }
  assert.ok(a.flow.value.x > a.trail.value.x);
});

test('pause holds motion, long gaps clear it and respawn does not inherit a previous heading', () => {
  const boat = ship(), { flow, trail } = motionOf(boat);
  const tick = (dt, speed, alive) => stepShipMotion(boat, { dt, speed, alive });
  tick(0.1, 10);
  boat.rotation.y = 0.08;
  tick(0.1, 10);
  const before = [{ ...flow.value }, { ...trail.value }];
  tick(0, 0);
  assert.deepEqual([flow.value, trail.value], before);
  tick(1, 10);
  const rest = [{ x: 0, y: 0 }, { x: 0, y: 0 }];
  assert.deepEqual([flow.value, trail.value], rest);
  tick(0.1, 100);
  tick(0.1, 10, false);
  assert.deepEqual([flow.value, trail.value], rest);
  boat.rotation.y += 0.05;
  tick(0.1, NaN);
  assert.deepEqual([flow.value, trail.value], rest);
});
