// Harbor arena layout and standalone musket practice grounds, in the town-local frame.
// One Coliseum floor, no embedded practice props. &coliseum=0 keeps legacy debug layout.
import * as THREE from 'three';
import { M } from './kit.js';
import * as CO from './coast.js';
import { COLISEUM_ON, FOOT } from './coliseum.js';

export { COLISEUM_ON };

const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const rectD = (lx, lz, R) => Math.hypot(Math.max(R.lx0 - lx, 0, lx - R.lx1), Math.max(R.lz0 - lz, 0, lz - R.lz1));
function segD(px, pz, ax, az, bx, bz) { const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz))); return Math.hypot(px - ax - dx * t, pz - az - dz * t); }
const polyD = (lx, lz, P) => { let d = 1e9; for (let i = 0; i < P.length - 1; i++) d = Math.min(d, segD(lx, lz, ...P[i], ...P[i + 1])); return d; };

const RANGE_OLD = { lx0: -126, lx1: -82, lz0: -164, lz1: -124, y: 13.6, flat: 8, feather: 6, line: -131, targetLz: -157, lanes: [-121, -115, -109], divider: -104, gate: [-98, -124], gateW: 6 };
// A dedicated compact practice parcel. Keep the three old flip-target lanes and a single front gate.
const RANGE_PRACTICE = { lx0: -48, lx1: -20, lz0: -201, lz1: -173, y: 8.8, flat: 5, feather: 10,
  line: -180, targetLz: -196.5, lanes: [-41, -34, -27], railW: 3.7, divider: -31, gate: [-34, -173], gateW: 6 };
export const RANGE = COLISEUM_ON ? RANGE_PRACTICE : RANGE_OLD;
// The layout above stays in its own frame. Turn the existing parcel toward the cottage lane;
// for a half-turn the inverse is exactly the same, even at strict zone boundaries.
export const RANGE_YAW = COLISEUM_ON ? Math.PI : 0;
export const RANGE_CENTER = [(RANGE.lx0 + RANGE.lx1) / 2, (RANGE.lz0 + RANGE.lz1) / 2];
export const rangeTown = (x, z) => COLISEUM_ON ? [2 * RANGE_CENTER[0] - x, 2 * RANGE_CENTER[1] - z] : [x, z];
export const RANGE_GATE = rangeTown(...RANGE.gate);
export const RANGE_POLYGON = [[RANGE.lx0, RANGE.lz0], [RANGE.lx1, RANGE.lz0], [RANGE.lx1, RANGE.lz1], [RANGE.lx0, RANGE.lz1]]
  .map(p => rangeTown(...p));


const PIT_OLD = { lx: 60, lz: -86, pad: 16, r: 11, flat: 22, y: 6.4, feather: 6 };
export const PIT = { ...PIT_OLD, gateA: Math.atan2(46 - PIT_OLD.lx, -74 - PIT_OLD.lz) };
export const ARENA_CENTER = [(FOOT.lx0 + FOOT.lx1) / 2, (FOOT.lz0 + FOOT.lz1) / 2];
export const pitAt = (a, r) => [PIT.lx + Math.sin(a) * r, PIT.lz + Math.cos(a) * r];
export function inDuel(lx, lz, pad = 0) {
  if (!COLISEUM_ON) return inPit(lx, lz, pad);
  // Same sand superellipse as the Coliseum kit and its horde triggers (7.9 m inset).
  const rx = (FOOT.lx1 - FOOT.lx0) / 2 - 7.9 - pad, rz = (FOOT.lz1 - FOOT.lz0) / 2 - 7.9 - pad;
  return Math.abs((lx - ARENA_CENTER[0]) / rx) ** 2.7 + Math.abs((lz - ARENA_CENTER[1]) / rz) ** 2.7 < 1;
}

