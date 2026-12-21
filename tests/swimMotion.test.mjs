import './helpers/threeRegister.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
const T = await import('three');
const { swimPose, BONES, TAU, crawlCadence } = await import('../js/onfoot/swimPose.js');
const { createWalker } = await import('../js/onfoot/walker.js');
const { PHYS, SWIM_SURGE } = await import('../js/onfoot/physics.js');
const dt = 1 / 60;

function rig() {
  const scene = new T.Group(), p = { scene };
  for (const name of BONES) {
    const b = new T.Bone(); b.name = name.replace('.', '');
    if (name.startsWith('forearm')) b.position.x = name.endsWith('.L') ? .22 : -.22;
    scene.add(b);
  }
  return p;
}

function sample(p, state, speed, data = null, h = dt) {
  for (const b of p.scene.children) b.quaternion.identity();
  const own = swimPose(p, state, h, speed, .5, data);
  p.post();
  for (const b of p.scene.children) assert.ok(Math.abs(b.quaternion.lengthSq() - 1) < 1e-6);
  return own;
}

function pool({ bed = -8, shallow = false } = {}) {
  const obj = new T.Group(), p = rig();
  const pirate = { object: obj, update(h,speed,state) { sample(p,state,speed,obj.userData,h); } };
  const world = { ground: () => bed, water: () => 0, blocked: (x,z) => z > 1 };
  const old = globalThis.addEventListener; let walker;
  try {
    globalThis.addEventListener = () => {};
    walker = createWalker({ camera: new T.PerspectiveCamera(), world, pirate, canvas: { addEventListener() {} }, canExplore: () => !shallow });
  } finally {
    if (old === undefined) delete globalThis.addEventListener;
    else globalThis.addEventListener = old;
  }
  walker.enter(0,0,0);
  return { ...walker, obj, p, world };
}

test('swim cadence remains bounded through sprint and surge, alternating breathing sides', () => {
  const p = rig();
  const cadence = [PHYS.swim[0],PHYS.swim[1],SWIM_SURGE.speed[1]].map(crawlCadence);
  assert.ok(cadence[0] > .85 && cadence[0] < cadence[1] && cadence[1] < cadence[2] && cadence[2] <= 1.36);
  let left = 0, right = 0, previous = null, maxDelta = 0;
  for (let i = 0; i < 270; i++) {
    sample(p,'swim',PHYS.swim[0]);
    if (i < 35) continue;
    const { B } = p._swRig;
    const yaw = new T.Euler().setFromQuaternion(B.head.quaternion).y;
    if (yaw > .55) left++;
    if (yaw < -.55) right++;
    if (previous) maxDelta = Math.max(maxDelta,previous.angleTo(B['upperarm.L'].quaternion));
    previous = B['upperarm.L'].quaternion.clone();
  }
  assert.ok(left && right); assert.ok(maxDelta < .30);
});

test('changing depth blends arm sweeps, six-beat crawl becomes a submerged glide', () => {
  const p = rig(), q = rig();
  for (let i=0; i<60; i++) {
    sample(p,'swim',4);
    sample(q,'swim',4,{diveDepth:2.65,diveVy:0});
  }
  const a = p._swRig.B, b = q._swRig.B;
  assert.ok(a['upperarm.R'].quaternion.angleTo(b['upperarm.R'].quaternion) > .3);
  const start = b['shin.L'].quaternion.clone();
  for (let i=0;i<12;i++) sample(q,'swim',4,{diveDepth:2.65,diveVy:0});
  assert.ok(start.angleTo(b['shin.L'].quaternion) > .04);
  sample(q,'tread',0,{diveDepth:1.52,diveVy:2});
  assert.ok(Math.abs(q._sw.under - .5) < .01);
});

test('free swim descends, hovers, dives deeper and surfaces with correct body pitch', () => {
  const a = pool(), data = a.obj.userData;
  assert.ok(a.freeSwim.enter());
  for (let i=0;i<29;i++) a.update(dt);
  const down = a.obj.rotation.x;
  assert.ok(data.diveVy < -2 && data.diveDepth > 2 && down > Math.PI/2);
  for (let i=0;i<60;i++) a.update(dt);
  const hover = a.obj.rotation.x;
  assert.ok(hover < down && Math.abs(data.diveVy)<.01);
  assert.equal(a.freeSwim.depth,2.65);
  assert.ok(a.freeSwim.diveDeeper());
  for (let i=0;i<80;i++) a.update(dt);
  assert.equal(a.freeSwim.depth,4.3);
  assert.ok(a.freeSwim.rise());
  for (let i=0;i<18;i++) a.update(dt);
  assert.ok(data.diveVy > 3 && a.obj.rotation.x < hover);
  for (let i=0;i<60;i++) a.update(dt);
  assert.equal(a.freeSwim.active,false); assert.equal(a.w.pose,'tread');
  assert.equal(data.diveDepth,0); assert.equal(data.diveVy,0);
  assert.equal(a.w.y,-PHYS.float);
});

test('shallow seabed, blockers, waterline safety and exploration permission remain authoritative', () => {
  const a = pool({bed:-2.12});
  assert.equal(pool({bed:-1.7}).freeSwim.enter(),false);
  assert.equal(pool({shallow:true}).freeSwim.enter(),false);
  assert.ok(a.freeSwim.enter());
  a.w.keys.KeyW = true;
  for (let i=0;i<90;i++) {
    a.update(dt);
    assert.ok(a.w.y >= -2.12 + .14 - 1e-6 && a.w.z <= 1);
    assert.ok(a.obj.position.y > -2.12);
  }
  a.jump();
  for (let i=0;i<24;i++) a.update(dt);
  assert.equal(a.freeSwim.active,false);
});

test('legacy poses and their mixer release remain usable after swimming', () => {
  const p=rig();
  for (const state of ['tread','swim','hop','climb','ladder','canoe','sit','lie']) {
    assert.equal(sample(p,state,3),true);
  }
  assert.equal(sample(p,'idle',0),false);
  const missing = { scene:new T.Group() };
  assert.equal(swimPose(missing,'swim',dt,4),false);
});
