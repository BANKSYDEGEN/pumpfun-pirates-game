// The mole lighthouse alone has a physical ladder and a layer-aware observation deck.
// Art and movement share the ladder dimensions, landings and opening.
export function lighthouseGallery(height = 20, yaw = 0) {
  const bodyR = 0.16 * height + 0.2;
  const lanternR = bodyR * 0.66 * 0.82;
  const railR = bodyR * 0.66 + 0.95;
  return { yaw, floor: height + 1.86, lanternR, railR, inner: lanternR + 0.27, outer: railR - 0.20,
    gap: 0.20, baseRail: bodyR + 1.69, topRail: railR + 0.25,
    baseLand: bodyR + 4.48, topLand: railR - 0.48 };
}

export function lighthouseWalk(tower) {
  if (!tower?.userData.gallery) return null;
  const d = tower.userData.gallery, m = tower.matrixWorld.elements;
  const x = m[12], z = m[14], baseY = m[13], topY = baseY + d.floor;
  const c = Math.cos(d.yaw), s = Math.sin(d.yaw), ox = m[0] * c + m[8] * -s, oz = m[2] * c + m[10] * -s;
  const at = (r, y) => ({ x: x + ox * r, y, z: z + oz * r });
  const base = at(d.baseLand, baseY), top = at(d.topLand, topY), face = Math.atan2(-ox, -oz);
  const baseRung = at(d.baseRail + 0.39, baseY + 0.04);
  const topRung = at(d.topRail + 0.39, topY + 0.28);
  const hatch = at(d.topLand, topY + 0.28);
  const inside = (px, pz, r) => (px - x) ** 2 + (pz - z) ** 2 <= r * r;
  const deck = (px, pz, y) => y != null && y >= topY - 0.60 && inside(px, pz, d.outer + 0.05);
  const blocked = (px, pz, fx, fz, y) => deck(fx, fz, y) ? !inside(px, pz, d.outer) || inside(px, pz, d.inner) : null;
  // Catch camera booms through the lantern cylinder; approaches from the water stay unchanged.
  function camera(out, hx, hy, hz) {
    if (hy < baseY + 0.5 || hy > topY + 4.2 || !inside(hx, hz, d.baseLand + 1.8)) return;
    const r = hy >= topY + 1.4 ? d.lanternR + 0.16
      : hy >= topY ? d.railR + 0.04
      : d.baseRail - 1.31 - 1.16 * ((hy - baseY) / d.floor);
    const ax = hx - x, az = hz - z, dx = out.x - hx, dz = out.z - hz;
    const A = dx * dx + dz * dz, B = ax * dx + az * dz, C = ax * ax + az * az - r * r;
    const discriminant = B * B - A * C;
    if (A <= 0.0001 || C < 0 || B >= 0 || discriminant <= 0) return;
    const t = (-B - Math.sqrt(discriminant)) / A;
    if (t < 1) {
      const k = Math.max(0, t - 0.09 / Math.sqrt(A));
      out.set(hx + dx * k, hy + (out.y - hy) * k, hz + dz * k);
    }
  }
  return { base, top, baseRung, topRung, hatch, face, deck, blocked, camera };
}

const smooth = t => t * t * (3 - 2 * t);
const blend = (a, b, t, out) => {
  out.x = a.x + (b.x - a.x) * t; out.y = a.y + (b.y - a.y) * t; out.z = a.z + (b.z - a.z) * t;
};

export function createLighthouseClimb({ world, walker, pirate, allowed = () => true }) {
  const L = world.lighthouse, w = walker.w;
  let running = null;
  function groundLanding() {
    const y = world.ground(L.base.x, L.base.z);
    const sea = world.water(L.base.x, L.base.z);
    return !Number.isFinite(y) || world.blocked(L.base.x, L.base.z) || (sea != null && sea > y + 0.25) ? null : { ...L.base, y };
  }
  function near() {
    if (!L || !allowed() || !w.active || w.ride || w.rest || w.body.air || w.body.swim) return null;
    if (L.deck(w.x, w.z, w.y) && Math.hypot(w.x - L.top.x, w.z - L.top.z) < 0.97) return 'down';
    if (Math.hypot(w.x - L.base.x, w.z - L.base.z) > 1.25) return null;
    const base = groundLanding();
    return base && Math.abs(w.y - base.y) < 0.8 ? 'up' : null;
  }
  function act(dir) {
    if (dir !== near() || !dir) return false;
    const base = groundLanding();
    if (!base) return false;
    const start = { x: w.x, y: w.y, z: w.z }, p = {};
    const up = dir === 'up', pts = up
      ? [start, { ...L.baseRung, y: base.y + 0.04 }, L.topRung, L.hatch, L.top]
      : [start, L.hatch, L.topRung, { ...L.baseRung, y: base.y + 0.04 }, base];
    const T = up ? [0.75, 7.0, 0.62, 0.20] : [0.45, 0.62, 7.0, 0.75];
    let elapsed = 0;
    w.jumpQ = false; w.speed = 0;
    running = w.ride = (dt) => {
      elapsed += Math.min(Math.max(dt, 0), 0.1);
      let t = elapsed, i = 0;
      while (i < T.length && t >= T[i]) { t -= T[i]; i++; }
      if (i === T.length) {
        const end = pts[i]; w.x = end.x; w.y = end.y; w.z = end.z; w.yaw = up ? L.face : L.face + Math.PI;
        clear(); return 'done';
      }
      const k = t / T[i];
      blend(pts[i], pts[i + 1], smooth(k), p); w.x = p.x; w.y = p.y; w.z = p.z; w.yaw = L.face;
      const phase = up
        ? (i === 0 ? 0 : i === 1 ? 0.72 * ((k * 4) % 1) : 0.72 + 0.28 * (i === 2 ? k : 1))
        : (i === 0 ? 1 : i === 1 ? 1 - 0.28 * k : i === 2 ? 0.72 * ((1 - k) * 4 % 1) : 0);
      w.ridePose = 'ladder'; pirate.object.userData.swimK = phase;
      if (!w.drags?.size && performance.now() - (w.look || 0) > 500) {
        const delta = L.face - w.camYaw;
        w.camYaw += Math.atan2(Math.sin(delta), Math.cos(delta)) * Math.min(1, dt * 2.5);
      }
      return 'active';
    };
    return true;
  }
  function clear() {
    if (running && w.ride === running) { w.ride = null; w.ridePose = null; w.jumpQ = false; pirate.object.userData.swimK = 0; }
    running = null;
  }
  return { near, act, clear, get climbing() { return !!running && w.ride === running; } };
}
