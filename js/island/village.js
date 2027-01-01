import {CASINO_PARCEL_ON,CASINO_REPLACED_LOTS} from './casinoParcel.js';
// [post-village] BANKSY t317u "Make it exactly like this, extend plaza, make the purple same road as hill street, each of those numbered
// buildings, move pet store one building up hill street". Town-local metres (north = -lz), traced from his numbered sketch over the
// minimap (HQ / Hill Street / Squad Hall calibration, 4.38 px/m). One table drives the roads, the ground, the buildings, colliders
// and the map. No three.js import here (tests + map read it).
// Emergency town safety pause (BANKSY Nov 8): default OFF, including colliders / decks / map / terrain cuts.
// Local QA may compare the old art; production URLs cannot re-enable it.
// [village-live] BANKSY t2410u "Try it, be ready to pull it right off if bad": the optimized village is ON by default.
// ?village=0 forces it off for one visit (any host). ROLLBACK = set VILLAGE_DEFAULT to false (then only localhost ?village=1 turns it on).
export const VILLAGE_DEFAULT = true;
export const villageEnabledFor = (env = globalThis, def = VILLAGE_DEFAULT) => { const q = env.location ? new URLSearchParams(env.location.search || '').get('village') : null;
  if (q === '0') return false; if (def) return true; return !!(env.location && /^(localhost|127\.0\.0\.1)$/.test(env.location.hostname) && q === '1'); };
