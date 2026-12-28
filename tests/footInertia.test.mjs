import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const T = await import('three');
const { PHYS, newBody, jumpBody, placeBody, stepBody, poseBody } = await import('../js/onfoot/physics.js');
const { WALK, JUMP, jumpArc, createWalker } = await import('../js/onfoot/walker.js');
const v0 = Math.sqrt(2 * JUMP.h * JUMP.g), flight = 2 * v0 / JUMP.g;
const near = (x, y, tol = 1e-8) => assert.ok(Math.abs(x - y) < tol, `${x} vs ${y}`);
const flat = { ground: () => 0, water: () => null, blocked: () => false };

function setup(world = flat) {
  const obj = new T.Group(), pirate = { object: obj, update() {} };
  const hooks = new Map(), saved = globalThis.addEventListener;
  let player;
  try {
    globalThis.addEventListener = (key, fn) => hooks.set(key, fn);
    player = createWalker({ camera: new T.PerspectiveCamera(), canvas: { addEventListener() {} }, world, pirate });
  } finally {
    if (saved === undefined) delete globalThis.addEventListener;
    else globalThis.addEventListener = saved;
  }
  player.enter(0, 0, 0); player.w.look = Infinity;
  return { ...player, obj, blur: hooks.get('blur') };
}

test('local jumps track the wire arc and correct contact speed from 10 to 144 fps', () => {
  for (const hz of [10, 15, 24, 30, 60, 90, 120, 144]) {
    const b = newBody(), dt = 1 / hz;
    placeBody(b, flat, 0, 0); assert.ok(jumpBody(b, JUMP.h));
    for (let i = 1; i <= Math.ceil(flight * hz); ++i) {
      const e = stepBody(b, flat, 0, 0, dt);
      near(b.y, jumpArc(i * dt));
      if (i * dt < flight) assert.equal(e, null);
      else { assert.equal(e, 'land'); near(b.impact, v0); near(b.landAge, i * dt - flight); }
    }
    assert.equal(stepBody(b, flat, 0, 0, dt), null);
  }
});

test('one late ledge jump, no double jump or grace on forced drops', () => {
  const cliff = { ground: x => x > .5 ? -6 : 0 };
  for (const delay of [.01, .08, .09, .18]) {
    const b = newBody();
    placeBody(b, cliff, 0, 0);
    assert.equal(stepBody(b, cliff, 1, 0, delay), 'fall');
    near(b.y, -PHYS.g * delay * delay / 2);
    assert.equal(jumpBody(b, JUMP.h), delay <= .085);
    assert.equal(jumpBody(b, JUMP.h), false);
  }
  const b = newBody(); b.air = true; b.vy = -3;
  assert.equal(jumpBody(b, JUMP.h), false);
  placeBody(b, cliff, 0, 0); assert.equal(b.ev, null);
  b.climb = .2; assert.equal(jumpBody(b, JUMP.h), false);
});

test('near-landing taps consume exactly one network jump, even on a long last frame', () => {
  for (const lead of [.095, .105]) {
    const a = setup();
    a.jump(); a.update(.2); a.update(.2); a.update(flight - lead - .4);
    assert.ok(a.w.vy < 0);
    assert.ok(a.onKey({ code: 'Space', repeat: false }, true));
    a.update(.145);
    const queued = lead < JUMP.buffer;
    assert.equal(a.w.jumps, queued ? 2 : 1);
    assert.equal(a.w.air, queued); assert.equal(a.w.body.jumpBuffer, 0);
    assert.equal(a.w.falls, 0); // normal jumps never count as hard falls
    a.onKey({ code: 'Space', repeat: true }, true);
    for (let i = 0; i < 80; i++) a.update(1 / 60);
    assert.equal(a.w.air, false); assert.equal(a.w.jumps, queued ? 2 : 1);
  }
});

