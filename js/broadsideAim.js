// Live player guns use broadsideShot below. AI and escorts use origVolley.
// Earlier aim models are retained for the historical comparison harness.

export const AIM = Object.freeze({
  // Player heat-seek (pre-v347 lock width restored; launch soft; in-flight curve)
  cone: 0.75,       // ~43° lock window (was 0.30 / ~17° at v567)
  lead: 1.0,        // full target-velocity lead (was 0.34)
  maxDev: 0.40,     // launch steer budget ~23° off the gunports (leave roughly abeam; was 0.12)
  homeRate: 1.15,   // rad/s max horizontal redirect while homing (~66°/s — gradual, not a snap)
  homeT: 1.35,      // seconds of in-flight guidance after launch
  minAlong: 0.55,   // reject aim more than ~acos(0.55)≈57° off broadside (pre-v347 used 0.4≈66°)
  // AI unchanged since v347 / v567
  aiLead: 1,
  aiMaxDev: 0.23,
  H: 42,
  G: 20,
});

export function inCone(dir, dx, dz, cone = AIM.cone) {
  const d = Math.hypot(dx, dz);
  return d > 1e-6 && (dx * dir.x + dz * dir.z) / d > Math.cos(cone);
}

export function leadPoint(sx, sz, T, lead, H = AIM.H) {
  const d = Math.hypot(T.x - sx, T.z - sz), t = d / H, sp = (T.speed || 0) * lead;
  return { x: T.x + Math.sin(T.yaw || 0) * sp * t, z: T.z + Math.cos(T.yaw || 0) * sp * t };
}

// unit horizontal firing line: broadside normal turned toward aim by at most maxDev.
export function fireLine(dir, sx, sz, ax, az, maxDev) {
  const dx = ax - sx, dz = az - sz;
  const want = Math.atan2(dir.x * dz - dir.z * dx, dir.x * dx + dir.z * dz);
  const dev = Math.max(-maxDev, Math.min(maxDev, want)), c = Math.cos(dev), s = Math.sin(dev);
  const x = dir.x * c - dir.z * s, z = dir.x * s + dir.z * c;
  return { x, z, d: Math.max(0, dx * x + dz * z), dev };
}

export function gunVelocity(p, sx, sz, L, ty = 2, H = AIM.H, G = AIM.G) {
  const d = Math.max(4, L.d - ((p.x - sx) * L.x + (p.z - sz) * L.z)), t = Math.max(0.3, d / H);
  return { x: L.x * d / t, y: (ty - p.y) / t + 0.5 * G * t, z: L.z * d / t, t };
}

// Forward-only ship way (NO yaw-rate / tangential sideways). Used so snaking doesn't spray balls aft.
export function forwardVel(yaw, speed) {
  const sp = speed || 0;
  return { x: Math.sin(yaw || 0) * sp, z: Math.cos(yaw || 0) * sp };
}

// Aim HEIGHT for player heat-seek: hull side OR deck (arc-and-drop onto deck is fine).
// Never masts / sails / spyglass. Prefer hullY; shore footY+0.6; else waterline + deck/depth band.
export function hullAimY(T) {
  if (!T) return 1.6;
  if (Number.isFinite(T.hullY)) return T.hullY;
  if (Number.isFinite(T.footY)) return T.footY + 0.6;
  const y0 = Number.isFinite(T.y) ? T.y : 0;
  const ud = T.mesh?.userData || {};
  const deck = Number.isFinite(T.deckY) ? T.deckY : ud.deckY;
  const depth = Number.isFinite(T.depth) ? T.depth : (ud.depth || 3);
  // Prefer near-deck so arcing shots can land on the planks; still well below sail/spyglass height.
  if (Number.isFinite(deck)) return y0 + Math.max(1.0, Math.min(deck * 0.85, depth * 0.7 + 0.4));
  return y0 + Math.max(1.0, depth * 0.45);
}