export const VILLAGE_ON = villageEnabledFor();
// roads: Hill Street's gravel (colour 0xc9bfae, library layer 10). [v3] GRADED: each road has its own straight profile (knots along its
// long axis), flat across the width, with flat landings at the junctions; the ground is cut / filled to it (villageGround).
export const STREET_Y = 2.73;                                   // the dock plaza slab top (plazaTown STREET_Y)
const RUM = [[-124, 11.9], [-108, 11.9], [-52, 9.6], [-35, 9.6], [-1.2, 10.15]];   // landings at Cutlass Lane, Powder Lane, Hill Street (east knot is the join; height there is warped to the Hill Street grade in roadY)
const prof = (K, a) => { if (a <= K[0][0]) return K[0][1]; for (let i = 1; i < K.length; i++) if (a <= K[i][0]) { const [a0, h0] = K[i - 1], [a1, h1] = K[i]; return h0 + (h1 - h0) * (a - a0) / (a1 - a0); } return K[K.length - 1][1]; };
// [rum-hill-join] Hill Street rises 0.11 m/m along -lz; Rum Row was flat across its 8.6 m width, so the cobbles sat ~40 cm under the flagstone at the north kerb and ~45 cm above it at the south. The last 10 m of Rum Row twist onto the street grade (mesh = hillGrade + 0.04, same as the gravel lift).
const hillGrade = (lz) => 3.0 + Math.max(0, -lz - 50) * 0.11;
// The last 70 cm of the map road is already paved by Hill Street. Complete
// the roll at its west edge so both surfaces have the same height there.
export const RUM_HILL_EDGE = -1.9;
const rumHillJoin = (lx, lz, y) => { if (lx <= -12) return y; const t = Math.min(1, Math.max(0, (lx + 12) / (12 + RUM_HILL_EDGE))); const e = t * t * (3 - 2 * t); return y * (1 - e) + (hillGrade(lz) - 0.01) * e; };
// [village-opt] ROOT CAUSE of the village freeze: these array-likes were not ITERABLE, so the minimap bake (islandMap.js
// `for (const [x0, x1, z0, z1] of VILLAGE_ROADS)`) threw "is not iterable" inside main.js frame() -> drawRadar on every
// frame once the radar baked the village rows: the render loop died (the game froze ashore). Array iteration restored.
const R = (lx0, lx1, lz0, lz1, name, ax, K) => Object.freeze({ 0: lx0, 1: lx1, 2: lz0, 3: lz1, 4: name, lx0, lx1, lz0, lz1, name, ax, K, length: 5, [Symbol.iterator]: Array.prototype[Symbol.iterator] });
export const VILLAGE_ROADS = Object.freeze([
  R(-122.5, -1.2, -119.2, -110.6, 'RUM ROW', 'x', RUM),                      // top road, includes 70 cm of the shared Hill Street threshold
  R(-122.5, -16.4, -120.4, -119.2, 'RUM ROW', 'x', RUM),                     // north verge up to the lot 1-5 fronts (stops short of the pet store)
  R(-122.5, -110.5, -110.6, -27.4, 'CUTLASS LANE', 'z', [[-110.6, 11.9], [-27.4, STREET_Y]]),
  R(-50, -37, -110.6, -86, 'POWDER LANE', 'z', [[-110.6, 9.6], [-86, 7.0]]),  // drops from Rum Row ...
  R(-76.5, -37, -86, -75, 'POWDER LANE', 'z', [[-86, 7.0], [-75, 7.0]]),       // ... a flat landing jogging west ...
  R(-76.5, -59, -75, -27.4, 'POWDER LANE', 'z', [[-75, 7.0], [-27.4, STREET_Y]]),   // ... and down to the plaza
]);
export const roadY = (r, lx, lz) => { const y = prof(r.K, r.ax === 'x' ? lx : lz); return (r.name === 'RUM ROW' && r.lx1 > -8) ? rumHillJoin(lx, lz, y) : y; };
export function roadAt(lx, lz) { let best = null, bd = 1e9; for (const r of VILLAGE_ROADS) { const dx = Math.max(r.lx0 - lx, 0, lx - r.lx1), dz = Math.max(r.lz0 - lz, 0, lz - r.lz1), d = Math.hypot(dx, dz); if (d < bd) { bd = d; best = r; } } return { r: best, d: bd }; }
export const ROAD_LABELS = Object.freeze([['RUM ROW', -70, -114.9, 0], ['CUTLASS LANE', -116.5, -70, 1], ['POWDER LANE', -67.75, -50, 1]]);
// plaza extension (the dock plaza paving carried west under lots 21 / 22 / 23 and the two road mouths)
export const PLAZA_EXT = Object.freeze({ lx0: -146, lx1: -54, lz0: -27.4, lz1: -2 });
// lots: n = BANKSY's number; [lx0, lx1, lz0, lz1]; face = the road the door opens onto (N/S/E/W = -lz/+lz/+lx/-lx); fl = storeys
const L = (n, lx0, lx1, lz0, lz1, face, fl, fam, m = 1.5) => ({ n, lx0, lx1, lz0, lz1, face, fl, fam, m });
// [v3] BANKSY "extend any buildings that have gaps between them": terraced rows, wall to wall, fronts on the road edges
export const VILLAGE_LOTS = Object.freeze([
  L(1, -122.6, -103.5, -137, -120.4, 'S', 2, 'y'), L(2, -103.5, -82, -137, -120.4, 'S', 3, 't'), L(3, -82, -60, -137, -120.4, 'S', 2, 'y'),
  L(4, -60, -38, -137, -120.4, 'S', 3, 't'), L(5, -38, -16.4, -137, -120.4, 'S', 2, 'y'),
  { ...L(6, -145, -122.6, -137, -105.25, 'E', 3, 't'), du: -6.6 },   // door bay onto the Rum Row / Cutlass corner
  L(10, -145, -122.6, -105.25, -86.5, 'E', 2, 'y'), L(13, -145, -122.6, -86.5, -68.5, 'E', 3, 't'),
  L(18, -145, -122.6, -68.5, -49, 'E', 2, 'y'), L(21, -145, -122.6, -49, -27.4, 'E', 3, 't'),
  L(7, -110.4, -76.6, -110.5, -86.1, 'N', 3, 'r'), L(8, -76.6, -50.1, -110.5, -98.25, 'N', 2, 'y'), L(11, -76.6, -50.1, -98.25, -86.1, 'S', 3, 't'),
  L(14, -110.4, -93.5, -86.1, -64.5, 'W', 2, 'y'), L(15, -93.5, -76.6, -86.1, -68, 'E', 3, 't'), L(19, -110.4, -93.5, -64.5, -47, 'W', 3, 't'),
  L(20, -93.5, -76.6, -68, -47, 'E', 2, 'y'), L(22, -110.4, -93.5, -47, -27.4, 'W', 2, 'y'), { ...L(23, -93.5, -76.6, -47, -27.4, 'E', 2, 't'), usa: 1 },   // [usa250] the $USA250 / DIN hall: tall hall, tall doors on Powder Lane + the plaza (USA_HALL)
  L(17, -58.9, -37, -74.9, -62.5, 'N', 2, 'y'),
  { ...L(24, -58.9, -44.6, -62.5, -48.05, 'W', 3, 't', .3), annex: [-44.6, -35, -62.5, -58.0] },   // [v4] BANKSY t335: out to the yard kerb (no grass strip)   // BANKSY pt323u + "make it big": 14.1 m deep + the closed back wing over the old yard strip
  L(9, -36.9, -12, -110.5, -98.25, 'W', 3, 't'), L(12, -36.9, -12, -98.25, -86.1, 'W', 2, 'y'), L(16, -36.9, -12, -86.1, -68.3, 'W', 3, 't'),
].filter(o=>!CASINO_PARCEL_ON||!CASINO_REPLACED_LOTS.includes(o.n)).sort((a, b) => a.n - b.n));
export const VILLAGE_HALL = Object.freeze({ h: 6.5, grand: 7.5, wall: .5, storey: 3.5 });   // tall walk-in hall; upper storeys are facade
// [usa250] BANKSY t2761u + "Make it tall ceilings and tall entrances to both streets": lot #23 (across Powder Lane from the Outfit Store) is
// one 9.5 m hall (no upper storey: the window row reads as the 2nd floor outside, like the other rows), a 5 x 7 m doorway on Powder Lane
// and a second 5 x 7 m doorway in the plaza-side (south) wall with a stone stair down to the plaza paving. Same footprint as before.
export const USA_HALL = Object.freeze({ h: 9.5, doorW: 5.0, doorH: 7.0, side: Object.freeze({ s: -1, v: 0, w: 5.0, steps: 5, run: .38 }) });
// [usa250] BANKSY t2773u "Maybe make it White House style with pillars": white neoclassical hall, a pedimented portico on each street door.
// Portico frame: x along the facade (front: u, plaza side: v), z out of the wall face, y up from the lot floor. Columns stand clear of
// both 5 x 7 m doorways and of the plaza stair lane (cheeks at |v| 2.8..3.2); the front stylobate is the only part on Powder Lane.
export const USA_PORTICO = Object.freeze({ colR: .32, plinth: .76, colTop: 8.05, archTop: 8.5, friezeTop: 10.0, corniceTop: 10.3, pedRise: 1.75,
  front: Object.freeze({ cols: Object.freeze([-6.2, -3.3, 3.3, 6.2]), at: 1.05, out: 1.6, span: 7.0 }),
  side: Object.freeze({ cols: Object.freeze([-6.4, -4.0, 4.0, 6.4]), at: 1.45, out: 1.95, span: 7.0, pedestal: .95 }),
  sign: Object.freeze({ w: 6.0, h: 1.35, y: 9.25 }) });
