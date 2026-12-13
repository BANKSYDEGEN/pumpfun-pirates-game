// [Emerly] LIVE ROULETTE shared state: the server clock, the round's chips (everyone's), the number once betting closed, the last numbers.
// Used by the panel (js/casino/liveTable.js) and the 3D wheel on the hall's roulette table (js/island/liveWheel.js). Polls the pvp
// function only while the panel is open or the wheel is on screen near you. Server off (old pvp function) = off: the panel says
// "opening soon" and the wheel just idles.
import { clock, BETS_MS, ROLL_MS, ROUND_MS, WHEEL } from './liveRoulette.js';

let caller = null, off = false, offAt = 0, busy = false, lastFetch = 0, panelOpen = false, lastSeen = 0, skew = 0, timer = 0;
const listeners = new Set();
export const S = { state: null, round: -1, number: null, history: [], bets: [], results: [], fetchedRound: -1, settledRound: -1, myRounds: new Set(), meta: null, ver: 0, hover: null, placed: new Map(), pending: new Map(), denoms: new Map(), pendingD: new Map(), betCache: new Map() };   // [v658] betCache: round -> the last non-empty bets list the server sent for it (chips stay on the felt after betting closes)   // [v655] denoms: round -> Map(spot -> [chip values I placed]), pendingD: the unsent batch
export const touch = () => { S.ver++; };
export const isOff = () => off;
export const serverNow = () => Date.now() + skew;
export function setCaller(fn) { if (typeof fn === 'function') caller = fn; ensure(); }
export function setPanel(on) { panelOpen = !!on; ensure(); if (on) refresh(true); }
export function seen() { lastSeen = performance.now(); ensure(); }
export function onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }
const emit = () => { S.ver++; for (const f of listeners) { try { f(S); } catch (e) { console.warn('[liveroulette]', e); } } };

export async function call(action, body = {}) {
  if (!caller) return { ok: false, error: 'offline' };
  let r; try { r = await caller(action, body); } catch (e) { r = null; }
  if (!r) return { ok: false, error: 'offline' };
  if (r.ok !== true && /bad action|unknown action/i.test(String(r.error || ''))) { off = true; offAt = performance.now(); emit(); }
  if (typeof r.now === 'number') skew = r.now - Date.now();
  return r;
}
export async function refresh(force = false) {
  if (busy || !caller || (off && performance.now() - offAt < 60000 && !force)) return;
  busy = true; lastFetch = performance.now();
  try {
    const r = await call('casino_table_state', {});
    if (r && r.ok) { off = false; S.state = r; S.round = r.round; S.number = r.number ?? null; S.history = r.history || []; S.bets = r.bets || [];
      if (S.bets.length) S.betCache.set(r.round, S.bets); for (const k of [...S.betCache.keys()]) if (k < r.round - 1) S.betCache.delete(k);   // [v658]
      if (r.number != null) S.fetchedRound = r.round;
      if (Array.isArray(r.results)) { S.results = r.results; if (r.t >= BETS_MS + ROLL_MS) S.settledRound = r.round; }
      S.meta = typeof r.gold === 'number' ? { gold: r.gold, rev: r.rev ?? null, owner: !!r.owner } : null;
      emit(); }
  } finally { busy = false; }
}
function tick() {
  const active = panelOpen || performance.now() - lastSeen < 2500;
  if (!active || !caller) return;
  const c = clock(serverNow()), since = performance.now() - lastFetch;
  if (c.round !== S.round && since > 1500) return void refresh();
  if (c.phase === 'bets' && since > (panelOpen ? 3000 : 4000)) return void refresh();   // bystanders at the table see the crowd's chips too
  if (c.phase !== 'bets' && S.fetchedRound !== c.round && c.t > BETS_MS + 150 && since > 1200) return void refresh();
  if (panelOpen && S.myRounds.has(c.round) && S.settledRound !== c.round && c.t > BETS_MS + ROLL_MS + 400 && since > 1500) return void refresh();
}
function ensure() {
  if (!timer) timer = setInterval(tick, 500);
  if (!caller && !ensure.p) ensure.p = import('../pvpSave.js').then(m => { if (!caller && typeof m.invApi === 'function') caller = (a, b) => m.invApi(a, b); }).catch(() => {});   // the same signed call as the inventory / casino
}
export function markOff() { if (!caller) { off = true; offAt = performance.now(); emit(); } }

