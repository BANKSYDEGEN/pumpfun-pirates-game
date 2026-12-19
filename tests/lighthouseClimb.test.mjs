import test from 'node:test';
import assert from 'node:assert/strict';
import { lighthouseGallery, lighthouseWalk, createLighthouseClimb } from '../js/dock/lighthouseClimb.js';

const gallery = lighthouseGallery(20, Math.PI / 2);
const mock = () => {
  const L = lighthouseWalk({ userData: { gallery }, matrixWorld: { elements: [0,0,-1,0,0,1,0,0,1,0,0,0,108,2.4,118,1] } });
  const world = { lighthouse: L, ground: () => 2.4, water: () => null, blocked: () => false };
  const walker = { w: { ...L.base, active: true, body: {}, camYaw: 0, drags: new Map() } };
  const pirate = { object: { userData: {} } };
  const climb = createLighthouseClimb({ world, walker, pirate });
  return { L, world, w: walker.w, climb };
};

test('only the mole tower gets the gallery, with a safe annulus and ground beneath', () => {
  assert.equal(lighthouseWalk(null), null);
  assert.equal(lighthouseWalk({ userData: {} }), null);
  const { L } = mock();
  assert.ok(Math.abs(L.base.z - 118) < 1e-6);
  assert.equal(L.base.x, 108 - gallery.baseLand);
  assert.ok(Math.abs(L.top.y - 24.26) < 1e-6);
  assert.ok(L.deck(L.top.x, L.top.z, L.top.y));
  assert.ok(!L.deck(L.top.x, L.top.z, L.base.y));
  assert.ok(!L.deck(L.top.x, L.top.z, null));
  assert.equal(L.blocked(L.topRung.x, L.topRung.z, L.top.x, L.top.z, L.top.y), true);
  assert.equal(L.blocked(108, 118, L.top.x, L.top.z, L.top.y), true);
  assert.equal(L.blocked(L.top.x, L.top.z + 0.3, L.top.x, L.top.z, L.top.y), false);
  assert.equal(L.blocked(108, 118, L.base.x, L.base.z, L.base.y), null);
});

test('holds against repeated inputs, climbs and descends at bounded speed, lands on exact floors', () => {
  const { climb, w, L } = mock();
  for (const [dir, end] of [['up', L.top], ['down', L.base]]) {
    assert.equal(climb.near(), dir);
    assert.equal(climb.act(dir), true);
    assert.equal(climb.near(), null);
    assert.equal(climb.act(dir), false);
    let elapsed = 0, maxDY = 0, y = w.y;
    while (climb.climbing && elapsed < 10) {
      const step = w.ride(1/30);
      maxDY = Math.max(maxDY, Math.abs(w.y-y)); y = w.y;
      assert.equal(step, climb.climbing ? 'active' : 'done');
      elapsed += 1/30;
    }
    assert.ok(elapsed > 8 && elapsed < 9);
    assert.ok(maxDY > 0 && maxDY < 0.17);
    assert.equal(w.x, end.x); assert.equal(w.y, end.y); assert.equal(w.z, end.z);
    assert.equal(w.ridePose, null); assert.equal(w.ride, null);
  }
});

test('never starts from swimming, midair, a blocked or flooded landing, or another ride', () => {
  const { climb, w, world } = mock();
  w.body.air = true; assert.equal(climb.near(), null); w.body.air = false;
  w.body.swim = true; assert.equal(climb.near(), null); w.body.swim = false;
  w.ride = () => 'active'; assert.equal(climb.near(), null); w.ride = null;
  world.water = () => 3; assert.equal(climb.near(), null); world.water = () => null;
  world.blocked = () => true; assert.equal(climb.near(), null); world.blocked = () => false;
  assert.ok(climb.act('up')); climb.clear(); assert.equal(w.ride, null); assert.equal(w.ridePose, null);
});

test('camera looking inward pulls outside the lantern room, while outward look remains free', () => {
  const { L } = mock();
  const make = (x,y,z) => ({ x,y,z,set(x,y,z){Object.assign(this,{x,y,z});} });
  const {x,y,z}=L.top;
  const a=make(115,y+2.0,z); L.camera(a,x,y+1.5,z);
  assert.ok(a.x < 108 - gallery.lanternR && a.x >= x);
  const b=make(x-8,y+5,z); L.camera(b,x,y+1.5,z); assert.equal(b.x,x-8);
});