export const isUsaLot = (o) => !!(o && o.usa);
// frame per lot: front centre, along-street width w, depth d, yaw (local +z = out the door), door point on the road
export function lotFrame(o) {
  const cx = (o.lx0 + o.lx1) / 2, cz = (o.lz0 + o.lz1) / 2, sx = o.lx1 - o.lx0, sz = o.lz1 - o.lz0;
  const F = { N: [0, -1, Math.PI], S: [0, 1, 0], E: [1, 0, Math.PI / 2], W: [-1, 0, -Math.PI / 2] }[o.face];
  const w = F[0] ? sz : sx, d = F[0] ? sx : sz;
  const fx = cx + F[0] * d / 2, fz = cz + F[1] * d / 2;
  const u = o.du || 0, tx = Math.cos(F[2]) * u, tz = -Math.sin(F[2]) * u;   // door bay offset along the frontage (local x)
  return { cx, cz, w, d, yaw: F[2], nx: F[0], nz: F[1], fx, fz, du: u, door: { lx: +(fx + tx + F[0] * 1.2).toFixed(2), lz: +(fz + tz + F[1] * 1.2).toFixed(2) }, doorW: Math.min(4.2, w * .45) };
}
// [v4 perf] everything per lot is computed ONCE here; villageGround / villageClear run inside the island height function H()
// (foot.js) and must not allocate or call lotFrame / roadAt per query.
export const LOT_FRAMES = VILLAGE_LOTS.map(lotFrame);
export const LOT_FLOORS = VILLAGE_LOTS.map((o, i) => { const d = LOT_FRAMES[i].door, { r } = roadAt(d.lx, d.lz); return +(roadY(r, d.lx, d.lz) + .03).toFixed(2); });
const LOT_IDX = new Map(VILLAGE_LOTS.map((o, i) => [o, i]));
export const floorOf = (o) => LOT_FLOORS[LOT_IDX.get(o)] ?? 3;
// Keep lot IDs and survey coordinates available to existing map consumers.
// Closed houses do not register furniture, signs or interior rooms.
export const VILLAGE_RENTALS = (VILLAGE_ON ? VILLAGE_LOTS : []).map((o, i) => o.usa ? null : (() => { const f = LOT_FRAMES[i], y = LOT_FLOORS[i], b = (u, v) => ({ lx: +(f.cx + f.nx * v + (f.nz ? u : 0) * (f.nz ? -f.nz : 1) + (f.nx ? 0 : 0)).toFixed(2), lz: +(f.cz + f.nz * v + (f.nx ? u * f.nx : 0)).toFixed(2) });
  return Object.freeze({ id: 'village_' + o.n, lot: o.n, name: 'Townhouse', closed: true, grand: o.n === 7, door: { ...f.door, y }, facing: o.face, storeys: o.fl,
    slots: { counter: b(0, -f.d / 2 + 1.6), shelves: [b(-f.w / 2 + 1, 0), b(f.w / 2 - 1, 0)], sign: { ...f.door, y: y + 4.6 } } }); })()).filter(Boolean);   // [usa250] #23 remains a walk-in hall