const legacyRangePath = [[-54, -46], [-66, -70], [-86, -100], [-98, -118], [-98, -125]];
// Start on Cottage Lane and bend past the foot of the existing Pirates’ Climb. The centerline stays
// below a 0.20 grade and broad edge feathering keeps the low terrain mesh continuous.
export const RANGE_COTTAGE_PATH = [
  [-408.54, -118.85, 6.46], [-407.5, -125.0, 6.10], [-411, -129, 6.02],
  [-419, -129, 6.55], [-427, -126, 7.58], [-434, -124, RANGE.y], [-443, -124, RANGE.y],
].map(([x, z, h]) => [...CO.w2t(x, z), h]);
export const PATHS = COLISEUM_ON
  ? [RANGE_COTTAGE_PATH.map(([x, z]) => [x, z])]
  : [legacyRangePath, [[13, -59], [34, -62], pitAt(PIT.gateA, PIT.r + 4), pitAt(PIT.gateA, PIT.r - 1)]];

// [Raul hill-weapons] BANKSY via Emerly: both weapon shops moved to the east row of Hill Street by the coliseum MAIN_GATE (js/island/hillShops.js
// MAIN_ST_SHOPS = the built ones): SWORD SHOP = #36 (lot R3, right south of the gate), MUSKET SHOP = #34+#35 (lots R1+R2, ONE wide building,
// origin = the R2 lot centre). lx / lz = the building origin (lot centre), door = the doorway in that building frame (x along the street, 2.2 m
// in from the centre); the GLB door empties (door_swords / door_muskets) still move the interact a few steps inside once loaded (battle.js).
// The old lots (L6 / R6, lz -133.83) are plain rent shops now (rent_23 / rent_24).
// [t1714u] Three counters: Sword Shop (#36), Musket Shop counter A + Musket Upgrades counter B inside #34+#35.
// door = building-local [x, z] at the CUSTOMER side of each physical counter (GLB colliders:
//   sword counter ['b', 0.9, -2.423, 4.5, 1.2]; musket counters ['b', -0.582, -2.583, 3.7, 1.2] + ['b', 4.618, -2.583, 3.7, 1.2]).
// Customer stand = counter centre + ~1.15 m toward the door (+local z). fixCounter: setShopDoor must NOT clobber these onto door_muskets.
export const MAIN_ST_SHOPS = [
  { id: 'sword_shop', vendor: 'swords', tab: 'swords', slot: 'sword', lx: 18.323, lz: -105.031, yaw: -Math.PI / 2, door: [0.9, -0.72], w: 8.836, d: 8.645, sign: 'SWORD SHOP', label: 'E · SWORD SHOP', empty: 'door_swords', lot: 'R3', n: 36, r: 2.4, fixCounter: true },
  { id: 'musket_shop', vendor: 'muskets', tab: 'muskets', slot: 'musket', lx: 18.483, lz: -93.897, yaw: -Math.PI / 2, door: [-0.582, -0.85], w: 15.668, d: 8.966, sign: 'MUSKET SHOP', label: 'E · MUSKET SHOP', empty: 'door_muskets', lot: 'R1+R2', n: 34, r: 2.4, fixCounter: true },
  { id: 'musket_upgrades', vendor: 'musket_upgrades', tab: 'muskupg', slot: 'musket', lx: 18.483, lz: -93.897, yaw: -Math.PI / 2, door: [4.618, -0.85], w: 15.668, d: 8.966, sign: 'MUSKET UPGRADES', label: 'E · MUSKET UPGRADES', empty: 'door_muskets', lot: 'R1+R2', n: 34, r: 2.4, fixCounter: true, noSign: true },
];
export const DUMMIES = COLISEUM_ON ? [] : [[-4.2, -2.5], [4.2, -2.5]].map(([dx, dz]) => {
  const a = PIT.gateA + Math.PI, c = Math.cos(a), s = Math.sin(a);
  return { lx: PIT.lx + s * 5 + c * dx, lz: PIT.lz + c * 5 - s * dx, ly: PIT.gateA };
});
const COVER_OLD = [[-97, -140, 'crate'], [-89, -136, 'barrel'], [-93, -148, 'hay'], [-86, -152, 'crate'], [-99, -156, 'barrel'], [-88, -144, 'hay'], [-95, -133, 'barrel']];
export const COVER = COLISEUM_ON ? [] : COVER_OLD;
const REACH = (() => {
  const P = PATHS.flat(), pad = RANGE.flat + RANGE.feather;
  return [Math.min(RANGE.lx0 - pad, ...P.map(p => p[0]-10)), Math.max(RANGE.lx1 + pad, ...P.map(p => p[0]+10)),
    Math.min(RANGE.lz0 - pad, ...P.map(p => p[1]-10)), Math.max(RANGE.lz1 + pad, ...P.map(p => p[1]+10))];
})();
export const near = (lx, lz) => COLISEUM_ON
  ? (lx >= REACH[0] && lx <= REACH[1] && lz >= REACH[2] && lz <= REACH[3])
  : (lx > -150 && lx < 100 && lz > -190 && lz < -38);