test('blur, teleport, special actions and submersion clear any pending jump', () => {
  for (const action of ['blur', 'teleport', 'ride', 'rest', 'splash', 'admin']) {
    const world = { ...flat }, a = setup(world);
    a.jump(); a.update(.25); a.update(.2); a.jump(); a.update(.01);
    assert.ok(a.w.body.jumpBuffer > 0);
    if (action === 'blur') a.blur();
    if (action === 'teleport') a.enter(0, 0, 0);
    if (action === 'ride') a.w.ride = () => 'done';
    if (action === 'rest') a.w.rest = 'sit';
    if (action === 'admin') a.w.adminHook = () => true;
    if (action === 'splash') { world.water = () => PHYS.float; world.ground = () => -4; }
    a.update(.1);
    assert.equal(a.w.body.jumpBuffer, 0, action);
    assert.equal(a.w.jumps, 1); assert.equal(a.obj.userData.landImpact, action === 'blur' ? a.w.body.impact : 0);
  }
});

test('local and remote poses expose the same flight velocity and one landing impulse', () => {
  const a = setup(), b = newBody(), peer = new T.Group(), dt = 1 / 60;
  placeBody(b, flat, 0, 0); a.jump();
  let impulses = 0;
  for (let i = 1; i <= 50; ++i) {
    a.update(dt); poseBody(peer, b, 0, 0, 0, 0, i * dt, jumpArc(i * dt));
    const local = a.obj.userData, remote = peer.userData;
    assert.equal(remote.air, local.air);
    near(remote.airVy, local.airVy); near(remote.airTime, local.airTime);
    near(remote.landImpact, local.landImpact);
    if (local.landImpact > 0) ++impulses;
    assert.ok(a.obj.scale.y >= .975 && a.obj.scale.y <= 1);
  }
  assert.equal(impulses, 1);
});

test('turns respond consistently across frame rates, ADS and carry instantly cap speed', () => {
  const ends = [];
  for (const hz of [15, 30, 60, 120]) {
    const a = setup(), w = a.w, dt = 1 / hz;
    w.keys.KeyW = w.keys.ShiftLeft = true;
    for (let i = 0; i < hz; i++) a.update(dt);
    const z = w.z;
    w.keys.KeyW = false; w.keys.KeyD = true;
    for (let i = 0; i < hz; i++) a.update(dt);
    // One second accelerating then one second shedding the previous
    // direction at the walker's 13/s response, at the current sprint speed.
    near(w.z-z,WALK.run*(1-Math.exp(-13))**2/13,1e-6);
    ends.push([w.x, w.z]);
    w.moveK = .5; w.carryK = .8; w.faceYaw = 1.45;
    a.update(dt); near(w.yaw, 1.45);
    assert.ok(w.speed <= WALK.walk * .4 + 1e-8);
    const x = w.x;
    w.keys.KeyD = false; w.keys.KeyA = true;
    a.update(dt); assert.ok(w.x > x && w.x - x < WALK.walk * .4 * dt);
    w.keys.KeyA = false;
    const at = [w.x, w.z]; a.update(dt);
    assert.deepEqual([w.x, w.z], at);
  }
  for (const [x,z] of ends) { near(x, ends[0][0]); near(z, ends[0][1]); }
});

test('air steering retains bounded lateral velocity while the joystick is pushed', () => {
  const a = setup(), w = a.w;
  Object.assign(w.joy, { x: 0, y: -1, on: true });
  for (let i = 0; i < 60; i++) a.update(1 / 60);
  a.jump(); a.update(1 / 60);
  const z = w.z;
  Object.assign(w.joy, { x: 1, y: 0 });
  a.update(.04);
  assert.ok(w.x < 0 && w.z > z && Math.hypot(w.x, w.z - z) < WALK.run * .04);
  const at = [w.x, w.z]; w.joy.on = false; a.update(.05);
  assert.deepEqual([w.x, w.z], at);
});

