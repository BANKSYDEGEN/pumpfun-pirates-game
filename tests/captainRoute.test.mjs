import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { captainRoute } from '../js/captainRoute.js';
import { lookoutRoute } from '../js/lookoutRoute.js';
import { deckSurfaces, mountDeckSurface } from '../js/dock/deckWalk.js';

// As in sailPlan.test.mjs, use the live tier tables without starting Three.
const src = readFileSync(new URL('../js/upgradeVisuals.js', import.meta.url), 'utf8');
const { hull, sails } = Function('return ({' + src.slice(src.indexOf('  hull: ['), src.indexOf('  cannons: [')) + '})')();
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-8, `${a} differs from ${b}`);
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// The ends keep their original length when the gun row stretches. The
// planks are straight between stations, including the bend in the sheer.
function profile({ len, beam, depth, poop }, stretch) {
  const aft = -len * (1 + 0.47 * (stretch - 1)) / 2;
  const zAt = t => aft + len * (t + (stretch - 1) * Math.max(0, Math.min(0.47, t - 0.25)));
  const tAt = z => z < zAt(0.25) ? (z - aft) / len : z < zAt(0.72)
    ? 0.25 + (z - zAt(0.25)) / (len * stretch) : 0.72 + (z - zAt(0.72)) / len;
  const sheer = t => depth * (0.5 + 2 * (Math.max(.37,t) - 0.47) ** 2) - 0.5;
  const n = 22 + Math.round(10 * (stretch - 1));
  const deckAt = t => {
    const a = Math.floor(t * n) / n, b = a + 1 / n;
    return sheer(a) + (sheer(b) - sheer(a)) * (zAt(t) - zAt(a)) / (zAt(b) - zAt(a));
  };
  return { beam, zAt, tAt, deckAt, sheer, roomTop: depth * (0.5 + 2 * .34 ** 2 + .42 * .35) + 1.5, upperRise: poop ? 1.3 * depth / 3.1 : 0 };
}

function checkStairs(f, radius, path, start) {
  assert.ok(Number.isInteger(f.count) && f.count > 0);
  assert.ok(f.riser > 0 && f.riser <= 0.235 && f.tread >= 0.205 - 1e-8);
  assert.ok(f.width / 2 - 0.097 >= radius, 'clear the stair stringers');
  near(f.y + f.count * f.riser, f.top);
  near(f.fromZ - f.count * f.tread, f.toZ);
  assert.deepEqual(path[start], { x: f.walkX??f.x, y: f.y, z: f.fromZ });
  assert.deepEqual(path[start + 1], { x: f.walkX??f.x, y: f.top, z: f.toZ });
}

function checkCaptain(p, boss) {
  const r = captainRoute({ ...p, boss });
  const { door, path, height, radius, lower, upper, helm, stand } = r;
  assert.ok(radius >= 0.4 && height >= 1.85);
  assert.ok(door.width > 2 * radius && door.height > height);
  assert.ok(door.y + door.height < p.roomTop - 0.15);
  assert.ok(door.closed);
  assert.ok(path[0].z > door.z+radius+.22 && path[0].z<door.z+1);
  near(path[0].y,p.deckAt(p.tAt(path[0].z)));
  const exit=0;
  const turn = path[exit], port = path[exit + 1];
  near(turn.x, door.x);
  near(port.x, lower.x);
  near(port.z, turn.z);
  near(port.y, turn.y);
  assert.ok(port.z - lower.fromZ > radius && lower.x > 0);
  const [left, right, back, front] = r.reserved;
  assert.ok(left <= -lower.x - radius && right >= lower.x + radius);
  assert.ok(back <= door.z && front >= port.z + radius, 'keep turn clear of crew and guns');
  near(lower.y, p.deckAt(p.tAt(lower.fromZ)));
  near(lower.top, p.roomTop);
  checkStairs(lower, radius, path, exit + 2);
  assert.equal(!!upper, p.upperRise > 0);
  if (upper) {
    checkStairs(upper, radius, path, exit + 4);
    near(upper.width,r.upperWidth);near(upper.x,0);
    assert.ok(lower.x > upper.x-upper.width/2+radius && lower.x < upper.x+upper.width/2-radius,'shared clear lower landing');
    near(upper.y, lower.top);
    assert.ok(lower.toZ - upper.fromZ > 2 * radius, 'level landing between flights');
    near(upper.x + upper.width / 2,r.upperWidth / 2);
  }

  const last = upper || lower, cross = path.at(-2), scale = boss ? 1.6 : 1.35;
  near(last.top, p.roomTop + p.upperRise);
  near(helm.y, last.top);
  assert.ok(helm.x < 0 && helm.z < last.toZ);
  assert.deepEqual(path.at(-1), stand);
  assert.deepEqual(cross, { x: last.walkX??last.x, y: helm.y, z: stand.z });
  assert.ok(stand.z - r.sternZ > radius + 0.07, 'clear stern rail posts');
  near(stand.x, helm.x);
  near(stand.y, helm.y);
  near(stand.z + 0.40 * scale, helm.z); // captainGeo hub relative to the feet
  assert.ok(helm.z - 0.05 * scale - cross.z > radius, 'hub clears shoulders');
  assert.ok(helm.z + (0.12 - 0.08) * scale - cross.z > radius, 'pass aft of pedestal');
}

