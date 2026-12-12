// [Emerly] LIVE ROULETTE (BANKSY t2911u/t2912u: "make roulette like Rob Run, the 3D table where everyone can place bets").
// Pure data + maths shared by the panel (js/casino/liveTable.js), the 3D wheel (js/island/liveWheel.js) and tests. The server copy is
// supabase/functions/pvp/roulette.ts (it decides every number and pays every bet; this file only draws and checks the felt).
// European single zero. One shared round for everyone, ~43 s: BETS 20 s -> ROLLING 15 s -> DOLLY 5 s -> REWARD 3 s.
export const ROUND_MS = 43000, BETS_MS = 20000, ROLL_MS = 15000, DOLLY_MS = 5000, REWARD_MS = 3000;
export const SPOT_CAP = 25000, ROUND_CAP = 100000, MIN_CHIP = 10;
export const LIVE_CHIPS = [10, 100, 500, 1000, 5000, 25000];
export const WHEEL = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
export const REDS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
export const colorOf = (n) => (n === 0 ? 'green' : REDS.has(n) ? 'red' : 'black');
export const MINE_COLOR = '#f2f2f7';
export const PLAYER_COLORS = ['#ffcf3f', '#4fc3f7', '#ff7043', '#ba68c8', '#81c784', '#f06292', '#90a4ae', '#ffd180'];

// round clock (server ms)
export function clock(now) {
  const round = Math.floor(now / ROUND_MS), t = now - round * ROUND_MS;
  const phase = t < BETS_MS ? 'bets' : t < BETS_MS + ROLL_MS ? 'rolling' : t < BETS_MS + ROLL_MS + DOLLY_MS ? 'dolly' : 'reward';
  const ends = { bets: BETS_MS, rolling: BETS_MS + ROLL_MS, dolly: BETS_MS + ROLL_MS + DOLLY_MS, reward: ROUND_MS }[phase];
  return { round, t, phase, left: ends - t };
}

// ---- the 157 spots: id -> covered numbers ----
const num = (c, r) => 3 * c + 3 - r;   // felt column c 0..11 (a street), row r 0 top (3,6..36) .. 2 bottom (1,4..34)
function build() {
  const S = new Map(), add = (k, ns) => S.set(k + ns.join('-'), ns.slice());
  for (let n = 0; n <= 36; n++) add('n', [n]);
  for (let c = 0; c < 12; c++) for (let r = 0; r < 3; r++) {
    if (c < 11) add('sp', [num(c, r), num(c + 1, r)].sort((a, b) => a - b));
    if (r < 2) add('sp', [num(c, r + 1), num(c, r)]);
  }
  add('sp', [0, 1]); add('sp', [0, 2]); add('sp', [0, 3]);
  for (let c = 0; c < 12; c++) add('st', [3 * c + 1, 3 * c + 2, 3 * c + 3]);
  add('bk', [0, 1, 2]); add('bk', [0, 2, 3]);
  for (let c = 0; c < 11; c++) for (let r = 0; r < 2; r++) add('co', [num(c, r + 1), num(c, r), num(c + 1, r + 1), num(c + 1, r)].sort((a, b) => a - b));
  add('ff', [0, 1, 2, 3]);
  for (let c = 0; c < 11; c++) add('sl', [1, 2, 3, 4, 5, 6].map(k => 3 * c + k));
  const R = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
  for (let d = 1; d <= 3; d++) S.set('d' + d, R(12 * d - 11, 12 * d));
  for (let k = 1; k <= 3; k++) S.set('c' + k, R(0, 11).map(i => 3 * i + k));
  S.set('red', [...REDS].sort((a, b) => a - b)); S.set('black', R(1, 36).filter(n => !REDS.has(n)));
  S.set('odd', R(1, 36).filter(n => n % 2)); S.set('even', R(1, 36).filter(n => !(n % 2)));
  S.set('low', R(1, 18)); S.set('high', R(19, 36));
  return S;
}
export const SPOTS = build();
export const covers = (id) => SPOTS.get(id) || null;
export const payMult = (id) => { const c = covers(id); return c ? 36 / c.length : 0; };   // total return (35:1 -> 36x, 17:1 -> 18x ... 1:1 -> 2x)
export const payOf = (id, amt, n) => { const c = covers(id); return c && c.includes(n) ? Math.floor(amt * 36 / c.length) : 0; };
export const oddsLabel = (id) => { const c = covers(id); return c ? (36 / c.length - 1) + ':1' : ''; };
const NAMES = { n: 'STRAIGHT', sp: 'SPLIT', st: 'STREET', bk: 'BASKET', co: 'CORNER', ff: 'FIRST FOUR', sl: 'SIX LINE' };
export function spotLabel(id) {
  const m = /^([a-z]+?)(\d[\d-]*)(?![\s\S])/.exec(id); const c = covers(id); if (!c) return '';
  if (/^d\d(?![\s\S])/.test(id)) return ['1ST', '2ND', '3RD'][+id[1] - 1] + ' 12';
  if (/^c\d(?![\s\S])/.test(id)) return 'COLUMN ' + id[1];
  if (!m || !NAMES[m[1]]) return { low: '1-18', high: '19-36' }[id] || id.toUpperCase();
  return m[1] === 'n' ? String(c[0]) : NAMES[m[1]] + ' ' + c.join('-');
}

