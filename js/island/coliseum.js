// [Timothy v308] BANKSY coli-cliff: south tip lz1=-72 off Fish Market cliff + shell-protect stamp + foundation skirt;
// [v305] rounded-oval / superellipse (p=2.7); MAIN_GATE = vaulted Roman vomitorium gallery. Kill switch: &coliseum=0.
import * as THREE from 'three';
import { buildHall } from './coliseumHall.js';
import { MAIN_GATE_PLOT } from './guildSwitch.js';
import { buildStands } from './coliseumStands.js';
import { buildBowl } from './coliseumBowl.js';
import { arenaFinish } from './coliseumFinish.js';
import { buildCrownStair, crownPlan } from './crownStair.js';
import { M } from './kit.js';
import * as CO from './coast.js';
import { FACADE_LZ, ROW_D, STREET_Y, SLAB, PLAZA_V2 } from './plazaTown.js';

export const COLISEUM_ON = !(typeof location !== 'undefined' && /[?&]coliseum=0(&|$)/.test(location.search));

const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// [v308] south tip pulled to lz -72 (off Fish Market cliff) + stamp never undercuts shell; foundation skirt under outer bays.
// [v305] rounded amphitheatre: mid-width lx 34..88, p>2 blunts the hairpin ends.
export const FOOT = { lx0: 34, lx1: 88, lz0: -200, lz1: -72, y: 9.2, feather: 8, wall: 3.2, walk: 4.5, tiers: 3 };
export const ELL = {
  cx: (FOOT.lx0 + FOOT.lx1) / 2, cz: (FOOT.lz0 + FOOT.lz1) / 2,
  rx: (FOOT.lx1 - FOOT.lx0) / 2, rz: (FOOT.lz1 - FOOT.lz0) / 2, p: 2.7,
};
const { cx: ECX, cz: ECZ, rx: ERX, rz: ERZ, p: EP } = ELL;

// Superellipse |dx/rx|^p + |dz/rz|^p = 1. Parametric sample → arc-length table for uniform bays + true normals.
function _sgnPow(v, e) { return Math.sign(v || 1) * Math.abs(v) ** e; }
export function ellPoint(th, off = 0) {
  const c = Math.cos(th), s = Math.sin(th);
  const lx = ECX + ERX * _sgnPow(c, 2 / EP), lz = ECZ + ERZ * _sgnPow(s, 2 / EP);
  if (!off) return [lx, lz];
  const [nx, nz] = ellNormal(lx, lz);
  return [lx - nx * off, lz - nz * off];
}
export function ellNormal(lx, lz) {
  const dx = lx - ECX, dz = lz - ECZ;
  const nx = EP / ERX * _sgnPow(dx / ERX, EP - 1), nz = EP / ERZ * _sgnPow(dz / ERZ, EP - 1);
  const L = Math.hypot(nx, nz) || 1; return [nx / L, nz / L];
}
export function ellF(lx, lz, inset = 0) {
  const rx = Math.max(0.5, ERX - inset), rz = Math.max(0.5, ERZ - inset);
  return Math.abs((lx - ECX) / rx) ** EP + Math.abs((lz - ECZ) / rz) ** EP;
}
export function ellOutD(lx, lz) {
  const f = ellF(lx, lz); if (f <= 1) return 0;
  const s = f ** (-1 / EP); return Math.hypot((lx - ECX) * (1 - s), (lz - ECZ) * (1 - s));
}
export function ellInside(lx, lz, inset = 0) { return ellF(lx, lz, inset) <= 1; }