const inR = (r, lx, lz, m = 0) => lx > r[0] - m && lx < r[1] + m && lz > r[2] - m && lz < r[3] + m;
const BB = [-147, 1.5, -139, -2];
// flat tables (no objects touched per query): lots [x0, x1, z0, z1, cut-to] with their margin, annexes, clear rects, roads
const NL = VILLAGE_LOTS.length, LT = new Float64Array(NL * 5), CL = [];
VILLAGE_LOTS.forEach((o, i) => { LT.set([o.lx0 - o.m, o.lx1 + o.m, o.lz0 - o.m, o.lz1 + o.m, LOT_FLOORS[i] - .35], i * 5); CL.push([o.lx0 - 2, o.lx1 + 2, o.lz0 - 2, o.lz1 + 2]); });
const AX = []; VILLAGE_LOTS.forEach((o, i) => { if (o.annex) { const a = o.annex; AX.push(a[0] - .3, a[1] + .3, a[2] - .3, a[3] + .3, LOT_FLOORS[i] + .2); CL.push([a[0] - 2, a[1] + 2, a[2] - 2, a[3] + 2]); } });
const AXT = new Float64Array(AX), NA = AX.length / 5;
for (const r of VILLAGE_ROADS) CL.push([r.lx0 - 1, r.lx1 + 1, r.lz0 - 1, r.lz1 + 1]);
CL.push([-60, -53.8, -48.6, -29.6]);   // [v4] Outfit west wing
CL.push([PLAZA_EXT.lx0, PLAZA_EXT.lx1 + 1, PLAZA_EXT.lz0 - 1, PLAZA_EXT.lz1]);
const CLT = new Float64Array(CL.flat()), NC = CL.length;
const NR = VILLAGE_ROADS.length, RT = new Float64Array(NR * 4), RAX = new Uint8Array(NR), RK = VILLAGE_ROADS.map(r => new Float64Array(r.K.flat()));
VILLAGE_ROADS.forEach((r, i) => { RT.set([r.lx0, r.lx1, r.lz0, r.lz1], i * 4); RAX[i] = r.ax === 'x' ? 1 : 0; });
function profK(K, a) { const n = K.length; if (a <= K[0]) return K[1]; for (let i = 2; i < n; i += 2) if (a <= K[i]) { const a0 = K[i - 2], h0 = K[i - 1]; return h0 + (K[i + 1] - h0) * (a - a0) / (K[i] - a0); } return K[n - 1]; }
export function villageClear(lx, lz) {   // no trees / palms / grass tufts on the village roads, lots or the plaza extension
  if (!VILLAGE_ON || lx < BB[0] || lx > BB[1] || lz < BB[2] || lz > BB[3]) return false;
  for (let i = 0, j = 0; i < NC; i++, j += 4) if (lx > CLT[j] && lx < CLT[j + 1] && lz > CLT[j + 2] && lz < CLT[j + 3]) return true;
  return false;
}
// Feather the final paving course into the flush plaza on both downhill roads.
export const roadLift = lz => .05*Math.max(0,Math.min(1,(PLAZA_EXT.lz0-lz)/1.25));
// [village-opt] the walkable road surface (the road mesh top, roadY + roadLift) or null off the roads. The terrain under the graded
// roads is a 4 m grid, so between its knots it sagged up to 1.4 m (0.12-0.4 m on average) below the road you see: feet sank
// into the cobbles and the body bobbed as you walked. foot.js groundAt takes max(ground, this). Alloc-free; null when paused.
export function villageRoadY(lx, lz) {
  if (!VILLAGE_ON || lx < BB[0] || lx > BB[1] || lz < BB[2] || lz > BB[3]) return null; let y = null;
  for (let i = 0, j = 0; i < NR; i++, j += 4) if (lx >= RT[j] && lx <= RT[j + 1] && lz >= RT[j + 2] && lz <= RT[j + 3]) { let v = profK(RK[i], RAX[i] ? lx : lz); if (VILLAGE_ROADS[i].name === 'RUM ROW' && RT[j + 1] > -8) v = rumHillJoin(lx, lz, v); v += roadLift(lz); if (y === null || v > y) y = v; }
  return y;
}
export function villageGround(lx, lz, h, plazaY = STREET_Y) {
  if (!VILLAGE_ON || lx < BB[0] - 5 || lx > BB[1] + 5 || lz < BB[2] - 5 || lz > BB[3] + 5) return h;   // fast reject: 1 compare chain off the village
  if (lx > PLAZA_EXT.lx0 - 2 && lx < PLAZA_EXT.lx1 + 2 && lz > PLAZA_EXT.lz0 - 2 && lz < PLAZA_EXT.lz1) h = Math.min(h, plazaY - .06);
  if (lx > -46.5 && lx < -33.5 && lz > -62.2 && lz < -47.6 && h > 2.68) h = 2.68;   // [v7] HQ yard + its kerb: the 4 m terrain grid no longer ramps up through the paving
  if (lx < 0.5) { let wsum = 0, ysum = 0, hard = 1e9, hit = false;
    for (let i = 0, j = 0; i < NR; i++, j += 4) { const x0 = RT[j], x1 = RT[j + 1], z0 = RT[j + 2], z1 = RT[j + 3];
      const dx = lx < x0 ? x0 - lx : lx > x1 ? lx - x1 : 0, dz = lz < z0 ? z0 - lz : lz > z1 ? lz - z1 : 0; if (dx > 4 || dz > 4) continue;
      const dd = dx * dx + dz * dz; if (dd > 16) continue;
      const cx = lx < x0 ? x0 : lx > x1 ? x1 : lx, cz = lz < z0 ? z0 : lz > z1 ? z1 : lz; let y = profK(RK[i], RAX[i] ? cx : cz) - .04;
      if (VILLAGE_ROADS[i].name === 'RUM ROW' && x1 > -8) y = rumHillJoin(cx, cz, y + .04) - .04;
      if (dd === 0) { hit = true; if (y < hard) hard = y; continue; }
      const t = Math.sqrt(dd) / 4, w = 1 - t * t * (3 - 2 * t); wsum += w; ysum += y * w; }
    if (hit) h = hard; else if (wsum > 0) { const w = wsum < 1 ? wsum : 1; h = h * (1 - w) + (ysum / wsum) * w; } }
  for (let i = 0, j = 0; i < NL; i++, j += 5) if (lx > LT[j] && lx < LT[j + 1] && lz > LT[j + 2] && lz < LT[j + 3] && h > LT[j + 4]) h = LT[j + 4];
  for (let i = 0, j = 0; i < NA; i++, j += 5) if (lx > AXT[j] && lx < AXT[j + 1] && lz > AXT[j + 2] && lz < AXT[j + 3] && h > AXT[j + 4]) h = AXT[j + 4];
  return h;
}

