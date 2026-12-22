import test from 'node:test';
import assert from 'node:assert/strict';

// Default production coast and plaza, with an offline synthetic terrain overlay below.
globalThis.location = { search: '', href: 'http://127.0.0.1/' };
const F = await import('../js/island/foot.js');
const CO = F.CO, P = await import('../js/island/plazaTown.js');
const { coastLayout } = await import('../js/dock/layout.js');
const { FOOT, RAMP } = await import('../js/island/battery.js');
const atlas = new Proxy({}, { get: () => [0, 0, 1, 1] });
for (const fn of ['buildStreet', 'buildInland', 'buildCoast']) F[fn](atlas, true, []);
const H = (a, b) => F.H(...CO.t2w(a, b));
const deck = (a, b) => F.mainMoleDeckAt(...CO.t2w(a, b));
const walk = (a, b) => {
  const pos = CO.t2w(a, b);
  if (a > 91 && a < P.BOARDWALK.lx1 && b > 0 && b < P.BOARDWALK.lz1)
    return Math.max(P.bwY(a), H(a, b));
  return F.areaDeckAt(...pos) ?? deck(a, b) ?? H(a, b);
};
const at = (x, z) => `(${x.toFixed(2)}, ${z.toFixed(2)})`;
function route(points) {
  let last, max = 0;
  for (let j = 1; j < points.length; j++) {
    const [x0,z0] = points[j-1], [x1,z1] = points[j];
    const steps = Math.ceil(Math.hypot(x1-x0,z1-z0)/0.10);
    for (let i=0; i<=steps; i++) {
      const [x,z] = [x0+(x1-x0)*i/steps, z0+(z1-z0)*i/steps];
      const pos = CO.t2w(x,z), h = walk(x,z), sea = F.waterAt(...pos);
      assert.ok(h > 2.3 && (sea === null || h > sea), 'wet or missing floor ' + at(x,z));
      assert.equal(F.hitCollider(...pos), false, 'blocked ' + at(x,z));
      if (last !== undefined) max = Math.max(max, Math.abs(h-last));
      last = h;
    }
  }
  assert.ok(max < 0.06, 'unexpected lip, metres: ' + max);
}

test('Plaza connects to the main tower landing in both directions, with a wide unobstructed causeway', () => {
  for (const lx of [106, 108, 109.5]) {
    // The climb/mission landing is just outside the existing tower collider.
    const pts = [[94,2],[lx,2],[lx,102],[108,109.9]];
    route(pts);
    route(pts.slice().reverse());
  }
  assert.equal(deck(CO.MOLE.lx, CO.MOLE.lz1), CO.MOLE_CAP_Y);
  const L = F.LIGHTHOUSES.find(l => l.id === 'lighthouse');
  assert.deepEqual([L.x,L.z], CO.t2w(CO.MOLE.lx, CO.MOLE.lz1));
  assert.ok(Math.abs(L.y-CO.MOLE_CAP_Y) < 1e-6);
  assert.equal(F.hitCollider(L.x,L.z), true, 'tower body remains solid');
});

test('the only fixed world spectate scope is at the castle', async () => {
  const l=await coastLayout();
  assert.equal(l.interact.some(q=>q.id==='spyglass'||q.kind==='spyglass'),false);
  assert.equal(CO.PLAZA_POIS.some(p=>p.id==='spectate'),false);
  const { AREA_LOG } = await import('../js/island/areas/index.js');
  const view=AREA_LOG.hilltop_fort?.interact?.find(q=>q.id==='fort_spyglass');
  assert.ok(view && view.r===2.6);
});

test('Cannon Hill joins the same Plaza junction by the existing ramp and can walk back to the lighthouse', () => {
  const ramp = [[94,2],[112,2],[114,0],[RAMP.lx1,0],[180,8],[176,22]];
  route(ramp);
  const tower = [...ramp.slice(2).reverse(), [112,2],[108,2],[108,109.9]];
  route(tower);
  assert.ok(Math.abs(walk(FOOT.lx1,0)-RAMP.y0) < 0.005);
});