const _N = 2048, _PTS = [], _PS = [0];
for (let i = 0; i <= _N; i++) {
  _PTS.push(ellPoint(-Math.PI + i / _N * 2 * Math.PI));
  if (i) _PS.push(_PS[i - 1] + Math.hypot(_PTS[i][0] - _PTS[i - 1][0], _PTS[i][1] - _PTS[i - 1][1]));
}
export const CONTOUR_LEN = _PS[_N];
export function contourAt(s, off = 0) {
  s = ((s % CONTOUR_LEN) + CONTOUR_LEN) % CONTOUR_LEN;
  let i = 1; while (i < _PS.length - 1 && _PS[i] < s) i++;
  const t = (s - _PS[i - 1]) / (_PS[i] - _PS[i - 1] || 1);
  const lx = _PTS[i - 1][0] + (_PTS[i][0] - _PTS[i - 1][0]) * t;
  const lz = _PTS[i - 1][1] + (_PTS[i][1] - _PTS[i - 1][1]) * t;
  const tx = _PTS[i][0] - _PTS[i - 1][0], tz = _PTS[i][1] - _PTS[i - 1][1];
  const [nx, nz] = ellNormal(lx, lz);
  const yaw = Math.atan2(-tz, tx);
  return { lx: lx - nx * off, lz: lz - nz * off, nx, nz, yaw, s };
}
export function contourNearest(lx, lz) {
  let best = 0, bd = Infinity;
  for (let i = 0; i < _N; i++) { const d = Math.hypot(_PTS[i][0] - lx, _PTS[i][1] - lz); if (d < bd) { bd = d; best = i; } }
  return contourAt(_PS[best]);
}
// Exact arc-length sub-segment (for gate cutout remnants that aren't a full bay).
function baySegRange(s0, s1, off = 0, i = -1) {
  const smid = (s0 + s1) / 2;
  const a = contourAt(s0, off), b = contourAt(s1, off), m = contourAt(smid, off);
  const [x0, z0] = CO.t2w(a.lx, a.lz), [x1, z1] = CO.t2w(b.lx, b.lz), [xm, zm] = CO.t2w(m.lx, m.lz);
  const [wx1, wz1] = CO.t2w(m.lx + m.nx, m.lz + m.nz);
  const nx = wx1 - xm, nz = wz1 - zm, nL = Math.hypot(nx, nz) || 1;
  return { i, s0, s1, smid, lx0: a.lx, lz0: a.lz, lx1: b.lx, lz1: b.lz, lxm: m.lx, lzm: m.lz,
    x0, z0, x1, z1, xm, zm, nx: nx / nL, nz: nz / nL, span: Math.hypot(x1 - x0, z1 - z0), yaw: Math.atan2(-(z1 - z0), x1 - x0) };
}
// Subtract a circular arc cutout [gS-hw, gS+hw] (mod CONTOUR_LEN) from [s0,s1]; return remaining [sa,sb] pieces.
function subtractArc(s0, s1, gS, hw) {
  const L = CONTOUR_LEN;
  const norm = (s) => ((s % L) + L) % L;
  // Lift cutout into a window that overlaps [s0,s1] (unwrap by ±L)
  const pieces = [];
  for (const k of [-1, 0, 1]) {
    const c0 = gS - hw + k * L, c1 = gS + hw + k * L;
    const a = Math.max(s0, c0), b = Math.min(s1, c1);
    if (a < b) pieces.push([a, b]);
  }
  if (!pieces.length) return [[s0, s1]];
  pieces.sort((u, v) => u[0] - v[0]);
  const out = []; let cur = s0;
  for (const [a, b] of pieces) {
    if (a > cur + 1e-6) out.push([cur, a]);
    cur = Math.max(cur, b);
  }
  if (s1 > cur + 1e-6) out.push([cur, s1]);
  return out;
}