// Cannonball hit band on a ship: waterline/keel up through the deck + short bulwark.
// Caps BELOW sail / mast / crow's-nest / spyglass so balls pass through rigging and detonate on hull or deck.
export function hullHitY0(s) {
  return (Number.isFinite(s?.y) ? s.y : 0) - 1.5;
}
export function hullHitY1(s) {
  const y0 = Number.isFinite(s?.y) ? s.y : 0;
  const ud = s?.mesh?.userData || {};
  const deck = Number.isFinite(s?.deckY) ? s.deckY : ud.deckY;
  const depth = Number.isFinite(s?.depth) ? s.depth : (ud.depth || 3);
  // deck + ~1.2 m bulwark / rail; never use hitLen/len (that reached into the sails)
  const top = Number.isFinite(deck) ? deck + 1.2 : depth * 0.75 + 1.4;
  return y0 + Math.max(2.2, Math.min(top, 6.5));
}
export function inHullBand(s, py) {
  return py > hullHitY0(s) && py < hullHitY1(s);
}

// Player heat-seek launch: desired velocity toward (ax,az,ty) from gun p, clamped so the
// horizontal leave-angle stays within maxDev of the broadside normal. Returns null if the
// unconstrained aim is too far off the beam (minAlong). vel0 (forward-only) is added after.
export function playerAimVelocity(p, dir, ax, az, ty = 2, maxDev = AIM.maxDev, minAlong = AIM.minAlong, H = AIM.H, G = AIM.G) {
  const tx = ax - p.x, tz = az - p.z;
  const d = Math.hypot(tx, tz);
  if (d < 1e-3) return null;
  const t = Math.max(0.3, d / H);
  let hx = tx / d, hz = tz / d;
  const along = hx * dir.x + hz * dir.z;
  if (along < minAlong) return null;
  // clamp leave direction to ±maxDev of broadside
  const want = Math.atan2(dir.x * hz - dir.z * hx, dir.x * hx + dir.z * hz);
  const dev = Math.max(-maxDev, Math.min(maxDev, want));
  const c = Math.cos(dev), s = Math.sin(dev);
  hx = dir.x * c - dir.z * s;
  hz = dir.x * s + dir.z * c;
  const range = Math.max(4, d);
  return {
    x: hx * range / t,
    y: (ty - p.y) / t + 0.5 * G * t,
    z: hz * range / t,
    t,
    ax, az, ty,
    launchDev: dev,
  };
}

// [ship-fixes t2746u] BANKSY 10:12 AM "the aim assist won't hit a ship", 10:14 AM "forget the aim for the hull of always gonna miss".
// Why it missed: playerAimVelocity aimed the gun at the lead point and THEN the ship's own forward way (vel0) was added to the ball,
// so every ball landed vel0 × flight-time ahead of where it was aimed (16.7 m/s at the 20 kn starter: ~20 m at 55 m range), the lead
// time ignored that drift and the ripple delay, and the launch clamp could not swing far enough aft to make up for it at speed.
// The fix is an exact intercept: the ball flies at the muzzle speed H (+ your ship's way) and meets the target's CENTRE MASS where
// the target will be, solved from both velocities. Natural gravity arc; the clamp is on the WORLD path the ball actually takes (what
// you see). BANKSY 10:50 AM "keep the homing": the v568 in-air homing (t2434u heat-seek) stays, now aimed at the solved meeting point.
// maxDev: how far off the gunports the ball's WORLD path may leave (0.75 ≈ 43°, the same as the lock cone, so a locked ship can be hit;
// the old 0.40 launch budget + homing curve reached about as far, but bent the ball in the air).
export const ASSIST = Object.freeze({ maxDev: 0.75, fanFrac: 0.3, aimBelowTop: 0.9, aimMin: 1.0 });

