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

// [v658] the wheel's pose: the ORIGINAL v654 motion (BANKSY: "original way was the best"), plus a brief pocket bounce at the end.
// Wheel and ball as in v654 (ball opposite... see below), both only slowing down after launch. From DROP_P of the 15 s roll the ball
// leaves the track, falls inward and makes 1-3 short hops across nearby pockets (decreasing height, never laps), then settles in the
// server's pocket. The drop point is chosen so the target pocket is within those few hops; the wheel is never adjusted.
// Everything is a function of the round clock, so late joiners see the right moment.
const TAU = Math.PI * 2, POCK = TAU / 37;
export const R_TRACK = 0.52, R_POCK = 0.36, BALL_Y = 0.025;
export const HOPS = { dropP: 0.80, settleP: 0.965, maxHops: 3, hopH: 0.03, bounce: 0.6 };   // bounce: how much of each hop's share the ball skips back (0 = glide)   // easy tuning: drop time, settle time (fractions of the roll), hops, hop height (m)
const ease = (p) => 1 - Math.pow(1 - p, 3);
const sm = (u) => { u = u < 0 ? 0 : u > 1 ? 1 : u; return u * u * (3 - 2 * u); };
const spinEnd = 9 * Math.PI;
const base654 = (p) => { const e = ease(p); return { rotor: BETS_MS * 0.00025 + spinEnd * e, ball: null, e }; };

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
  const p = Math.min(1, (c.t - BETS_MS) / ROLL_MS), e = ease(p), rotor = BETS_MS * 0.00025 + spinEnd * e;
  const rrOf = (bR) => 0.36 + (0.52 - 0.36) * Math.max(0, Math.min(1, (bR - 0.78) / 0.22));
  if (number == null) { const bR = p < 0.7 ? 1 : p < 0.88 ? 1 - (p - 0.7) / 0.18 * 0.22 : 0.78; return { rotor, ball: null, ballR: 1, rr: rrOf(1), h: BALL_Y, number: null }; }
  const idx = WHEEL.indexOf(number), endRotor = BETS_MS * 0.00025 + spinEnd, target = endRotor + idx * POCK;
  const ball654 = (pp) => { const ee = ease(pp); return target - 20 * Math.PI * (1 - ee) * (1 - ee); };
  const rad654 = (pp) => (pp < 0.7 ? 1 : pp < 0.88 ? 1 - (pp - 0.7) / 0.18 * 0.22 : 0.78);
  if (p < HOPS.dropP) { const bR = rad654(p); return { rotor, ball: ball654(p), ballR: bR, rr: rrOf(bR), h: BALL_Y, number: null }; }
  // ending: pocket bounce
  const rotorDrop = BETS_MS * 0.00025 + spinEnd * ease(HOPS.dropP), bDrop = ball654(HOPS.dropP);
  const relDrop = (bDrop - rotorDrop) - idx * POCK;   // radians from the target pocket, in the wheel frame (the ball's remaining travel)
  const u = Math.min(1, (p - HOPS.dropP) / (HOPS.settleP - HOPS.dropP));
  const n = Math.max(1, Math.min(HOPS.maxHops, Math.ceil(Math.abs(relDrop / POCK) / 0.9)));
  // radial: from the drop radius to the pocket radius, eased
  const rDrop = rad654(HOPS.dropP), bR = rDrop + (0.78 - rDrop) * sm(Math.min(1, u * 1.6));
  // angle in the wheel frame: starts at relDrop and eases to 0 (monotonic, so the ball keeps slowing and never reverses)
  // hops: the ball advances toward the target in n hops; within each hop it moves forward, then skips a little back
  const f = u * n, k = Math.min(n - 1, Math.floor(f)), fr = f - k;
  const eio = (x) => x * x * (3 - 2 * x);
  const done = u >= 1 ? n : k + eio(fr) * (1 + HOPS.bounce) - HOPS.bounce * eio(Math.max(0, (fr - 0.55) / 0.45));
  const rel = relDrop * (1 - done / n);
  // hops: n arcs, decreasing height, between the drop and the settle
  let h = BALL_Y;
  if (u < 1) { const f = u * n, k = Math.floor(f), fr = f - k; h += Math.sin(Math.PI * fr) * HOPS.hopH * Math.pow(0.55, k) * (k === 0 ? 1 : 1); }
  const ball = rotor + idx * POCK + rel;
  const landed = u >= 1;
  return { rotor, ball, ballR: bR, rr: rrOf(bR), h, number: landed ? number : null, landed, hops: n };
}