// Main entrance (remove stall_red/blue): between #36/#37 on east Hill Street
export const MAIN_GATE = (() => {
  let best = 0, bd = Infinity;
  for (let i = 0; i < _N; i++) { if (_PTS[i][0] > 55) continue; const d = Math.abs(_PTS[i][1] - MAIN_GATE_PLOT.lz); if (d < bd) { bd = d; best = i; } }
  return { ...MAIN_GATE_PLOT, shellLx: +_PTS[best][0].toFixed(2) };
})();
// Back exit → fountain plaza. CASTLE_* names retained.
export const CASTLE_GATE = (() => { const c = contourNearest(41, -185); return { lx: +c.lx.toFixed(2), lz: +c.lz.toFixed(2), w: 7, n: [c.nx, c.nz] }; })();
export const CASTLE_JOIN = { lx: 12, lz: -206, y: 20.1 };
export const CASTLE_RAMP_HW = 2.4;
export const CASTLE_STAIR = crownPlan(CASTLE_GATE, CASTLE_JOIN, FOOT.y, CASTLE_RAMP_HW);
// These exact v865 cheek obstacle IDs were retired with the old stair.
// Ignore orphaned owner moves rather than respawning invisible old walls.
const RETIRED_STAIR_BOX_IDS = new Set([
  'ob_b_-3d8_-gw', 'ob_b_-3dc_-gu', 'ob_b_-3di_-gr', 'ob_b_-3dn_-go',
  'ob_b_-3dr_-gm', 'ob_b_-3dw_-gj', 'ob_b_-3dw_-i8', 'ob_b_-3e0_-gg',
  'ob_b_-3e0_-i6', 'ob_b_-3e5_-gc', 'ob_b_-3e6_-i3', 'ob_b_-3ea_-g8',
  'ob_b_-3ed_-hz', 'ob_b_-3ef_-g4', 'ob_b_-3ek_-g0', 'ob_b_-3ek_-hw',
  'ob_b_-3ep_-fw', 'ob_b_-3eq_-hr', 'ob_b_-3eu_-fs', 'ob_b_-3ex_-hn',
  'ob_b_-3ez_-fo', 'ob_b_-3f2_-hi', 'ob_b_-3f4_-fk', 'ob_b_-3f7_-he',
  'ob_b_-3f9_-fg', 'ob_b_-3fc_-ha', 'ob_b_-3fe_-fc', 'ob_b_-3fi_-h6',
  'ob_b_-3fj_-f8', 'ob_b_-3fn_-h2', 'ob_b_-3fo_-f3', 'ob_b_-3fs_-gy',
  'ob_b_-3ft_-ez', 'ob_b_-3fx_-gu', 'ob_b_-3fz_-ev', 'ob_b_-3g2_-gq',
  'ob_b_-3g4_-er', 'ob_b_-3g7_-gm', 'ob_b_-3g9_-en', 'ob_b_-3gc_-gi',
  'ob_b_-3gd_-ej', 'ob_b_-3gh_-ge', 'ob_b_-3gi_-ef', 'ob_b_-3gm_-ga',
  'ob_b_-3gn_-eb', 'ob_b_-3gr_-g6', 'ob_b_-3gs_-e7', 'ob_b_-3gw_-g2',
  'ob_b_-3gx_-e3', 'ob_b_-3h1_-dz', 'ob_b_-3h1_-fx', 'ob_b_-3h6_-du',
  'ob_b_-3h7_-ft', 'ob_b_-3hb_-dq', 'ob_b_-3hc_-fp', 'ob_b_-3hg_-dm',
  'ob_b_-3hh_-fl', 'ob_b_-3hl_-di', 'ob_b_-3hm_-fg', 'ob_b_-3hq_-dd',
  'ob_b_-3hr_-fc', 'ob_b_-3hw_-f8', 'ob_b_-3i1_-f3', 'ob_b_-3i6_-ez',
  'ob_b_-3ib_-ev', 'ob_b_-3ig_-eq', 'ob_b_-3il_-em', 'ob_b_-3ip_-ei',
]);
export const retiredStairBoxId = id => COLISEUM_ON && RETIRED_STAIR_BOX_IDS.has(id);
const {path: rounded, ps: PS} = CASTLE_STAIR;
export function castleAt(s) { s = Math.max(0, Math.min(CASTLE_STAIR.length, s)); let i = 1; while (i < PS.length - 1 && PS[i] < s) i++;
  const t = (s - PS[i - 1]) / (PS[i] - PS[i - 1]); return rounded[i - 1].map((v, j) => v + (rounded[i][j] - v) * t); }
