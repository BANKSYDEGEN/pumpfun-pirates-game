// Reach the fishing counter and cast point using the same decks, body and
// obstacle grid as a pirate in the world. No rendered meshes are required.
import test from 'node:test';
import assert from 'node:assert/strict';
import './helpers/threeRegister.mjs';

globalThis.location = new URL('http://localhost/?coast=1');
const F = await import('../js/island/foot.js');
const { LAGOON_LADDER, lagoonDockY } = await import('../js/island/areas/lagoon.js');
const { ladderCatalog, mapLadders } = await import('../js/dock/ladders.js');
const { newBody, placeBody, stepBody } = await import('../js/onfoot/physics.js');
F.buildInland(new Proxy({}, {get: () => [0, 0, 1, 1]}), true, []);

const level = 22.72, radius = .45;
const world = {
  ground: (x,z) => F.areaDeckAt(x,z) ?? F.H(x,z),
  water: F.waterAt,
  layer: F.setLayer
};
const close = (a,b) => Number.isFinite(a) && Math.abs(a-b) < .005;
const trail = [-205,-50.96], apron = [-205,-59.97], journal = [-199.5,-60.1];
const door = [-195.6,-60], aisle = [-196,-64.8], cast = [-205,-95.8];

function sample(points) {
  const path = [points[0]];
  for (let i = 1; i < points.length; i++) {
    const [x,z] = points[i-1], dx = points[i][0]-x, dz = points[i][1]-z;
    const n = Math.ceil(Math.hypot(dx,dz)/.08);
    for (let j = 1; j <= n; j++) path.push([x+dx*j/n,z+dz*j/n]);
  }
  return path;
}

function walkBoth(points) {
  const path = sample(points);
  for (const route of [path,[...path].reverse()]) {
    const body = newBody();
    placeBody(body,world,...route[0]);
    let previous;
    try {
      for (const [x,z] of route) {
        const where = '('+x.toFixed(2)+', '+z.toFixed(2)+')';
        const y = world.ground(x,z), deck = F.areaDeckAt(x,z), water = F.waterAt(x,z);
        F.setLayer(y);
        assert.ok(Number.isFinite(y),'missing floor at '+where);
        assert.equal(F.hitCollider(x,z,radius),false,'impassable at '+where);
        assert.ok(water===null || (deck!==null && deck>water),'unsupported wet crossing at '+where);
        if (previous) {
          const run = Math.hypot(x-previous.x,z-previous.z);
          const rise = Math.abs(y-previous.y);
          if ((deck===null)!==(previous.deck===null)) {
            // The join can include a shallow timber sill.
            assert.ok(rise<=.16,'high sill at '+where+' ('+rise+' m)');
          } else {
            assert.ok(rise<=.32*run+1e-5,'steep grade at '+where+' ('+(rise/run)+')');
          }
        }
        stepBody(body,world,x,z,1/60,4.8);
        assert.ok(!body.air && !body.swim,'lost footing at '+where);
        previous = {x,z,y,deck};
      }
    } finally {
      F.setLayer(null);
    }
  }
}

test('Crimson Trail has a continuous, dry route to the casting position and back', () => {
  assert.ok(F.MAP_PATHS().A.some(([x,z])=>Math.hypot(x-trail[0],z-trail[1])<2));
  walkBoth([trail,apron,cast]);
  assert.ok(close(lagoonDockY(),level));
  assert.ok(close(F.areaDeckAt(...cast),level));
  assert.notEqual(F.waterAt(...cast),null);
});

test('western approach, Gill journal and shop aisle connect in both directions', () => {
  walkBoth([[-260,-58.6],[-245,-59.5],[-230,-60.8],[-216,-61],[-205,-61],apron,journal,door,aisle]);
  assert.ok(close(F.areaDeckAt(...aisle),level));
});

test('eastern trail reaches the store without crossing a wall or ledge', () => {
  walkBoth([[-187,-48.6],[-190,-53],[-195.6,-57],door,aisle]);
});

test('the pier head supports both wings and the actual swim ladder lands on a clear deck', () => {
  const [ladder] = mapLadders(ladderCatalog({lagoon:LAGOON_LADDER}),{foot:(x,z)=>[x,z]});
  assert.ok(ladder && close(ladder.x,-199.465) && close(ladder.z,-93.5));
  assert.ok(close(ladder.landX,-200.28) && close(ladder.landZ,-93.5));
  assert.equal(F.areaDeckAt(ladder.grabX,ladder.grabZ),null);
  assert.notEqual(F.waterAt(ladder.grabX,ladder.grabZ),null);
  for (const z of [-91.1,-93.5,-97.4]) {
    for (const x of [-210.25,-205,-199.75]) {
      assert.ok(close(F.areaDeckAt(x,z),level),'missing pier surface at '+x+', '+z);
    }
  }
  walkBoth([[ladder.landX,ladder.landZ],[-205,ladder.landZ],cast]);
});