// Centre-mass aim height: deck height (the middle of the whole-ship hit volume), kept inside the hull/deck hit band.
export function centerMassY(T) {
  if (!T) return 1.6;
  if (Number.isFinite(T.footY)) return T.footY + 0.6; // shore targets: chest height
  const y0 = Number.isFinite(T.y) ? T.y : 0, ud = T.mesh?.userData || {};
  const deck = Number.isFinite(T.deckY) ? T.deckY : ud.deckY, depth = Number.isFinite(T.depth) ? T.depth : (ud.depth || 3);
  const top = hullHitY1(T), want = y0 + (Number.isFinite(deck) ? deck : depth * 0.6);
  return Math.max(y0 + ASSIST.aimMin, Math.min(want, top - ASSIST.aimBelowTop));
}

// Smallest t > 0 with |D + w·t| = H·t (D: target − gun, w: target velocity − your ship's way). null if none.
export function interceptTime(Dx, Dz, wx, wz, H = AIM.H) {
  const a = wx * wx + wz * wz - H * H, b = 2 * (Dx * wx + Dz * wz), c = Dx * Dx + Dz * Dz;
  if (c < 1e-9) return 0;
  if (Math.abs(a) < 1e-9) { const t = -c / b; return t > 0 ? t : null; }
  const disc = b * b - 4 * a * c; if (disc < 0) return null;
  const r = Math.sqrt(disc), t1 = (-b - r) / (2 * a), t2 = (-b + r) / (2 * a);
  const ts = [t1, t2].filter(t => t > 1e-6); return ts.length ? Math.min(...ts) : null;
}

// Player broadside, one gun: WORLD velocity of the ball (your ship's way included) that meets the target's centre mass.
// p: muzzle {x,y,z}; dir: broadside normal; T: {x,z,yaw,speed,...}; vel0: your forward way {x,z}; delay: ripple seconds before launch;
// fan: metres along the TARGET's keel (spreads the volley over its length, never off its ends).
export function playerIntercept(p, dir, T, vel0, { delay = 0, fan = 0, aimY = centerMassY(T), maxDev = ASSIST.maxDev, minAlong = AIM.minAlong, H = AIM.H, G = AIM.G } = {}) {
  const ty = T.yaw || 0, ts = T.speed || 0, vtx = Math.sin(ty) * ts, vtz = Math.cos(ty) * ts;
  const len = T.len || T.mesh?.userData?.hitLen || T.mesh?.userData?.len || 16, f = Math.max(-ASSIST.fanFrac * len, Math.min(ASSIST.fanFrac * len, fan));
  const gx = p.x + (vel0?.x || 0) * delay, gz = p.z + (vel0?.z || 0) * delay; // where the gun is when the ball leaves
  const cx = T.x + vtx * delay + Math.sin(ty) * f, cz = T.z + vtz * delay + Math.cos(ty) * f; // the aim spot then
  const Dx = cx - gx, Dz = cz - gz;
  let t = interceptTime(Dx, Dz, vtx - (vel0?.x || 0), vtz - (vel0?.z || 0), H);
  if (t == null) return null;
  t = Math.max(0.3, t);
  let wx = Dx / t + vtx, wz = Dz / t + vtz; // world horizontal velocity: straight from the gun to the meeting point
  const wl = Math.hypot(wx, wz); if (wl < 1e-6) return null;
  const hx = wx / wl, hz = wz / wl;
  if (hx * dir.x + hz * dir.z < minAlong) return null; // too far off the beam: no assist (the plain broadside fires)
  const want = Math.atan2(dir.x * hz - dir.z * hx, dir.x * hx + dir.z * hz), dev = Math.max(-maxDev, Math.min(maxDev, want));
  if (dev !== want) { const c = Math.cos(dev), s = Math.sin(dev); wx = (dir.x * c - dir.z * s) * wl; wz = (dir.x * s + dir.z * c) * wl; }
  // mx/mz: the TRUE meeting point (target centre mass at impact). An unclamped ball already flies straight at it, so the in-air homing
  // (AIM.homeRate for AIM.homeT, steering onto mx/mz) is a no-op for it; only a clamped (wide) ball or a muzzle that moved/turned during
  // the ripple delay curves in. Homing onto mx/mz never fights the intercept.
  return { x: wx, y: (aimY - p.y) / t + 0.5 * G * t, z: wz, t, ax: gx + wx * t, az: gz + wz * t, mx: cx + vtx * t, mz: cz + vtz * t, ty: aimY, launchDev: dev, clamped: dev !== want };
}