export const castleY = CASTLE_STAIR.yAt;
export function castleSample(lx, lz) { let d = Infinity, s = 0; for (let i = 1; i < rounded.length; i++) {
  const a = rounded[i - 1], b = rounded[i], dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((lx - a[0]) * dx + (lz - a[1]) * dz) / (dx * dx + dz * dz)));
  const dd = Math.hypot(lx - a[0] - dx * t, lz - a[1] - dz * t); if (dd < d) { d = dd; s = PS[i - 1] + (PS[i] - PS[i - 1]) * t; }
} return { d, s, y: castleY(s) }; }
export const inMainAlley = (lx, lz, pad = 0) => COLISEUM_ON && lx > MAIN_GATE.lx - 2 - pad && lx < MAIN_GATE.lx + MAIN_GATE.d + pad && Math.abs(lz - MAIN_GATE.lz) < MAIN_GATE.w / 2 + pad;
export function mainY(lx, lz) {
  const t = sm(MAIN_GATE.lx, MAIN_GATE.shellLx, lx), street = 3 + Math.max(0, -lz - 50) * 0.11;
  return street + (FOOT.y - street) * t;
}
// Cannon Hill / Cliff Battery exit (seaward-east) on the rounded shell at lz -120
export const BATTERY_GATE = (() => {
  let best = null, bd = Infinity;
  for (let i = 0; i < _N; i++) { if (_PTS[i][0] < 70) continue; const d = Math.abs(_PTS[i][1] + 120); if (d < bd) { bd = d; best = i; } }
  const c = contourAt(_PS[best]); return { lx: +c.lx.toFixed(2), lz: +c.lz.toFixed(2), w: 4.5, n: [c.nx, c.nz] };
})();
// Fish-market plaza approach: SE gate on the rounded shell, approach corridor east of FISH MARKET unchanged.
export const FISH_GATE = (() => {
  let best = null, bs = -Infinity;
  for (let i = 0; i < _N; i++) {
    const [lx, lz] = _PTS[i]; if (lx < 72 || lz <= FOOT.lz1 - 14 || lz >= FOOT.lz1 - 1.5) continue;
    const [nx, nz] = ellNormal(lx, lz); const toA = [95.5 - lx, -41.2 - lz], al = Math.hypot(...toA) || 1;
    const align = (nx * toA[0] + nz * toA[1]) / al; if (align > bs) { bs = align; best = i; }
  }
  const c = contourAt(_PS[best]); return { lx: c.lx, lz: c.lz, w: 7.2, n: [c.nx, c.nz], plazaY: STREET_Y };
})();
export const FISH_HW = 3.6;
const FG_OUT = 1.6, FG_IN = 8;
const FP = [[95.8, -41.2], [FISH_GATE.lx + FISH_GATE.n[0] * 13, FISH_GATE.lz + FISH_GATE.n[1] * 13], [FISH_GATE.lx + FISH_GATE.n[0] * FG_OUT, FISH_GATE.lz + FISH_GATE.n[1] * FG_OUT], [FISH_GATE.lx - FISH_GATE.n[0] * FG_IN, FISH_GATE.lz - FISH_GATE.n[1] * FG_IN]];
function roundPath(CPs, rmax) { const out = [CPs[0]];
  for (let i = 1; i < CPs.length - 1; i++) { const a = CPs[i - 1], b = CPs[i], c = CPs[i + 1], la = Math.hypot(a[0] - b[0], a[1] - b[1]), lc = Math.hypot(c[0] - b[0], c[1] - b[1]);
    const r = Math.min(rmax, la / 3, lc / 3), u = b.map((v, j) => v + (a[j] - v) * r / la), v = b.map((x, j) => x + (c[j] - x) * r / lc);
    out.push(u); for (let j = 1; j <= 12; j++) { const t = j / 12; out.push(u.map((x, k) => (1 - t) ** 2 * x + 2 * (1 - t) * t * b[k] + t * t * v[k])); } }
  out.push(CPs.at(-1)); const ps = [0]; for (let i = 1; i < out.length; i++) ps.push(ps[i - 1] + Math.hypot(out[i][0] - out[i - 1][0], out[i][1] - out[i - 1][1])); return { path: out, ps, length: ps.at(-1) }; }
export const FISH_STAIR = roundPath(FP, 6);
FISH_STAIR.sTop = FISH_STAIR.length - (FG_IN + FG_OUT) - 0.4;
FISH_STAIR.sShell = FISH_STAIR.length - (FG_IN + FG_OUT);
export function fishAt(s) { const P = FISH_STAIR.path, PS = FISH_STAIR.ps; s = Math.max(0, Math.min(FISH_STAIR.length, s)); let i = 1; while (i < PS.length - 1 && PS[i] < s) i++;
  const t = (s - PS[i - 1]) / (PS[i] - PS[i - 1]); return P[i - 1].map((v, j) => v + (P[i][j] - v) * t); }
export const fishY = (s) => STREET_Y + (FOOT.y - STREET_Y) * Math.max(0, Math.min(1, (s - 1.5) / (FISH_STAIR.sTop - 1.5)));
export function fishSample(lx, lz) { const P = FISH_STAIR.path, PS = FISH_STAIR.ps; let d = Infinity, s = 0;
  for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((lx - a[0]) * dx + (lz - a[1]) * dz) / (dx * dx + dz * dz)));
    const dd = Math.hypot(lx - a[0] - dx * t, lz - a[1] - dz * t); if (dd < d) { d = dd; s = PS[i - 1] + (PS[i] - PS[i - 1]) * t; } }
  return { d, s, y: fishY(s) }; }