function checkLookout(p, len, trim, tower, scope) {
  const t = trim.fourthMast ? 0.635 : 0.57, mast = p.zAt(t);
  const floor = p.sheer(p.tAt(mast - 1.02));
  const masthead = p.sheer(t) + len * 0.98 * (1 + (trim.top || 0));
  const top = masthead + (tower ? 2.575 : 0.7);
  const r = lookoutRoute({ mast, floor, top, tower, scope });
  const [base, high, exit, station] = r.path;
  near(r.mast, mast);
  near(r.floor, floor);
  near(r.top, top);
  assert.deepEqual(base, { x: 0, y: floor, z: mast - 1.02 });
  assert.deepEqual(high, { ...base, y: top });
  assert.ok(Number.isInteger(r.count) && r.count > 1);
  assert.ok(r.spacing > 0.058 && r.spacing <= 0.32);
  near(floor + r.spacing * r.count, top);
  assert.ok(base.z + 0.45 < r.rungZ && r.rungZ + 0.3 < mast, 'climb aft of mast');
  assert.ok(r.opening / 2 > 0.45 + 0.074, 'fit between the post caps');
  assert.ok(Math.abs(exit.x) + 0.45 < r.opening / 2 && exit.z > r.rungZ);
  near(exit.y, top);
  near(station.y, top);
  assert.deepEqual(station, r.station);
  assert.ok(station.x > 0 && station.z - 0.45 > r.rungZ);
  assert.ok(Math.hypot(station.x, station.z - mast) + 0.45 < r.radius);
  assert.ok(r.flag.x < 0 && r.flag.y > top + 2.1);
  const beacon = tower ? 0.38 : 0.11;
  assert.ok(distance(r.flag, exit) > 0.45 + beacon);
  assert.ok(Math.hypot(r.flag.x, r.flag.z - mast) + beacon < r.radius);
  // The lookout crew circles this starboard anchor at a radius of 0.29 m.
  const patrol = { x: -0.85, z: mast + 0.88 };
  assert.ok(distance(r.flag, patrol) > 0.29 + beacon + 0.12);
  assert.ok(distance(exit, patrol) > 0.45 + 0.29);
  assert.ok(distance(station, patrol) > 0.45 + 0.29);
  assert.equal(!!r.scope, scope);
  if (scope) {
    near(r.scope.x, station.x);
    assert.ok(r.scope.z > station.z + 0.45);
    assert.ok(r.scope.y > top + 1.2 && r.scope.y < top + 1.7);
    assert.ok(Math.hypot(r.scope.x, r.scope.z - mast) < r.radius);
  }
}

for (const ship of hull) {
  test(`${ship.name} keeps the closed cabin landing, stairs and wheel connected as the gun row grows`, () => {
    for (const stretch of [1, 1.06, 1.8, 3.2]) {
      for (const boss of [false, true]) checkCaptain(profile(ship, stretch), boss);
    }
  });
  test(`${ship.name} keeps the ladder and port exit clear at every sail tier`, () => {
    for (const stretch of [1, 1.06, 1.8, 3.2]) for (const trim of sails) {
      const p = profile(ship, stretch);
      for (const [tower, scope] of [[false, false], [false, true], [true, true]]) {
        checkLookout(p, ship.len, trim, tower, scope);
      }
    }
  });
}


test('the existing dock walker spawns in front of the door on every hull and cannot enter the display room', () => {
  for(const spec of hull)for(const stretch of [1,1.2,2.6]){
    const p=profile(spec,stretch), r=captainRoute(p), d=r.door;
    const meta={captainRoute:r,walkInfo:{half:z=>p.beam*.425,deckY:z=>p.deckAt(p.tAt(z)),z1:p.zAt(.87),base:[r.reserved]}};
    const surfaces=deckSurfaces(meta), start=surfaces.start;
    assert.equal(surfaces.at(0,start.z,start.y).stage,'cabin');
    assert.ok(!surfaces.at(0,d.z,start.y));
    assert.ok(!surfaces.at(0,d.z+.38,start.y));
    const w={x:0,z:0,y:0}, mounted=mountDeckSurface(meta,{x:9,y:1.33,z:-81,yaw:1.7,scale:1.2},()=>w);
    [w.x,w.y,w.z]=mounted.start;
    assert.equal(mounted.blocked(w.x,w.z),false);
    const [x,,z]=mounted.global(0,d.y,d.z);
    assert.equal(mounted.blocked(x,z),true);
    const cam={set(a,b,c){this.x=a;this.y=b;this.z=c;}};
    cam.set(...mounted.global(0,d.y+2,d.z-1.9));
    mounted.camClamp(cam,w.x,w.y+1.55,w.z);
    assert.ok(mounted.local(cam.x,cam.z)[1]>d.z+.20);
    let y=start.y;
    for(let i=1;i<r.path.length;i++){
      const a=r.path[i-1],b=r.path[i],n=Math.ceil(distance(a,b)/.1);
      for(let k=1;k<=n;k++){
        const f=k/n, pos=surfaces.at(a.x+(b.x-a.x)*f,a.z+(b.z-a.z)*f,y);
        assert.ok(pos&&Math.abs(pos.y-y)<.52,spec.name+' path segment '+i);
        y=pos.y;
      }
    }
    assert.ok(surfaces.helm(r.stand.x,y,r.stand.z));
  }
});