export function inRange(lx, lz, pad = 0) {
  const [x, z] = rangeTown(lx, lz);
  return x > RANGE.lx0 + pad && x < RANGE.lx1 - pad && z > RANGE.lz0 + pad && z < RANGE.lz1 - pad;
}
export const onPath = (lx, lz) => { if (!near(lx, lz)) return 0; let d = 1e9; for (const P of PATHS) d = Math.min(d, polyD(lx, lz, P)); return 1 - sm(3.5, 5.5, d); };
export const inPit = (lx, lz, pad = 0) => !COLISEUM_ON && Math.hypot(lx - PIT.lx, lz - PIT.lz) < PIT.r - pad;

// Finite backstop plane shared by the art and local hit resolver. There is no invisible map-wide wall.
export const RANGE_BACK = () => RANGE.lz0 + 1.55;
export function rangeBackstopDistance(lx, lz, tx, tz, max) {
  if (!inRange(lx, lz)) return null;
  [lx, lz] = rangeTown(lx, lz);
  [tx, tz] = rangeTown(tx, tz);
  if (Math.abs(tz - lz) < 1e-6) return null;
  const t = (RANGE_BACK() - lz) / (tz - lz), x = lx + (tx - lx) * t;
  return tz < lz && t > 0 && t <= 1 && x >= RANGE.lx0 - 0.15 && x <= RANGE.lx1 + 0.15 ? t * max : null;
}

export function stamp(lx, lz, h) {
  if (!near(lx, lz)) return { h, d: 99 };
  const [rx, rz] = rangeTown(lx, lz), dr = rectD(rx, rz, RANGE);
  if (dr < RANGE.flat + RANGE.feather) { const w = 1 - sm(RANGE.flat, RANGE.flat + RANGE.feather, dr); h += (RANGE.y - h) * w; }
  if (COLISEUM_ON) {
    let closest = 1e9, gradeY = h;
    for (let i = 1; i < RANGE_COTTAGE_PATH.length; i++) {
      const [ax, az, ay] = RANGE_COTTAGE_PATH[i-1], [bx, bz, by] = RANGE_COTTAGE_PATH[i];
      const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((lx - ax) * dx + (lz - az) * dz) / (dx * dx + dz * dz)));
      const d = Math.hypot(lx - ax - dx * t, lz - az - dz * t);
      if (d < closest) { closest = d; gradeY = ay + (by - ay) * t; }
    }
    h += (gradeY - h) * (1 - sm(3.8, 9.5, closest));
  }
  const dp = COLISEUM_ON ? Infinity : Math.max(0, Math.hypot(lx - PIT.lx, lz - PIT.lz) - PIT.flat); if (dp < PIT.feather) { const w = 1 - sm(0, PIT.feather, dp); h = h * (1 - w) + PIT.y * w; }
  const d = Math.min(dr, COLISEUM_ON ? Infinity : Math.max(0, Math.hypot(lx - PIT.lx, lz - PIT.lz) - PIT.pad), ...PATHS.map(P => polyD(lx, lz, P) + 0.6));
  return { h, d };
}
// (2) foliage: nothing on the pads, the paths or a 6 m margin
export function clearAt(lx, lz) {
  if (!near(lx, lz)) return 0;
  return rectD(...rangeTown(lx, lz), RANGE) < 8 || (!COLISEUM_ON && Math.hypot(lx - PIT.lx, lz - PIT.lz) < PIT.flat + 4) || PATHS.some(P => polyD(lx, lz, P) < 6) ? 1 : 0;
}

