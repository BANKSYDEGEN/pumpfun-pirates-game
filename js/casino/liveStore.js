// [Emerly] LIVE ROULETTE shared state: the server clock, the round's chips (everyone's), the number once betting closed, the last numbers.
// Used by the panel (js/casino/liveTable.js) and the 3D wheel on the hall's roulette table (js/island/liveWheel.js). Polls the pvp
// function only while the panel is open or the wheel is on screen near you. Server off (old pvp function) = off: the panel says
// "opening soon" and the wheel just idles.
import { clock, BETS_MS, ROLL_MS, ROUND_MS, WHEEL } from './liveRoulette.js';

let caller = null, off = false, offAt = 0, busy = false, lastFetch = 0, panelOpen = false, lastSeen = 0, skew = 0, timer = 0;
const listeners = new Set();
export const S = { state: null, round: -1, number: null, history: [], bets: [], results: [], fetchedRound: -1, settledRound: -1, myRounds: new Set(), meta: null, ver: 0, hover: null, placed: new Map(), pending: new Map(), denoms: new Map(), pendingD: new Map() };   // [v655] denoms: round -> Map(spot -> [chip values I placed]), pendingD: the unsent batch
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

// [v655] the wheel's pose for the panel and the 3D table, all from the round clock (late joiners see the right moment) and the server's number.
// Real-roulette motion: the wheel turns one way and keeps slowing; the ball runs the OTHER way, fast on the outer track, slows and spirals
// inward, drops off the track, hops across 3-6 pockets (landing briefly in different numbers, seeded by the round so everyone sees the same),
// then settles in the winning pocket and rides with the wheel. Returns rotor, ball (world angle), rr (radius, wheel units), h (height), landed.
const TAU = Math.PI * 2, POCK = TAU / 37;
export const R_TRACK = 0.52, R_POCK = 0.36, BALL_Y = 0.025;
const T_SPIN = 5.2, T_SPIRAL = 7.6, T_DROP = 8.3, T_SETTLE = 13.4;   // seconds after betting closes (rolling lasts 15 s)
const WR0 = 1.15, WK = 0.075, BR0 = 8.2, BD = 0.30;                    // wheel rad/s + decay; ball rad/s + slow-down
const rotorAt = (tau) => BETS_MS * 0.00025 + (WR0 / WK) * (1 - Math.exp(-WK * Math.max(0, tau)));
function rng(seed) { let x = (seed | 0) || 1; return () => { x = Math.imul(x ^ (x >>> 15), 1 | x); x ^= x + Math.imul(x ^ (x >>> 7), 61 | x); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }; }
const planCache = new Map();
export function bouncePlan(round, idx) {
  const key = round + ':' + idx; if (planCache.has(key)) return planCache.get(key);
  const r = rng(Math.imul(round, 2654435761) ^ Math.imul(idx + 1, 40503));
  const n = 3 + Math.floor(r() * 4);                                   // 3..6 bounces
  const w = Array.from({ length: n }, () => 0.7 + r() * 0.6), sum = w.reduce((a, b) => a + b, 0);
  const hops = []; let t = T_DROP, off = (r() < 0.5 ? -1 : 1) * (4 + Math.floor(r() * 5));   // first contact 4-8 pockets from the winner
  for (let i = 0; i < n; i++) { const d = (T_SETTLE - T_DROP) * w[i] / sum; hops.push({ t0: t, t1: t + d, off, h: 0.022 + r() * 0.03, dwell: 0.12 + r() * 0.1 }); t += d;
    off = i === n - 1 ? 0 : off + (off > 0 ? -1 : 1) * (1 + Math.floor(r() * 3)) * (r() < 0.8 ? 1 : -1);   // wander toward the winner, sometimes back
    if (i < n - 1 && off === 0) off = r() < 0.5 ? 1 : -1; }
  const plan = { n, hops }; if (planCache.size > 8) planCache.clear(); planCache.set(key, plan); return plan;
}

export function wheelPose(now = serverNow(), number = S.fetchedRound === clock(now).round ? S.number : null) {
  const c = clock(now);
  if (c.phase === 'bets') {
    // the last round's ball rests in its pocket and rides with the slowly turning wheel
    const lastN = S.history[0], rotor = c.t * 0.00025, li = lastN == null ? -1 : WHEEL.indexOf(lastN);
    return { rotor, ball: li < 0 ? null : rotor + li * POCK, ballR: 0.78, rr: R_POCK, h: BALL_Y, number: null, lastN };
  }
  const tau = (now - (c.round * ROUND_MS + BETS_MS)) / 1000, rotor = rotorAt(tau);
  const bFree = -(BR0 / BD) * (1 - Math.exp(-BD * tau));
  const free = () => ({ rotor, ball: bFree, ballR: 1, rr: R_TRACK, h: BALL_Y + 0.012, number: null });
  if (number == null) return tau < T_SPIRAL ? free() : { ...free(), ball: null };
  const idx = WHEEL.indexOf(number);
  if (tau < T_SPIRAL) return free();
  const pocket = (o) => rotor + (idx + o) * POCK;
  const plan = bouncePlan(c.round, idx);
  if (tau < T_DROP) {   // spirals inward off the track toward the first pocket it will hit
    const q = (tau - T_SPIRAL) / (T_DROP - T_SPIRAL), e = q * q * (3 - 2 * q), p0 = plan.hops[0].off;
    const bStart = -(BR0 / BD) * (1 - Math.exp(-BD * T_SPIRAL)), target = pocket(p0), end = target - TAU * Math.ceil((target - bStart) / TAU + 0.5);
    return { rotor, ball: bStart + (end - bStart) * e, ballR: 1 - 0.1 * e, rr: R_TRACK - (R_TRACK - (R_POCK + 0.06)) * e, h: BALL_Y + 0.012 * (1 - e), number: null };
  }
  if (tau < T_SETTLE) {
    let i = plan.hops.findIndex(hp => tau < hp.t1); if (i < 0) i = plan.hops.length - 1;
    const hp = plan.hops[i], from = i === 0 ? hp.off : plan.hops[i - 1].off, q = Math.max(0, Math.min(1, (tau - hp.t0) / (hp.t1 - hp.t0)));
    // flight: across to the next pocket, arcing up; then a short rest in that pocket with a tiny rattle before it pops out again
    const fly = 1 - hp.dwell, f = Math.min(1, q / fly), ef = f * f * (3 - 2 * f);
    const a0 = pocket(from), a1 = pocket(hp.off), ang = a0 + (a1 - a0) * ef;
    const arc = Math.sin(Math.PI * f) * hp.h, rest = q > fly ? Math.abs(Math.sin((q - fly) / hp.dwell * Math.PI * 2)) * 0.004 : 0;
    const rad = R_POCK + (i === 0 ? 0.06 * (1 - ef) : Math.sin(Math.PI * f) * 0.012);
    return { rotor, ball: ang, ballR: 0.78, rr: rad, h: BALL_Y + arc + rest, number: null, bounce: i + 1, bounces: plan.n };
  }
  const s = Math.min(1, (tau - T_SETTLE) / 0.5);   // settles: a last small hop into the winning pocket
  return { rotor, ball: pocket(0), ballR: 0.78, rr: R_POCK, h: BALL_Y + Math.abs(Math.sin(s * Math.PI * 2)) * 0.012 * (1 - s), number, landed: true };
}