// felt geometry in cell units: x -1..0 zero, 0..12 the grid, 12..13 the columns; y 0..3 grid, 3..3.6 dozens, 3.6..4.2 even money
export const FELT_W = 14, FELT_H = 4.2, X0 = -1;
const E = 0.26;
export function hitSpot(fx, fy) {
  if (!(fx >= -1 && fx < 13 && fy >= 0 && fy < FELT_H)) return null;
  if (fy >= 3.6) return ['low', 'even', 'red', 'black', 'odd', 'high'][Math.max(0, Math.min(5, Math.floor(fx / 2)))] || null;
  if (fy >= 3.12) return fx < 0 || fx >= 12 ? null : 'd' + (Math.floor(fx / 4) + 1);
  if (fx >= 12) return fy >= 3 ? null : 'c' + (3 - Math.floor(fy));
  if (fx < 0) return fy >= 3 ? null : 'n0';
  const vx = Math.round(fx), vy = Math.round(fy), nearX = Math.abs(fx - vx) < E, nearY = Math.abs(fy - vy) < E && (vy === 1 || vy === 2);
  if (fy >= 2.86) {   // the street line along the bottom edge
    if (nearX && vx === 0) return 'ff0-1-2-3';
    if (nearX && vx > 0 && vx < 12) return 'sl' + [1, 2, 3, 4, 5, 6].map(k => 3 * (vx - 1) + k).join('-');
    const c = Math.min(11, Math.floor(fx)); return 'st' + [3 * c + 1, 3 * c + 2, 3 * c + 3].join('-');
  }
  const c = Math.min(11, Math.floor(fx)), r = Math.min(2, Math.floor(fy));
  if (nearX && vx === 0) return nearY ? (vy === 2 ? 'bk0-1-2' : 'bk0-2-3') : 'sp0-' + num(0, r);
  if (nearX && vx < 12 && nearY) return 'co' + [num(vx - 1, vy), num(vx - 1, vy - 1), num(vx, vy), num(vx, vy - 1)].sort((a, b) => a - b).join('-');
  if (nearX && vx < 12) return 'sp' + [num(vx - 1, r), num(vx, r)].sort((a, b) => a - b).join('-');
  if (nearY) return 'sp' + [num(c, vy), num(c, vy - 1)].join('-');
  return 'n' + num(c, r);
}
// where a spot's chips sit (cell units, same frame as hitSpot)
export function anchorOf(id) {
  const c = covers(id); if (!c) return null;
  const pos = (n) => n === 0 ? [-0.5, 1.5] : [Math.floor((n - 1) / 3) + 0.5, 2.5 - ((n - 1) % 3)];
  if (/^d\d(?![\s\S])/.test(id)) return [4 * +id[1] - 2, 3.36];
  if (/^c\d(?![\s\S])/.test(id)) return [12.5, 3.5 - +id[1]];
  const om = { low: 1, even: 3, red: 5, black: 7, odd: 9, high: 11 }; if (id in om) return [om[id], 3.9];
  if (id.startsWith('st')) return [pos(c[0])[0], 3];
  if (id.startsWith('sl')) return [pos(c[0])[0] + 0.5, 3];
  if (id.startsWith('ff')) return [0, 3];
  if (c.length === 1 && c[0] === 0) return [-0.5, 1.5];
  if (c.includes(0)) { const o = c.filter(n => n); const y = o.reduce((a, n) => a + pos(n)[1], 0) / o.length; return [0, y]; }
  const p = c.map(pos); return [p.reduce((a, q) => a + q[0], 0) / p.length, p.reduce((a, q) => a + q[1], 0) / p.length];
}
// a layout [[spot, amount], ...] -> clean (merged, valid, whole Booty, >= MIN_CHIP each) or null
export function cleanLayout(list) {
  if (!Array.isArray(list) || !list.length || list.length > 160) return null;
  const m = new Map();
  for (const it of list) { if (!Array.isArray(it)) return null; const [s, a] = it, n = Math.floor(Number(a));
    if (typeof s !== 'string' || !SPOTS.has(s) || !Number.isFinite(n) || n < MIN_CHIP || n > SPOT_CAP) return null; m.set(s, (m.get(s) || 0) + n); }
  const out = [...m]; return out.every(([, a]) => a <= SPOT_CAP) ? out : null;
}
export const layoutTotal = (l) => (l || []).reduce((a, [, n]) => a + n, 0);
export const layoutPay = (l, n) => (l || []).reduce((a, [s, amt]) => a + payOf(s, amt, n), 0);