// (3) static art + colliders, merged into the coast kit. o = foot.js buildCoast helpers
export function buildArt(o) {
  const { k, W, box, cyl, T: town, addBox, addCirc, torchPost, barrel, crate, F, C } = o, T = (x, z) => town(...rangeTown(x, z)), yaw0 = CO.t2wYaw(RANGE_YAW);
  const WOOD = C.WOOD, WOOD_D = C.WOOD_D, ROPE = 0xd9c39a, HAY = 0xe6c35a;
  // fence run from a to b (town-local) at ground y: posts every <= 3 m + 2 rails, one box collider per span
  const fence = (a, b, y, h = 1.15) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / 3)), ly = Math.atan2(b[0] - a[0], b[1] - a[1]);
    for (let i = 0; i <= n; i++) { const [x, z] = T(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n); W(k, cyl(0.12, 0.14, h + 0.6, 6), WOOD_D, 2, M(x, y + (h - 0.6) / 2, z)); }
    const [mx, mz] = T((a[0] + b[0]) / 2, (a[1] + b[1]) / 2), wy = CO.t2wYaw(ly + RANGE_YAW);
    for (const ry of [0.45, h - 0.1]) W(k, box(0.1, 0.16, L), WOOD, 2, M(mx, y + ry, mz, wy), false);
    addBox(mx, mz, 0.4, L, wy); };
  // ---------------- MUSKET RANGE ----------------
  { const R = RANGE, y = R.y, g0 = R.gate[0] - R.gateW / 2, g1 = R.gate[0] + R.gateW / 2;
    fence([R.lx0, R.lz1], [g0, R.lz1], y); fence([g1, R.lz1], [R.lx1, R.lz1], y);                     // town side, gate gap
    fence([R.lx0, R.lz1], [R.lx0, R.lz0 + 2], y); fence([R.lx1, R.lz1], [R.lx1, R.lz0 + 2], y);      // sides
    // backstop: earth berm + a plank wall with sandbags along the far end (blocks the walk, catches the balls)
    { const [x, z] = T((R.lx0 + R.lx1) / 2, R.lz0 + 1.2), L = R.lx1 - R.lx0; W(k, box(L, 3.2, 1.0), 0x8a5a2b, 2, M(x, y + 1.0, z, yaw0)); W(k, box(L + 0.3, 0.25, 1.2), WOOD_D, 2, M(x, y + 2.7, z, yaw0), false);
      for (let lx = R.lx0 + 1; lx < R.lx1; lx += 2.2) { const [sx, sz] = T(lx, R.lz0 + 2.0); W(k, new THREE.SphereGeometry(0.55, 7, 5).scale(1.6, 0.6, 0.9), 0xd9c39a, 12, M(sx, y + 0.3, sz, yaw0)); }
      addBox(x, z, L, 2.4, yaw0); }
    // firing line: a waist-high shooting rail in front of each lane (gaps between, you walk through to the yard)
    const RW = R.railW || 4.2;   // leave a walk-through gap between the lane rails
    for (const lx of R.lanes) { const [x, z] = T(lx, R.line); W(k, box(RW, 0.14, 0.5), WOOD, 2, M(x, y + 1.05, z, yaw0)); for (const s of [-(RW / 2 - 0.2), RW / 2 - 0.2]) { const [px, pz] = T(lx + s, R.line); W(k, cyl(0.1, 0.12, 1.05, 6), WOOD_D, 2, M(px, y + 0.52, pz), false); addCirc(px, pz, 0.2); }
      const [mx, mz] = T(lx, R.line + 0.05); addBox(mx, mz, RW - 0.6, 0.45, yaw0);
      // target stand: two posts + a cross beam (the board itself hangs from it: js/onfoot/battle.js, it flips when hit)
      for (const s of [-0.95, 0.95]) { const [px, pz] = T(lx + s, R.targetLz - 0.2); W(k, cyl(0.09, 0.1, 2.5, 6), WOOD_D, 2, M(px, y + 1.25, pz)); addCirc(px, pz, 0.18); }
      { const [bx, bz] = T(lx, R.targetLz - 0.2); W(k, box(2.2, 0.14, 0.14), WOOD_D, 2, M(bx, y + 2.45, bz, yaw0), false); }
      // lane marker stones
      const [sx, sz] = T(lx, R.line + 2.2); W(k, box(0.6, 0.12, 0.6), C.STONE, 11, M(sx, y + 0.04, sz, yaw0), false); }
    // lane divider rail between the lanes and the duel yard (the yard side is open by the gate)
    if (!COLISEUM_ON) fence([R.divider, R.line - 1], [R.divider, R.lz0 + 3], y, 0.9);
    // duel yard cover: crates, barrels, hay bales (solid)
    for (const [lx, lz, kind] of COVER) { const [x, z] = T(lx, lz);
      if (kind === 'crate') { crate(k, M(x, y, z, yaw0 + 0.3), 1.4); addBox(x, z, 1.5, 1.5, yaw0 + 0.3); }
      else if (kind === 'barrel') { barrel(k, M(x, y, z)); addCirc(x, z, 0.75); }
      else { W(k, box(2.4, 1.1, 1.2), HAY, 12, M(x, y + 0.55, z, yaw0 + 0.15)); for (const s of [-0.6, 0.6]) W(k, box(0.06, 1.14, 1.24), 0x8a5a2b, 2, M(...(([a, b]) => [a, y + 0.55, b])(T(lx + s, lz)), yaw0 + 0.15), false); addBox(x, z, 2.4, 1.2, yaw0 + 0.15); } }
    // gate: two posts + a cross beam (the MUSKET RANGE board hangs from it), torches either side, a musket stand
    for (const s of [-1, 1]) { const [px, pz] = T(R.gate[0] + s * (R.gateW / 2 + 0.2), R.lz1); W(k, cyl(0.2, 0.24, 4.4, 8), WOOD_D, 2, M(px, y + 2.2, pz)); addCirc(px, pz, 0.3);
      const [tx, tz] = T(R.gate[0] + s * (R.gateW / 2 + 1.4), R.lz1 + 1.2); torchPost(k, F, tx, y, tz); addCirc(tx, tz, 0.2); }
    { const [bx, bz] = T(R.gate[0], R.lz1); W(k, box(R.gateW + 1.4, 0.3, 0.3), WOOD_D, 2, M(bx, y + 4.2, bz, yaw0)); }
    for (const [lx, lz] of [[R.lx0 + 1, R.lz0 + 4], [R.lx1 - 1, R.lz0 + 4], ...(!COLISEUM_ON ? [[R.divider, R.line - 1.5]] : [])]) { const [x, z] = T(lx, lz); torchPost(k, F, x, y, z); addCirc(x, z, 0.2); }
    { const MS = COLISEUM_ON ? R.lx1 - 2.9 : R.gate[0] + 6, [x, z] = T(MS, R.lz1 - 2.2); /* musket stand is clear of the central gate */ W(k, box(2.2, 0.12, 0.5), WOOD, 2, M(x, y + 0.5, z, yaw0)); W(k, box(2.2, 0.12, 0.5), WOOD, 2, M(x, y + 1.3, z, yaw0)); for (const s of [-1, 1]) { const [px, pz] = T(MS + s, R.lz1 - 2.2); W(k, box(0.12, 1.5, 0.5), WOOD_D, 2, M(px, y + 0.75, pz, yaw0), false); } addBox(x, z, 2.3, 0.6, yaw0); }
  }
  // ---------------- SWORD PIT ----------------
  if (!COLISEUM_ON) { const T = town, P = PIT, y = P.y, ga = P.gateA, gap = 0.2;   // gate half-angle (~2.2 m opening at r11)
    // rope ring: posts round the pit, two ropes per span, the gate open; a box collider per span
    const n = 24; for (let i = 0; i < n; i++) { const a0 = ga + gap + (i / n) * (Math.PI * 2 - 2 * gap), a1 = ga + gap + ((i + 1) / n) * (Math.PI * 2 - 2 * gap);
      const [px, pz] = T(...pitAt(a0, P.r)); W(k, cyl(0.13, 0.15, 1.5, 6), WOOD_D, 2, M(px, y + 0.75, pz)); W(k, new THREE.SphereGeometry(0.16, 6, 4), WOOD, 2, M(px, y + 1.52, pz), false); addCirc(px, pz, 0.22);
      if (i === n - 1) { const [qx, qz] = T(...pitAt(a1, P.r)); W(k, cyl(0.13, 0.15, 1.5, 6), WOOD_D, 2, M(qx, y + 0.75, qz)); addCirc(qx, qz, 0.22); }
      const [ax, az] = pitAt(a0, P.r), [bx, bz] = pitAt(a1, P.r), [mx, mz] = T((ax + bx) / 2, (az + bz) / 2), L = Math.hypot(bx - ax, bz - az), wy = CO.t2wYaw(Math.atan2(bx - ax, bz - az));
      for (const ry of [0.65, 1.25]) W(k, cyl(0.04, 0.04, L, 5), ROPE, 12, M(mx, y + ry, mz, wy, Math.PI / 2), false);
      addBox(mx, mz, 0.35, L, wy); }
    // gate arch (the SWORD PIT board hangs from it) + torches
    for (const s of [-1, 1]) { const [px, pz] = T(...pitAt(ga + s * (gap + 0.03), P.r + 0.2)); W(k, cyl(0.2, 0.24, 4.2, 8), WOOD_D, 2, M(px, y + 2.1, pz)); addCirc(px, pz, 0.3); }
    { const [mx, mz] = T(...pitAt(ga, P.r + 0.2)); W(k, box(3.6, 0.3, 0.3), WOOD_D, 2, M(mx, y + 4.05, mz, CO.t2wYaw(ga))); }
    for (let i = 0; i < 4; i++) { const [x, z] = T(...pitAt(ga + Math.PI / 4 + i * Math.PI / 2, P.pad - 1.2)); torchPost(k, F, x, y, z); addCirc(x, z, 0.2); }
    // benches on the pad (spectators), skipping the gate side
    for (const a of [ga + 1.15, ga + 1.85, ga + Math.PI - 0.35, ga + Math.PI + 0.35, ga - 1.85, ga - 1.15]) { const [x, z] = T(...pitAt(a, P.r + 2.4)), wy = CO.t2wYaw(a);
      k.at(M(x, y, z, wy), () => { W(k, box(3.0, 0.14, 0.55), WOOD, 2, M(0, 0.5, 0)); for (const s of [-1.2, 1.2]) W(k, box(0.14, 0.5, 0.5), WOOD_D, 2, M(s, 0.25, 0), false); }); addBox(x, z, 3.0, 0.6, wy); }
    // training dummies: post + cross arm (the straw body wobbles: js/onfoot/battle.js), solid
    for (const d of DUMMIES) { const [x, z] = T(d.lx, d.lz); W(k, cyl(0.1, 0.12, 2.0, 6), WOOD_D, 2, M(x, y + 1.0, z)); W(k, box(0.3, 0.12, 0.3), WOOD_D, 2, M(x, y + 0.06, z), false); addCirc(x, z, 0.45); }
    // pennant poles at the pad edge
    for (const a of [ga + 0.75, ga - 0.75, ga + Math.PI]) { const [x, z] = T(...pitAt(a, P.pad - 0.6)); W(k, cyl(0.07, 0.09, 6, 6), WOOD_D, 2, M(x, y + 3, z)); W(k, box(0.04, 0.9, 1.4), 0xd8322f, 0, M(x, y + 5.4, z + 0.7, yaw0), false); addCirc(x, z, 0.15); }
  }
}