// [v668] the wheel's pose (BANKSY pt2955u: the ball stalled on the rim, dropped, then sped up and hopped). New motion, all from the round clock
// (late joiners see the same moment): the wheel turns one way and slows (as v654); the ball runs the other way round the rim and only ever
// slows down RELATIVE TO THE WHEEL (one smooth power curve, no phases with their own speeds), drifts off the rim and spirals down with no pause,
// makes 1-3 shrinking hops (height only, the angular speed keeps falling) and comes to rest exactly in the server's pocket when its speed reaches 0.
const TAU = Math.PI * 2, POCK = TAU / 37;
export const R_TRACK = 0.52, R_POCK = 0.36, BALL_Y = 0.025;
export const HOPS = { rimEnd: 0.5, spiralEnd: 0.7, settleP: 0.965, maxHops: 3, hopH: 0.028, revs: 10, k: 2.5 };   // fractions of the 15 s roll; revs = laps of the ball relative to the wheel
const ease = (p) => 1 - Math.pow(1 - p, 3);
const sm = (u) => { u = u < 0 ? 0 : u > 1 ? 1 : u; return u * u * (3 - 2 * u); };
const spinEnd = 9 * Math.PI;
const hash01 = (n) => { let x = (n | 0) ^ 0x2545f491; x = Math.imul(x ^ (x >>> 16), 0x45d9f3b); x = Math.imul(x ^ (x >>> 16), 0x45d9f3b); return ((x ^ (x >>> 16)) >>> 0) / 4294967296; };
export const rotorAt = (p) => BETS_MS * 0.00025 + spinEnd * ease(Math.max(0, Math.min(1, p)));
// the ball's angle in the WHEEL's frame: idx * POCK + A (1 - p / settleP)^(k + 1): its speed A (k+1)/settleP (1 - p/settleP)^k only falls, reaching 0 in the pocket
export function ballRel(p, idx, round) { const u = Math.max(0, Math.min(1, p / HOPS.settleP)); return idx * POCK + TAU * (HOPS.revs + hash01(round)) * Math.pow(1 - u, HOPS.k + 1); }
export function hopCount(round) { return 1 + Math.floor(hash01(round * 7 + 3) * HOPS.maxHops); }
// radius (m) + height (m): rim, a smooth spiral down, then the hops (each lower and shorter than the last)
export function ballPath(p, round) {
  let rr = R_TRACK, h = BALL_Y;
  if (p > HOPS.rimEnd) rr = R_TRACK + (R_POCK - R_TRACK) * sm((p - HOPS.rimEnd) / (HOPS.spiralEnd - HOPS.rimEnd));
  const n = hopCount(round), a = HOPS.spiralEnd, b = HOPS.settleP - 0.01;
  if (p > a && p < b) { const ws = [1, 0.6, 0.36].slice(0, n), tot = ws.reduce((x, y) => x + y, 0); let t0 = a;
    for (let k = 0; k < n; k++) { const t1 = t0 + (b - a) * ws[k] / tot; if (p < t1) { const fr = (p - t0) / (t1 - t0), s = Math.sin(Math.PI * fr), H = HOPS.hopH * Math.pow(0.5, k); h += s * H; rr += s * H * 0.35; break; } t0 = t1; } }
  return { rr, h, hops: n };
}
// the settle fraction of the roll: the ball is at rest in its pocket from here on. Reveals wait for it.
export const SETTLE_P = HOPS.settleP;
export function ballSettled(now = serverNow(), number = S.fetchedRound === clock(now).round ? S.number : null) {
  const c = clock(now);
  if (c.phase === 'bets') return false;
  if (c.phase !== 'rolling') return true;   // dolly / reward: the roll is over
  return number != null && (c.t - BETS_MS) / ROLL_MS >= SETTLE_P;
}

export function wheelPose(now = serverNow(), number = S.fetchedRound === clock(now).round ? S.number : null) {
  const c = clock(now);
  if (c.phase === 'bets') { const lastN = S.history[0]; return { rotor: c.t * 0.00025, ball: null, ballR: 0, rr: R_POCK, h: BALL_Y, number: null, lastN }; }
  const p = Math.min(1, (c.t - BETS_MS) / ROLL_MS), rotor = rotorAt(p);
  const idx = number == null ? -1 : WHEEL.indexOf(number);
  if (idx < 0) return { rotor, ball: null, ballR: 1, rr: R_TRACK, h: BALL_Y, number: null };
  const B = ballPath(p, c.round), ball = rotor + ballRel(p, idx, c.round), landed = p >= SETTLE_P;
  return { rotor, ball, ballR: 0.78 + 0.22 * (B.rr - R_POCK) / (R_TRACK - R_POCK), rr: B.rr, h: B.h, number: landed ? number : null, landed, hops: B.hops };
}