const FISH_PTS = []; { for (let s = 0; s <= FISH_STAIR.length; s += 0.5) FISH_PTS.push([...fishAt(s), s]); }
function fishLowY(lx, lz, r) { for (const [x, z, s] of FISH_PTS) if (Math.hypot(lx - x, lz - z) < r) return fishY(s); return null; }
const nearFish = (lx, lz) => lx > 62 && lx < 112 && lz > -84 && lz < -30;
export function pave(lx, lz) { if (!COLISEUM_ON || !nearFish(lx, lz)) return 0; const f = fishSample(lx, lz); if (f.s > FISH_STAIR.sShell) return 0; return 1 - sm(FISH_HW + 1.5, FISH_HW + 3.5, f.d); }

export const NEW_STORES = [
  { id: 'coli_store_45', n: 45, lx: -10.0, lz: -56.5, w: 16, d: 21, storeys: 1, maxRoof: 2.8, yaw: Math.PI / 2, label: 'EMPTY SHOP' },
  { id: 'coli_store_46', n: 46, lx: 22.0, lz: -56.5, w: 16, d: 21, storeys: 2, maxRoof: 0, yaw: -Math.PI / 2, label: 'EMPTY SHOP' },
];
export const COLI_STORES_ON = typeof location !== 'undefined' && /[?&]colirent=1(&|$)/.test(location.search || '');
export const BOARD_POIS = CO.PLAZA_POIS.filter(q => q.id === 'arena');

// Most terrain and foliage samples are nowhere near the stair. Its whole
// swept path fits in the control-point bounds expanded by the stamp radius.
const stairReach = CASTLE_RAMP_HW + 3.2;
const stairXs = rounded.map(p => p[0]), stairZs = rounded.map(p => p[1]);
const stairMinX = Math.min(...stairXs) - stairReach, stairMaxX = Math.max(...stairXs) + stairReach;
const stairMinZ = Math.min(...stairZs) - stairReach, stairMaxZ = Math.max(...stairZs) + stairReach;
const nearStair = (lx, lz) => lx >= stairMinX && lx <= stairMaxX && lz >= stairMinZ && lz <= stairMaxZ &&
  castleSample(lx, lz).d < stairReach;
export const near = (lx, lz) => COLISEUM_ON && (nearFish(lx, lz) || (lx > FOOT.lx0 - 12 && lx < FOOT.lx1 + 8 && lz > FOOT.lz0 - 12 && lz < FOOT.lz1 + 8) || inMainAlley(lx, lz, 3) || nearStair(lx, lz));

export function inFoot(lx, lz, pad = 0) { return ellInside(lx, lz, pad); }

export function stamp(lx, lz, h) {
  if (!near(lx, lz)) return { h, d: 99 };
  const d = ellOutD(lx, lz);
  // Flatten interior + 3.6 m shell shoulder to FOOT.y (cuts west hillside down AND supports south cliff bays across G=4 grid).
  if (d <= 3.6) h = FOOT.y;
  else if (d < 8.5) {
    const w = 1 - sm(3.6, 8.5, d);
    h = h * (1 - w) + FOOT.y * w;
  }
  const dg = Math.hypot(Math.max(MAIN_GATE.lx - lx, 0, lx - MAIN_GATE.lx - MAIN_GATE.d), Math.max(Math.abs(lz - MAIN_GATE.lz) - MAIN_GATE.w / 2, 0));
  const ramp = castleSample(lx, lz), rd = ramp.d;
  // [v307] plaza / fish cuts must never carve a cliff under the outer shell (d < 3.6), except inside the FISH_STAIR corridor itself.
  let fd = 99, onFishRamp = false;
  if (nearFish(lx, lz)) {
    const f = fishSample(lx, lz); fd = f.d;
    onFishRamp = f.d < FISH_HW + 0.4 && f.s < FISH_STAIR.sShell + 1;
    if (f.d < FISH_HW + 8.5 && f.s < FISH_STAIR.sShell + 1 && (d >= 3.6 || onFishRamp)) {
      const w = 1 - sm(FISH_HW + 4.5, FISH_HW + 8.5, f.d), ty = Math.min(f.y, fishLowY(lx, lz, FISH_HW + 6) ?? f.y) - 0.12;
      h = h * (1 - w) + (lx < 93 && lz > -46 ? Math.min(h, ty) : ty) * w;
    }
  }
  if (PLAZA_V2 && d >= 3.6 && lx > SLAB.lx0 - 4 && lx < SLAB.lx1 + 4 && lz > FACADE_LZ - ROW_D - 6) {
    const keep = sm(FACADE_LZ - ROW_D - 6, FACADE_LZ - ROW_D - 2, lz);
    h += (Math.min(h, STREET_Y - 0.14) - h) * keep;
  }
  // Gate ramps after plaza/fish so they win cleanly in their openings.
  if (dg < 2) { const w = 1 - sm(0, 2, dg); h = h * (1 - w) + mainY(lx, lz) * w; }
  // Leave room for the slope of each four-metre terrain cell under the
  // steps, keeping the arena floor level and the apron with its own deck.
  if (rd < CASTLE_RAMP_HW + 3.2 && ramp.s < CASTLE_STAIR.crest + 4) {
    const w = 1 - sm(CASTLE_RAMP_HW + 1.25, CASTLE_RAMP_HW + 3.2, rd);
    // The two uphill grid vertices of the level threshold also
    // support part of the first flight. Keep both at the gate datum.
    const bed = FOOT.y + Math.max(0,ramp.y-FOOT.y-1.12) * sm(6.45,9,ramp.s);
    h += (bed - h) * w;
  }
  return { h, d: Math.min(d, dg, rd, fd + 4) };
}