// Limited-rate horizontal steer toward (tx,tz). Preserves horizontal speed; gravity is caller's job.
export function steerHoriz(vx, vz, px, pz, tx, tz, rate, dt) {
  const speed = Math.hypot(vx, vz);
  if (speed < 1e-6) return { x: vx, z: vz };
  const wx = tx - px, wz = tz - pz;
  if (Math.hypot(wx, wz) < 1e-6) return { x: vx, z: vz };
  const cur = Math.atan2(vx, vz), want = Math.atan2(wx, wz);
  let d = want - cur;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  const step = Math.max(-rate * dt, Math.min(rate * dt, d));
  const a = cur + step;
  return { x: Math.sin(a) * speed, z: Math.cos(a) * speed };
}

// Pure hit-rate harness: simulate one gun's ball against a box target. `mode`:
//   'v567' — parallel fireLine + no home (live before this change)
//   'heat' — playerAimVelocity + in-flight steerHoriz (v568-v597)
//   'intercept' — playerIntercept: exact lead from both velocities, centre-mass height, + v568 homing onto the meeting point (t2746u)
export function simulateHit({
  mode = 'heat',
  yaw = 0, side = 'port', speed = 8, turn = 0, turnRate = 0.62, preTurn = 0,
  sx = 0, sz = 0, gunY = 2.4, gunAlong = 0, gunOut = 2.2,
  target, rangeHint = 55, dt = 1 / 60, maxT = 5,
  cone, lead, maxDev, homeRate, homeT, aiMaxDev,
} = {}) {
  const k = side === 'port' ? 1 : -1;
  // optional brief turn then fire (snaking): advance yaw by turn*turnRate for preTurn seconds
  let y = yaw, x = sx, z = sz;
  const pre = preTurn || 0;
  if (pre > 0 && turn) {
    let t = 0;
    while (t < pre) {
      y += turn * turnRate * dt;
      x += Math.sin(y) * speed * dt;
      z += Math.cos(y) * speed * dt;
      t += dt;
    }
  }
  const dir = { x: Math.cos(y) * k, z: -Math.sin(y) * k };
  const fw = { x: Math.sin(y), z: Math.cos(y) };
  const gx = x + fw.x * gunAlong + dir.x * gunOut;
  const gz = z + fw.z * gunAlong + dir.z * gunOut;
  const gp = { x: gx, y: gunY, z: gz };
  const T = target || { x: x + dir.x * rangeHint, z: z + dir.z * rangeHint, yaw: y + Math.PI, speed: 6 };
  const dx = T.x - x, dz = T.z - z;
  const useCone = cone ?? AIM.cone, useLead = lead ?? AIM.lead, useDev = maxDev ?? AIM.maxDev;
  if (!inCone(dir, dx, dz, useCone)) return { hit: false, reason: 'no-lock', flight: 0 };
  const lp = leadPoint(x, z, T, useLead);
  const vel0 = forwardVel(y, speed); // forward-only — no yaw-rate sideways
  let vx, vy, vz, home = null, aimX = lp.x, aimZ = lp.z, aimY = hullAimY(T);
  if (mode === 'v567') {
    const tf = Math.hypot(lp.x - x, lp.z - z) / AIM.H;
    const L = fireLine(dir, x, z, lp.x - vel0.x * tf, lp.z - vel0.z * tf, useDev);
    if (L.d < 4) return { hit: false, reason: 'line-short', flight: 0 };
    const g = gunVelocity(gp, x, z, L, aimY);
    vx = g.x + vel0.x; vy = g.y; vz = g.z + vel0.z;
  } else if (mode === 'intercept') {
    aimY = centerMassY(T);
    const g = playerIntercept(gp, dir, T, vel0, { aimY, maxDev: maxDev ?? ASSIST.maxDev });
    if (!g) return { hit: false, reason: 'rejected-along', flight: 0 };
    vx = g.x; vy = g.y; vz = g.z; aimX = g.mx; aimZ = g.mz;
    home = { x: g.mx, z: g.mz, until: homeT ?? AIM.homeT, rate: homeRate ?? AIM.homeRate };
  } else {
    const g = playerAimVelocity(gp, dir, lp.x, lp.z, aimY, useDev);
    if (!g) return { hit: false, reason: 'rejected-along', flight: 0 };
    vx = g.x + vel0.x; vy = g.y; vz = g.z + vel0.z;
    home = { x: g.ax, z: g.az, until: homeT ?? AIM.homeT, rate: homeRate ?? AIM.homeRate };
  }
  // target box (ship-ish)
  const hw = (T.beam || 5.2) / 2 + 0.7, hl = (T.len || 16) / 2 + 0.6;
  let px = gx, py = gunY, pz = gz, t = 0, ft = 0;
  const samples = [];
  while (t < maxT) {
    if (home && ft < home.until) {
      const s = steerHoriz(vx, vz, px, pz, home.x, home.z, home.rate, dt);
      vx = s.x; vz = s.z;
    }
    vy -= AIM.G * dt;
    px += vx * dt; py += vy * dt; pz += vz * dt;
    ft += dt; t += dt;
    if (samples.length < 80 && (samples.length === 0 || t - samples[samples.length - 1].t > 0.05)) {
      samples.push({ t, x: px, y: py, z: pz });
    }
    // move target
    T.x += Math.sin(T.yaw || 0) * (T.speed || 0) * dt;
    T.z += Math.cos(T.yaw || 0) * (T.speed || 0) * dt;
    // local hit test (yaw 0 box aligned — rotate into target frame)
    const c = Math.cos(T.yaw || 0), n = Math.sin(T.yaw || 0);
    const lx = (px - T.x) * c - (pz - T.z) * n;
    const lz = (px - T.x) * n + (pz - T.z) * c;
    // Hull/deck band only — balls above hullHitY1 (sails / spyglass) pass through
    const ship = { y: T.y || 0, deckY: T.deckY, depth: T.depth || 3 };
    if (Math.abs(lx) < hw && Math.abs(lz) < hl && inHullBand(ship, py)) {
      return { hit: true, flight: t, samples, reason: 'hit', impactY: py, aimY, y1: hullHitY1(ship) };
    }
    if (py < 0) return { hit: false, flight: t, samples, reason: 'splash' };
  }
  return { hit: false, flight: t, samples, reason: 'timeout' };
}