test('wall sliding keeps tangent speed and collision checks stay within 30 cm', () => {
  for (const hz of [10, 30, 120]) {
    let longest = 0;
    const world = { ...flat, blocked(x, z, px, pz) {
      longest = Math.max(longest, Math.hypot(x - px, z - pz));
      return x < -.1;
    } };
    const { w, update } = setup(world);
    w.keys.KeyD = w.keys.KeyW = w.keys.ShiftLeft = true;
    for (let i = 0; i < hz; i++) update(1 / hz);
    assert.ok(w.x >= -.1);
    const along=WALK.run*Math.SQRT1_2*(1-(1-Math.exp(-13))/13);
    // The first frame can travel up to .1 before contacting the wall.
    near(w.z,along,.1);
    assert.ok(longest <= .300001);
  }
});

test('deep water preserves surface kicks, current drift, splash and pull-up', () => {
  const world = { ...flat, ground: () => -4, water: () => 0, current(x,z,y,out) { out.x = .75; } };
  const a = setup(world), b = a.w.body;
  a.update(.1); near(a.w.x, .075); near(a.w.y, -PHYS.float);
  a.jump(); a.update(.05); assert.equal(a.w.pose, 'hop');
  a.jump(); a.update(.2); a.update(.14);
  assert.equal(a.w.jumps, 1); assert.equal(b.ev, 'splash'); assert.equal(a.w.pose, 'tread');
  assert.equal(a.obj.userData.landImpact, 0);
  world.ground = () => .1; world.water = () => null;
  a.update(.016); assert.equal(a.w.pose, 'climb');
  a.jump(); a.update(.016); assert.equal(a.w.jumps, 1);
  for (let i = 0; i < 40; i++) a.update(1 / 60);
  near(a.w.y, .1); assert.equal(b.air, false); assert.equal(b.climb, 0);
});

test('slope tracking, raised floors and bridge layers preserve valid contact', () => {
  let layer;
  const floor = { ground: x => x * .1, layer: y => { layer = y; } };
  const b = newBody(); placeBody(b, floor, 0, 0);
  for (let i = 1; i <= 50; i++) {
    stepBody(b, floor, .1 * i, 0, .02, 5);
    near(b.y, i * .01); assert.equal(layer, null); assert.equal(b.air, false);
  }
  jumpBody(b, JUMP.h); floor.ground = () => 1;
  assert.equal(stepBody(b, floor, 5, 0, .01, 5), 'land');
  assert.equal(b.impact, 0); near(b.y, 1);
});

function assertStance(a, crouch, slide) {
  for (const state of [a.w, a.obj.userData]) {
    assert.equal(state.slide, slide);
    assert.equal(state.crouch, crouch);
  }
}

function sprintSlide(world = flat, hz = 60) {
  const a = setup(world);
  a.w.keys.KeyW = a.w.keys.ShiftLeft = true;
  for (let i = 0; i < hz; i++) a.update(1 / hz);
  assert.equal(a.canSlide(), true);
  assert.equal(a.toggleCrouch(), true);
  assertStance(a, true, true);
  return a;
}

test('crouch toggles, eases the orbit camera, and respects speed caps', () => {
  const a = setup(), w = a.w;
  assert.equal(a.canSlide(), false); a.toggleCrouch();
  assertStance(a, true, false);
  w.keys.KeyW = true;
  a.update(.016); assert.ok(w.cameraDrop > 0 && w.cameraDrop < .18);
  for (let i = 1; i <= 60; ++i) a.update(1 / 60);
  near(w.cameraDrop, .18, .001); near(w.speed, 2.2, .001);
  w.moveK = .5; a.update(.016); near(w.speed, 1.1);
  a.toggleCrouch(); assertStance(a, false, false);
  for (let i = 0; i < 30; ++i) a.update(1 / 60);
  near(w.cameraDrop, 0, .001);
});