export function clearAt(lx, lz) {
  if (COLISEUM_ON) {
    // Keep the usable width of the Cannon Hill gate clear beyond the shell's
    // generic foliage cutoff. Terrain, generated trees beside the opening,
    // and the wall/arch collider footprints retain their original shapes.
    const g = BATTERY_GATE, x = lx - g.lx, z = lz - g.lz;
    const ahead = x * g.n[0] + z * g.n[1], across = x * g.n[1] - z * g.n[0];
    if (ahead >= 0 && ahead <= 8.25 && Math.abs(across) <= g.w / 2) return 1;
  }
  if (!near(lx, lz)) return 0;
  if (inMainAlley(lx, lz, 2) || castleSample(lx, lz).d < CASTLE_RAMP_HW + 2 || ellOutD(lx, lz) < 6) return 1;
  if (nearFish(lx, lz) && fishSample(lx, lz).d < FISH_HW + 8) return 1;
  if (Math.hypot(lx - MAIN_GATE.lx, lz - MAIN_GATE.lz) < MAIN_GATE.w + 2) return 1;
  for (const s of NEW_STORES) {
    if (Math.abs(lx - s.lx) < s.d / 2 + 2 && Math.abs(lz - s.lz) < s.w / 2 + 2) return 1;
  }
  return 0;
}

// Crew blocks are reserved by player slot from the existing lower terraces, not free-standing in walkways.
// Shared with seated actor placement: positions and yaw are in foot space; y is the actual seat surface.
const CREW_TERRACE_OFF = 3.36, CREW_SEAT_Y = FOOT.y + 1.78;
export const COLISEUM_RING = Object.freeze({ lx: ECX, lz: ECZ, rx: 14.8, rz: 41, y: FOOT.y });
const CREW_BLOCKS = [-138, -156, -101, -171].flatMap(lz => [-1, 1].map(side => {
  const z = (lz - ECZ) / ERZ;
  const a = Math.asin(_sgnPow(z, EP / 2)), th = side > 0 ? a : Math.PI - a;
  const point = ellPoint(th), mid = contourNearest(...point);
  return { s: mid.s, side };
}));
const [RING_X, RING_Z] = CO.t2w(COLISEUM_RING.lx, COLISEUM_RING.lz);
export const COLISEUM_CREW_SEATS = Object.freeze(CREW_BLOCKS.flatMap(({ s }, slot) =>
  [-1.26, 0, 1.26].map((offset, crew) => {
    const t = contourAt(s + offset, CREW_TERRACE_OFF), [x, z] = CO.t2w(t.lx, t.lz);
    return Object.freeze({ x, y: CREW_SEAT_Y, z, yaw: Math.atan2(RING_X - x, RING_Z - z), slot, crew });
  })
));