// Historical Hill Street-compatible metadata. The closed flag distinguishes
// these addresses from businesses with walk-in ground floors.
export const VILLAGE_RENTABLE = (VILLAGE_ON ? VILLAGE_LOTS : []).map((o, i) => o.usa ? null : (() => { const f = LOT_FRAMES[i], y = LOT_FLOORS[i], t = VILLAGE_HALL.wall + .3;
  const a = [f.cx - (f.nz ? f.w : f.d) / 2 + t, f.cz - (f.nz ? f.d : f.w) / 2 + t], b = [f.cx + (f.nz ? f.w : f.d) / 2 - t, f.cz + (f.nz ? f.d : f.w) / 2 - t];
  const ly = Math.atan2(f.nx, f.nz);
  return Object.freeze({ id: 'village_' + o.n, lot: 'V' + o.n, closed: true, lx: f.cx, lz: f.cz, ly, w: f.w, d: f.d, storeys: o.fl, door: { lx: f.door.lx, lz: f.door.lz }, doorY: y,
    doorW: f.doorW, facing: ly, interior: { lx0: a[0], lz0: a[1], lx1: b[0], lz1: b[1], floorY: { atLz0: y + .15, atLz1: y + .15 }, slope: 0 }, sign: 'sign_village_' + o.n, empty: 'door_village_' + o.n, village: true }); })()).filter(Boolean);   // [usa250] #23 remains a walk-in hall