// [v651] BANKSY t2896u "go back to the very first ship targeting we had that storm hunt uses" + "should all be on same arc".
// The ORIGINAL Storm Hunt prototype aim (a7115e6f): lock the nearest ship within ~43° (cone 0.75) of the broadside and in range,
// lead it by its full speed over the flight time, and fire straight at that point (no in-flight homing, no intercept solve).
// If the aim is more than ~66° off the gunports (along < 0.4·H) the plain broadside fires. ONE velocity for the whole volley,
// solved from the ship centre: every ball flies the same arc (same speed, heading and elevation), parallel, spaced only by where
// each muzzle sits on the current ship model. No per-gun fan, jitter or speed differences.
export const ORIG = Object.freeze({ cone: 0.75, minAlong: 0.4 });
export function origVolley(sx, sz, gunY, dir, ax, az, aimY = 2, H = AIM.H, G = AIM.G) {
  const tx = ax - sx, tz = az - sz, d = Math.hypot(tx, tz);
  if (d < 4) return null;
  const t = Math.max(0.3, d / H);
  const v = { x: tx / t, y: (aimY - gunY) / t + 0.5 * G * t, z: tz / t, t, d };
  if (v.x * dir.x + v.z * dir.z < H * ORIG.minAlong) return null;
  return v;
}
// Plain broadside (no lock): the same single arc for every gun, straight out of the gunports at range r, the ship's way included.
export function plainVolley(dir, vel0, range, H = AIM.H, G = AIM.G) {
  const t = Math.max(0.3, range / H);
  return { x: dir.x * H + (vel0?.x || 0), y: 0.5 * G * t, z: dir.z * H + (vel0?.z || 0), t };
}