export function buildArt(o) {
  if (!COLISEUM_ON) return;
  const { k, W, box, cyl, T, H, addBox, addCirc, torchPost, addDeck, F, C } = o;
  const ST=0xc4b8a2, ST_L=0xd3c8b3, ST_D=0x8f8474, COB=0xc9a090, CRIM=0x932519, IRON=0x352f29;
  const DS=11, CB=10, y0=FOOT.y, wt=1.85, Y0W=CO.t2wYaw(0);
  // Worn flag patches now come from the limestone and sand atlas. SA = 8 is the shared sand layer.
  const kit = arenaFinish(o);
  const GATE_CUTS = [MAIN_GATE,CASTLE_GATE,BATTERY_GATE,FISH_GATE].map(g => ({
    g, s:contourNearest(g.shellLx ?? g.lx,g.lz).s,
    shellHW:g===MAIN_GATE?g.opening/2+2.06:g.w/2+1.65,
  }));
  const site={FOOT,ELL,contourAt,contourNearest,CONTOUR_LEN,GATE_CUTS,COLISEUM_CREW_SEATS,CREW_BLOCKS,
    COLISEUM_RING,MAIN_GATE,mainY,baySegRange,subtractArc};
  kit.part('gallery',()=>buildHall(kit,site));
  kit.part('stands',()=>buildStands(kit,site));
  kit.part('bowl',()=>buildBowl(kit,site));
  const prior=k.pn, fishStart=k.pieces?.length;
  k.pn+=1917;
  // Fish-market grand approach
  { const FS = FISH_STAIR, L = FS.sShell, hw = FISH_HW, path = FS.path.map(p => T(...p)), xs = path.map(p => p[0]), zs = path.map(p => p[1]);
    addDeck?.({ id: 'coli_fish', path, ps: FS.ps, hw, yAt: fishY, bb: [Math.min(...xs) - hw, Math.max(...xs) + hw, Math.min(...zs) - hw, Math.max(...zs) + hw] });
    const frame = (s) => { const a = fishAt(s - 0.05), b = fishAt(s + 0.05), l = Math.hypot(b[0] - a[0], b[1] - a[1]); return { p: fishAt(s), dx: (b[0] - a[0]) / l, dz: (b[1] - a[1]) / l }; };
    // Cut consecutive courses on the same section planes. Straight overlapping
    // boxes used to open at the outside of bends and flash on the inside.
    const point = (s,u,lift) => {
      const {p,dx,dz}=frame(s), [x,z]=T(p[0]-dz*u,p[1]+dx*u);
      return [x,fishY(s)+lift,z];
    };
    function course(a,b,u,v,lift,thickness,color,material) {
      const verts=[];
      const A=point(a,u,lift), B=point(a,v,lift), C=point(b,v,lift), D=point(b,u,lift);
      const face=(p,q,r,s)=>verts.push(...p,...q,...r,...p,...r,...s);
      face(A,B,C,D);
      if (thickness) {
        const down=([x,y,z])=>[x,y-thickness,z];
        face(A,D,down(D),down(A));face(C,B,down(B),down(C));
      }
      const g=new THREE.BufferGeometry();
      g.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));
      g.computeVertexNormals(); W(k,g,color,material,M(),false);
    }
    for (let a=0;a<FS.length-.01;a+=.6) {
      const b=Math.min(FS.length,a+.6), i=Math.round(a/.6);
      course(a,b,-hw-.1,hw+.1,.014,.31,[0xbfb39e,0xc9bfae,0xc4b8a2,0xc4b6a0][i%4],CB);
      if(i%4===0)course(a+.015,Math.min(b,a+.135),-hw,hw,.026,0,0x807769,DS);
    }
    k.detail('coliseum_fish_inlay',()=>{
      for(let a=0;a<FS.length-.08;a+=1.2) for(const side of [-1,1]){
        const x=side*(hw-.55), b=Math.min(FS.length,a+1.18);
        course(a+.02,b,x-.30,x+.30,.033,0,ST_L,DS);
        const y=x-side*.4;
        course(a+.02,b,y-.065,y+.065,.034,0,0x475452,DS);
      }
    });
    for (let a = 1.4; a < L - 0.3; a += 0.7) { const b = Math.min(L - 0.3, a + 0.7), m = frame((a + b) / 2), [ax, az] = T(...fishAt(a)), [bx, bz] = T(...fishAt(b)), len = Math.hypot(bx - ax, bz - az), yaw = Math.atan2(-(bz - az), bx - ax), y = fishY((a + b) / 2);
      for (const sd of [-1, 1]) { const ox = -m.dz * sd, oz = m.dx * sd, [x, z] = T(m.p[0] + ox * (hw + 0.35), m.p[1] + oz * (hw + 0.35)), [gx, gz] = T(m.p[0] + ox * (hw + 7), m.p[1] + oz * (hw + 7));
        const top = Math.max(y + 1.05, Math.min(H(gx, gz) + 0.35, y + 4.5)), bot = Math.min(y, H(x, z)) - 0.6;
        W(k, box(len + 0.06, top - bot, 0.6), ST, DS, M(x, (top + bot) / 2, z, yaw), false);
        W(k, box(len + 0.1, 0.16, 0.78), ST_L, DS, M(x, top + 0.08, z, yaw), false); addBox(x, z, len + 0.03, 0.6, yaw); } }
    { const m = frame(0.4), pyaw = CO.t2wYaw(Math.atan2(-m.dz, m.dx)); for (const sd of [-1, 1]) { const lx = m.p[0] - m.dz * sd * (hw + 1.25), lz = m.p[1] + m.dx * sd * (hw + 1.25), [x, z] = T(lx, lz), y = STREET_Y;
        W(k, box(1.5, 4.2, 1.5), ST, DS, M(x, y + 2.1, z, pyaw)); W(k, box(1.8, 0.35, 1.8), ST_D, DS, M(x, y + 4.35, z, pyaw), false);
        W(k, box(1.2, 0.7, 1.2), ST_L, DS, M(x, y + 4.85, z, pyaw), false); torchPost?.(k, F, x, y + 5.2, z); addBox(x, z, 1.5, 1.5, pyaw); } }
    { const g = FISH_GATE, c = contourNearest(g.lx, g.lz), yaw = CO.t2wYaw(c.yaw), ca = Math.cos(c.yaw), sa = Math.sin(c.yaw), [nx, nz] = g.n;
      for (const sd of [-1, 1]) {
        const [bx, bz] = T(g.lx + nx * (wt / 2 + 0.55) + ca * sd * (g.w / 2 + 0.9), g.lz + nz * (wt / 2 + 0.55) - sa * sd * (g.w / 2 + 0.9));
        W(k, box(1.3, 4.6, 0.08), CRIM, 12, M(bx, y0 + 6.6, bz, yaw), false); W(k, box(1.4, 0.2, 0.2), IRON, 2, M(bx, y0 + 8.95, bz, yaw), false);
      } }
  }

  // The two surviving fish stair torches identify which historic kit generated
  // the saved piece numbers. Reserve precisely the old span for later buildings.
  const fallback = k.pn - prior - 1917 > 328;
  if (fallback && fishStart != null) {
    for (let i=fishStart; i<k.pieces.length; i++) {
      const piece=k.pieces[i];
      if (/^p[0-9]+$/.test(piece.key)) piece.key='p'+(Number(piece.key.slice(1))+32);
    }
  }
  k.pn = prior + (fallback ? 2622 : 2576);

  // Keep all later Build Mode piece keys stable. The retired approach
  // consumed two landings, 65 treads and 34 pairs of cheek segments.
  if(!o.low&&k.visualSection)k.visualSection('crown_stair',()=>k.detail('coli_castle_stair',()=>buildCrownStair(o,CASTLE_STAIR)));
    else k.detail('coli_castle_stair', () => buildCrownStair(o, CASTLE_STAIR));
  k.pn += 2 + 65 + 2 * 34;
  kit.attach();

  for (const s of COLI_STORES_ON ? NEW_STORES : []) {
    if (o.squadOverlap && o.squadOverlap(s.lx - s.d / 2, s.lx + s.d / 2, s.lz - s.w / 2, s.lz + s.w / 2)) continue;   // [Timothy v312] #46 vs the widened Squad Hall
    { const f = s.yaw > 0 ? 1 : -1, clx = s.lx + f * (s.d / 2 - 7), [rx, rz] = T(clx, s.lz);
      if (o.rentLot && o.rentLot({ id: s.id, x: rx, y: H(rx, rz), wz: rz, yaw: CO.t2wYaw(s.yaw), addBox, addCirc })) continue; }
    const [x, z] = T(s.lx, s.lz), y = H(x, z), yaw = CO.t2wYaw(s.yaw);
    const h = s.storeys === 1 ? Math.min(2.75, s.maxRoof || 2.8) : 6.2;
    W(k, box(s.w, h - 0.3, s.d), ST, DS, M(x, y + (h - 0.3) / 2, z, yaw));
    W(k, box(s.w + 0.5, 0.3, s.d + 0.5), ST_D, DS, M(x, y + h - 0.15, z, yaw), false);
    W(k, box(s.w + 0.2, 0.5, s.d + 0.2), ST_D, DS, M(x, y + 0.25, z, yaw), false);
    addBox(x, z, s.w + 0.4, s.d + 0.4, yaw);
  }
}