// ---- the 3D table's felt panel in table-local metres (x along the felt, z across, y up): js/island/liveWheel.js draws it, js/casino/liveView.js raycasts onto it ----
export const CW = 0.1214, CH = 0.235, LX0 = -1.49, LZ0 = -0.57, PADM = 0.02, PW = 14 * CW + 2 * PADM, PH = 4.2 * CH + 2 * PADM;
export const FELT_TOP = 0.8775, WHEEL_X = 0.88, PANEL_CX = LX0 - PADM + PW / 2, PANEL_CZ = LZ0 - PADM + PH / 2;
export const toLocal = (fx, fy) => [LX0 + (fx + 1) * CW, LZ0 + fy * CH];
export const fromLocal = (x, z) => [(x - LX0) / CW - 1, (z - LZ0) / CH];

// [v655] chip denominations -> the HUD chip picker colours (js/casino/liveTable.js CHIP_BG)
export const CHIP_COLORS = { 10: '#6b7b8c', 100: '#2e7d32', 500: '#6a1b9a', 1000: '#c62828', 5000: '#1565c0', 25000: '#b8860b' };
export const CHIP_DENOMS = [25000, 5000, 1000, 500, 100, 10];
// an amount -> the chips it is made of, largest first (greedy; anything under 10 is left out)
export function denomSplit(amount) {
  let a = Math.floor(Number(amount) || 0); const out = [];
  for (const d of CHIP_DENOMS) while (a >= d) { out.push(d); a -= d; }
  return out;
}
// visual stack: at most MAXV chips, keeping the mix of denominations (largest first), returns the chips bottom -> top
export function stackChips(denoms, maxV = 12, keepOrder = false) {
  if (keepOrder) { const l = [...denoms]; return l.length > maxV ? l.slice(l.length - maxV) : l; }   // my own chips: in the order I placed them
  const list = [...denoms].sort((a, b) => b - a);
  if (list.length <= maxV) return list;   // largest at the bottom
  return list.slice(0, maxV);
}

// [v658] BANKSY t2929u "Keep bet chips on table till after winner": which round's chips the felt shows, and how far the losers have been swept.
// The chips of round R stay through NO MORE BETS, the roll and the dolly. In the reward phase the losing stacks slide off toward the dealer
// (sweep 0 -> 1), the winning stacks stay; the next betting phase starts with a clean felt. If the server stops listing a round's bets after the
// close, the last list it sent for that round (S.betCache) is used.
export const SWEEP_MS = 1100;
export function feltChips(c, S, settled = true) {
  if (c.phase === 'bets') return { round: c.round, sweep: 0, number: null };
  const number = settled && S.fetchedRound === c.round && S.number != null ? S.number : null;   // [v658] nothing is revealed before the ball settles
  if (c.phase === 'reward' && number != null) { const t0 = BETS_MS + ROLL_MS + DOLLY_MS, u = Math.min(1, Math.max(0, (c.t - t0) / SWEEP_MS)); return { round: c.round, sweep: u * u * (3 - 2 * u), number }; }
  return { round: c.round, sweep: 0, number };
}
export function betsOfRound(S, round) {
  if (S.round === round && Array.isArray(S.bets) && S.bets.length) return S.bets;
  const cached = S.betCache?.get(round); if (cached && cached.length) return cached;
  return S.round === round && Array.isArray(S.bets) ? S.bets : [];
}
