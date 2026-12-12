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

// [v657] the wheel's pose for the panel and the 3D table: a REAL simulated ball (js/casino/wheelPhysics.js), not keyframes.
// The round number seeds the physics (track -> spiral -> cone -> diamonds -> damped hops across the frets -> rest); the server's number only
// picks which of the pre-computable paths is shown (a tiny wheel-phase tweak found by trying), so the ball is never steered or teleported.
// The path is sampled at 120 Hz once per round and everyone (late joiners too) reads it at the round clock. Wheel speed is smooth all round.
import * as WP from './wheelPhysics.js';
const TAU = Math.PI * 2, POCK = TAU / 37;
export const R_TRACK = 0.52, R_POCK = 0.36, BALL_Y = 0.022;
const PC = { round: -1, pre: null, prov: null, solver: null, final: null, idx: -1 };
let lastIdx = 0;   // the pocket the ball rested in last (it is picked up from there at launch)
const sm = (u) => { u = u < 0 ? 0 : u > 1 ? 1 : u; return u * u * (3 - 2 * u); };
function pathFor(round, number, tau) {
  if (PC.round !== round) { PC.round = round; PC.pre = WP.prefixOf(round); PC.prov = null; PC.solver = null; PC.final = null; PC.idx = -1; }
  if (!PC.prov) PC.prov = WP.finish(PC.pre, round, 0, 0);
  if (number != null) {
    const idx = WHEEL.indexOf(number);
    if (PC.idx !== idx) { PC.idx = idx; PC.final = null; PC.solver = WP.solver(round, idx, PC.pre); }
    if (!PC.final && PC.solver) { const d = PC.solver.step(tau >= 2.2 ? 100000 : 6); if (d) { PC.final = d.failed ? PC.prov : d; PC.solver = null; } }   // a few candidates per frame, all of them before the wheel's tweak starts (2.5 s)
  }
  return PC.final || PC.prov;
}
export function wheelPose(now = serverNow(), number = S.fetchedRound === clock(now).round ? S.number : null) {
  const c = clock(now), t = c.t / 1000;
  if (c.phase === 'bets') {
    // the last round's ball rests in its pocket and rides with the wheel (which is still turning, smoothly)
    const rotor = WP.rotorAt(c.round, t, 0), lastN = S.history[0], li = lastN == null ? -1 : WHEEL.indexOf(lastN); if (li >= 0) lastIdx = li;
    return { rotor, ball: li < 0 ? null : rotor + li * POCK, ballR: 0.78, rr: R_POCK, h: BALL_Y, number: null, lastN };
  }
  const tau = t - 20, path = pathFor(c.round, number, tau), delta = path.delta || 0, rotor = WP.rotorAt(c.round, t, delta);
  const rest = path.restAt + 0.15, done = !!path.settled && number != null && tau >= rest;
  let phi, rr, h, bounce = 0;
  if (tau < WP.T_LAUNCH) {   // picked up from its pocket and flicked onto the track: eased, so position and speed are continuous
    const L = WP.launchOf(c.round), u = Math.max(0, tau / WP.T_LAUNCH), e = sm(u);
    const ride = (tt) => -(WP.rotorAt(c.round, 20 + tt, 0) + lastIdx * POCK), seed = (tt) => L.phiL + L.s0 * (tt - WP.T_LAUNCH);
    const d1 = seed(WP.T_LAUNCH) - ride(WP.T_LAUNCH), m = -Math.floor(d1 / TAU), sw = Math.sin(Math.PI * u);
    phi = ride(tau) + (seed(tau) - ride(tau) + TAU * m) * e; rr = R_POCK + (L.r0 - R_POCK) * e; h = WP.surfaceH(R_POCK) + (WP.surfaceH(L.r0) - WP.surfaceH(R_POCK)) * e + 0.06 * sw * sw;
  } else if (tau < WP.T_END) {
    const f = (tau - WP.T_LAUNCH) * WP.HZ, i = Math.min(path.n - 2, Math.floor(f)), k = f - i, S3 = path.samples, o = i * 3;
    phi = S3[o] + (S3[o + 3] - S3[o]) * k; rr = S3[o + 1] + (S3[o + 4] - S3[o + 1]) * k; h = S3[o + 2] + (S3[o + 5] - S3[o + 2]) * k;
  } else { phi = -rotor + path.offs; rr = path.rEnd; h = WP.surfaceH(rr); }   // at rest: rides with the wheel
  return { rotor, ball: -phi, ballR: 0.78, rr, h, number: number ?? null, landed: done, bounce, bounces: path.bounces, spin: -phi };
}