test('flat and sloped slides inherit speed, decay, and enter crouch at every tested frame rate', () => {
  const lengths = [];
  for (const slope of [-.2, 0, .2]) {
    let reference;
    for (const hz of [10, 15, 30, 60, 120]) {
      const a = sprintSlide({ ...flat, ground: (x, z) => slope * z }, hz);
      const w = a.w, start = w.z;
      let frames = 0;
      while (w.slide && frames++ <= hz * 2) {
        const before = w.speed;
        a.update(1 / hz);
        assert.ok(w.speed <= before && w.speed <= WALK.run);
        near(w.y, slope * w.z);
      }
      assertStance(a, true, false);
      assert.ok(frames <= Math.ceil(1.25 * hz));
      reference ??= w.z - start;
      near(w.z - start, reference);
      a.update(1 / hz); assertStance(a, true, false); // held sprint
      w.keys.ShiftLeft = false; a.update(1 / hz);
      w.keys.ShiftLeft = true; a.update(1 / hz);
      assertStance(a, false, false);
    }
    lengths.push(reference);
  }
  assert.ok(lengths[0] > lengths[1] && lengths[1] > lengths[2]);
  near(lengths[1], 6.42, .01);
});

test('slides coast after stick release, steer gradually, and allow a separate weapon facing', () => {
  const a = sprintSlide(), w = a.w, z0 = w.z;
  w.keys.KeyW = w.keys.ShiftLeft = false; w.faceYaw = 1.7;
  for (let i = 0; i < 12; ++i) a.update(1 / 60);
  assert.ok(w.z > z0 + 1.6); near(w.x, 0); near(w.yaw, 1.7);
  assert.ok(w.cameraDrop > .32 && w.cameraDrop < .35);
  w.joy = { on: true, x: 1, y: 0 };
  const z1 = w.z;
  for (let i = 0; i < 18; ++i) a.update(1 / 60);
  assert.ok(w.x < -.1 && w.z > z1); near(w.yaw, 1.7);
  a.toggleCrouch(); assertStance(a, false, false);
});

test('solid obstacles stop a fast slide without clipping or side-stepping', () => {
  let wall = Infinity;
  const a = sprintSlide({ ...flat, blocked: (x,z) => z >= wall });
  wall = a.w.z + .6;
  a.update(.18);
  assert.ok(a.w.z < wall && a.w.z > wall - .30);
  near(a.w.x, 0); near(a.w.speed, 0); assertStance(a, true, false);
  assert.equal(a.canSlide(), false);
});

test('jump, KO, boarding, seats, terrain breaks and water interrupt a slide', () => {
  for (const event of ['jump', 'down', 'exit', 'rest', 'ride', 'shore', 'ledge', 'dive', 'blur']) {
    const world = { ...flat }, a = sprintSlide(world), w = a.w;
    if (event === 'jump') a.jump();
    if (event === 'down') { w.down = true; a.jump(); }
    if (event === 'exit') a.exit();
    if (event === 'rest') w.rest = 'sit';
    if (event === 'ride') w.ride = () => 'riding';
    if (event === 'blur') a.blur();
    if (event === 'shore') world.water = () => .08;
    if (event === 'ledge') world.ground = () => -7;
    if (event === 'dive') { world.water = () => PHYS.float; world.ground = () => -4; }
    a.update(.15);
    assertStance(a, false, false);
    if (event === 'jump') { assert.equal(w.air, true); assert.equal(w.jumps, 1); }
    if (event === 'down') { near(w.speed, 0); assert.equal(w.jumps, 0); }
    if (event === 'dive') assert.equal(w.swim, true);
    if (event === 'ledge') assert.equal(w.air, true);
    if (event !== 'blur') assert.equal(a.toggleCrouch(), false, event);
  }
});

test('no slide from stationary input, ordinary walking, carry, ADS or dead velocity', () => {
  for (const mode of ['idle','walk','carry','ads','stopped']) {
    const a = setup(), w = a.w;
    w.keys.KeyW = mode !== 'idle'; w.keys.ShiftLeft = mode !== 'walk';
    if (mode === 'carry') w.carryK = .8;
    if (mode === 'ads') w.moveK = .5;
    for (let i = 0; i < 40; ++i) a.update(1 / 60);
    if (mode === 'stopped') { w.keys.KeyW = false; a.update(1 / 120); }
    assert.equal(a.canSlide(), false, mode);
    a.toggleCrouch(); assertStance(a, true, false);
  }
});