test('main lighthouse foundation tapers underwater instead of leaving sand islands around the stone tip', () => {
  for (let i=0; i<72; i++) {
    const a = i/72*2*Math.PI, x = Math.sin(a), z = Math.cos(a);
    if (z < 0 && Math.abs(x * 12) <= CO.MOLE_RUN.hw) continue; // don't sample the approaching mole
    for (let r=9.4; r<=21; r+=0.45) {
      const p = CO.t2w(CO.MOLE.lx+x*r, CO.MOLE.lz1+z*r);
      assert.ok(F.H(...p) < 0, 'protruding sand at ' + at(...p));
      assert.ok(F.Htri(...p) < 0, 'rendered terrain pokes up at ' + at(...p));
    }
  }
});

test('the junction boat obstacles stay beside the quay, clear of all ten moored hulls', async () => {
  const l = await coastLayout(), J = CO.MOLE_JOIN;
  const junction = l.shipCircles.filter(c => c.pier && c.r === 2.25 &&
    Math.abs(CO.w2t(...l.harborToFoot(c.x,c.z))[1] - (J.lz1-2.25)) < 1e-6);
  assert.equal(junction.length, 6);
  for (const c of junction) {
    const [x,z] = CO.w2t(...l.harborToFoot(c.x,c.z));
    assert.ok(x-c.r >= J.lx0-0.25 && z+c.r <= J.lz1+1e-6);
    for (const b of l.berths) {
      // Conservatively enclose even a turned largest parked hull in a circle.
      assert.ok(Math.hypot(c.x-b.x,c.z-b.z) > b.len/2+b.beam/2+c.r+10, 'junction intrudes into ' + b.id);
    }
  }
});

test('saved terrain and paint remain additive and round-trip unchanged in the affected cells', () => {
  const { TERRAIN: T } = F;
  const [i,j] = T.cell(...CO.t2w(CO.MOLE.lx+8,CO.MOLE.lz1+8));
  const q = T.IDX(i,j), world=[T.X0+i*T.G,T.Z0+j*T.G], base = F.H(...world);
  const saved={ [q]: 72 }, painted={ [q]: 3075 };
  T.replace(saved);
  T.replacePaint(painted);
  assert.deepEqual(T.dump(), saved);
  assert.deepEqual(T.dumpPaint(), painted);
  assert.ok(Math.abs(F.H(...world) - base - 0.72) < 1e-6);
  T.replace({});
  T.replacePaint({});
  assert.ok(Math.abs(F.H(...world)-base) < 1e-6);
});

test('the open lighthouse forecourt remains dry and walkable, without the former house collider', () => {
  const K=CO.MOLE_KEEPER;
  const tower=F.LIGHTHOUSES.find(l=>l.id==='lighthouse');
  const formerHouse=[tower.x+11,tower.z+6];
  assert.equal(F.hitCollider(...formerHouse),false,'no invisible keeper house wall');
  const [houseX,houseZ]=CO.w2t(...formerHouse);
  route([[houseX,houseZ-1.1],[houseX,houseZ],[houseX,houseZ+1.1]]);
  const pts=[[108,101],[109,111.75],[113.3,111.75],[116.65,110.2]];
  route(pts);
  route(pts.slice().reverse());
  for(const lx of [110,112,114,116,118]) for(const lz of [102.4,105,108,110.5]) {
    const y=deck(lx,lz);
    assert.ok(Math.abs(y-K.y)<=.018,'flat, dry keeper apron');
  }
  for(const [lx,lz] of [[K.lx+K.hw+1,K.lz-K.hl-1],[K.lx+K.hw+1,K.lz],[K.lx+K.hw+1,K.lz+K.hl+1]]) {
    const pos=CO.t2w(lx,lz);
    assert.equal(deck(lx,lz),null,'outside side remains open water');
    assert.ok(F.waterAt(...pos)!=null && F.H(...pos)<0);
    assert.equal(F.hitCollider(...pos),false);
  }
});