// One solution per player broadside, shared by the sight and all live barrels.
// The ship's bearing is the manual control. The crew handles elevation and
// most of our own forward way even when shooting into empty water.
const DEG = Math.PI / 180;
export const BROADSIDE = Object.freeze({
  speed: 48, fullRangeAngle: 10 * DEG, outerAngle: 18 * DEG,
  maxTurn: 5.5 * DEG, correction: .46, drift: .15
});
export function rippleGap(count) { return Math.min(.07, .5 / Math.max(1, count)); }

export function broadsideShot(ship, dir, muzzle, count, ships, eligible = null) {
  const { speed, outerAngle, fullRangeAngle, drift, maxTurn, correction } = BROADSIDE;
  const limit = ship.range || 90;
  const way = forwardVel(ship.yaw, ship.speed);
  const across = (x, z) => dir.x * z - dir.z * x;
  const along = (x, z) => dir.x * x + dir.z * z;
  const own = across(way.x, way.z), carry = own * drift;
  const mid = .5 * Math.max(0, count - 1) * rippleGap(count);
  let best = Infinity, mark = null, angle = 0;
  for (const s of ships) {
    if (!s?.alive || s === ship || s.ally || s.sinking || s.prot || s._safe || s._unmanned ||
        s.mesh?.visible === false || Number.isFinite(s.footY)) continue;
    const x = s.x - ship.x, z = s.z - ship.z, d = Math.hypot(x, z);
    if (!(d > 1 && d <= limit)) continue;
    const a = Math.abs(Math.atan2(across(x, z), along(x, z)));
    // A nearer hull gets only a small tie-break. Never let a ship off the
    // bow steal ranging from the one the captain has put abeam.
    const score = a + 2.5 * DEG * d / limit;
    if (a >= outerAngle || score >= best || (eligible && !eligible(s))) continue;
    best = score; mark = s; angle = a;
  }

  const plain = Math.max(.2, limit * .5 / speed);
  let t = plain, turn = 0, y = muzzle.y;
  if (mark) {
    const f = Math.min(1, (outerAngle - angle) / (outerAngle - fullRangeAngle));
    const weight = f * f * (3 - 2 * f);
    const v = forwardVel(mark.yaw, mark.speed);
    const dx = mark.x - muzzle.x, dz = mark.z - muzzle.z;
    const radial = along(v.x, v.z), d = along(dx, dz);
    // Estimate closing speed for range, bounded so a fleeing ship cannot
    // pull the elevation out past our upgraded reach.
    const travel = Math.min(limit, Math.max(8, d + radial * (mid + d / speed) * .86));
    const flight = travel / speed;
    const lateral = across(dx, dz) + across(v.x, v.z) * (flight + mid) - own * mid - carry * flight;
    // Only pay down part of the error. A correct manual lead remains intact.
    const nudge = correction * Math.atan2(lateral, travel);
    turn = weight * Math.max(-maxTurn, Math.min(maxTurn, nudge));
    t += weight * (flight / Math.cos(turn) - plain);
    y += weight * (hullAimY(mark) - y);
  }
  const out = Math.cos(turn) * speed, cross = Math.sin(turn) * speed + carry;
  return { x: dir.x * out - dir.z * cross, z: dir.z * out + dir.x * cross,
    y: .5 * AIM.G * t + Math.max(-10, Math.min(8, (y - muzzle.y) / t)), t };
}

// Exact constant-gravity integration. Lateral velocity is immutable in flight.
export function stepShot(p, v, dt, g = AIM.G) {
  p.x += v.x * dt; p.z += v.z * dt;
  p.y += (v.y - .5 * g * dt) * dt;
  v.y -= g * dt;
}
