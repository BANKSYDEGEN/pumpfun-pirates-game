import test from 'node:test';
import assert from 'node:assert/strict';
import './helpers/threeRegister.mjs';

globalThis.location = {search: '?coast=1', href: 'http://localhost/?coast=1'};
const F = await import('../js/island/foot.js');
const { coastLayout } = await import('../js/dock/layout.js');
const { CO, PV } = F;
const atlas = new Proxy({}, {get: () => [0, 0, 1, 1]});
F.buildInland(atlas, true, []);
F.buildCoast(atlas, true, [], false);
F.setLayer(PV.STREET_Y);

// Inventory shops register in foot space. The clothes and ship vendors are
// registered by the dock layout in harbor space. Compare both on one floor.
const layout = await coastLayout();
const slab = layout.decks.find(d => d.id === 'plaza_slab');
const c = Math.cos(slab.yaw), s = Math.sin(slab.yaw);
const prompts = [...F.INTERACT, ...layout.interact.map(q => {
  const [x, z] = layout.harborToFoot(q.x, q.z);
  return {...q, x, z};
})].filter(q => q.kind === 'shop');
function activeAt(lx, lz) {
  const [x, z] = CO.t2w(lx, lz);
  return prompts.filter(q => Math.hypot(x - q.x, z - q.z) < q.r);
}

// Exercise the actual coast colliders at full player radius, including the
// display furniture, rather than rebuilding simplified walls for the test.
function walk(...path) {
  for (let i = 1; i < path.length; i++) {
    const [ax, az] = path[i - 1], [bx, bz] = path[i];
    const steps = Math.ceil(Math.hypot(bx - ax, bz - az) / .1);
    if (!steps) continue;
    for (let j = 0; j <= steps; j++) {
      const lx = ax + (bx - ax) * j / steps, lz = az + (bz - az) * j / steps;
      const p = CO.t2w(lx, lz), where = 'town ' + lx.toFixed(2) + ', ' + lz.toFixed(2);
      assert.equal(F.hitCollider(...p), false, 'obstruction at ' + where);
      assert.equal(F.waterAt(...p), null, 'wet floor at ' + where);
      // world.js walks on the higher of the rectangular plaza slab and ground.
      const [x, z] = layout.footToHarbor(...p), dx = x - slab.x, dz = z - slab.z;
      assert.ok(Math.abs(dx*c - dz*s) <= slab.hw && Math.abs(dx*s + dz*c) <= slab.hl,
        'missing plaza floor at ' + where);
      const y = Math.max(slab.y, F.areaDeckAt(...p) ?? F.H(...p));
      assert.ok(Math.abs(y - PV.STREET_Y) < .02, 'floor height ' + y + ' at ' + where);
    }
  }
}

const stops = [
  // Take the inside aisle past the pair of clothed forms.
  {id:'shop_clothes', vendor:'clothes', desk:-45.2,
    path:[[-49,-27], [-49,-33.6], [-47,-33.6], [-47,-42], [-49,-43.4]]},
  {id:'shop_crew', vendor:'accessories', desk:-45.2,
    path:[[-39,-27], [-39,-32], [-38.5,-43.4]]},
  {id:'shop_upgrades', vendor:'shipwright', room:'ship_store', desk:-39.49,
    path:[[26,-27], [26,-32], [26,-38.06]]},
  {id:'invshop_market', room:'marketplace', desk:-39.55, path:[[47,-27], [47,-35.5]]},
  {id:'invshop_fish', room:'fishmarket', desk:-38.35, path:[[73.2,-27], [73.2,-35.5]]},
];
for (const {id, vendor, desk, path} of stops) {
  test(id + ' has a dry round trip and one reachable prompt at a solid counter', () => {
    walk(...path, ...path.slice(0, -1).reverse());
    const [lx, lz] = path.at(-1);
    assert.deepEqual(activeAt(path[0][0], PV.FACADE_LZ), [], 'no shopping through the entrance');
    const active = activeAt(lx, lz);
    assert.deepEqual(active.map(q => q.id), [id]);
    const [q] = active;
    assert.equal(q.vendor, vendor);
    assert.equal(q.open, undefined);
    if (id === 'invshop_market') assert.match(q.label, /TRADE/);
    if (id === 'invshop_fish') assert.match(q.label, /SELL FISH/);
    const [x, z] = CO.t2w(lx, lz);
    assert.ok(Math.hypot(q.x - x, q.z - z) < .01, 'prompt centered on the aisle');
    assert.ok(F.hitCollider(...CO.t2w(lx, desk)), 'counter is solid');
  });
}

test('a continuous street route links all seven thresholds past the outdoor stands', () => {
  const doors = [...stops.map(({path}) => path[0][0]), 19.5, 32.5].sort((a, b) => a - b);
  walk(...doors.flatMap(x => [[x,-26], [x,-27], [x,-26]]));
});

test('the shared fitting rooms connect only through the divider arch', () => {
  walk([-49,-43.4], [-47,-42], [-47,-38.7], [-38.5,-38.7], [-38.5,-43.4]);
  for (const z of [-34, -43]) assert.ok(F.hitCollider(...CO.t2w(-44, z)));
  assert.ok(F.hitCollider(...CO.t2w(-49, -37)), 'display plinth is solid');
});

test('all three shipyard arches reach Otto without a second interaction', () => {
  for(const x of [19.5,26,32.5])walk([x,-27],[x,-35.2],[26,-35.2],[26,-38.06],[26,-35.2],[x,-35.2],[x,-27]);
  assert.equal(prompts.filter(p=>p.id==='shop_upgrades').length,1);
  assert.equal(prompts.filter(p=>p.id==='shop_ships').length,0);
  assert.deepEqual(activeAt(20.5,-38),[]);
  assert.deepEqual(activeAt(32,-38),[]);
});
test('both market cross aisles stay open', () => {
  walk([41.5,-35.5], [52.5,-35.5]);
  walk([61.2,-35.5], [85.2,-35.5]);
});

test('each counter is inside its own camera volume with standing headroom', () => {
  for (const {id, room = id, path} of stops) {
    const [x, z] = CO.t2w(...path.at(-1));
    const inside = PV.CAM_ROOMS.filter(r => {
      const dx = x - r.x, dz = z - r.z;
      return Math.abs(dx*r.ux + dz*r.uz) < r.hw && Math.abs(dx*r.vx + dz*r.vz) < r.hd;
    });
    assert.deepEqual(inside.map(r => r.id), [room], id);
    assert.equal(inside[0].y0, slab.y);
    assert.ok(inside[0].ceil - slab.y > 4, id + ' has standing clearance');
  }
});
