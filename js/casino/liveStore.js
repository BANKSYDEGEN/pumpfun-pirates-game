// [Emerly] LIVE ROULETTE shared state: the server clock, the round's chips (everyone's), the number once betting closed, the last numbers.
// Used by the panel (js/casino/liveTable.js) and the 3D wheel on the hall's roulette table (js/island/liveWheel.js). Polls the pvp
// function only while the panel is open or the wheel is on screen near you. Server off (old pvp function) = off: the panel says
// "opening soon" and the wheel just idles.
import { clock, BETS_MS, ROLL_MS, WHEEL } from './liveRoulette.js';

let caller = null, off = false, offAt = 0, busy = false, lastFetch = 0, panelOpen = false, lastSeen = 0, skew = 0, timer = 0;
const listeners = new Set();
export const S = { state: null, round: -1, number: null, history: [], bets: [], results: [], fetchedRound: -1, settledRound: -1, myRounds: new Set(), meta: null, ver: 0, hover: null, placed: new Map(), pending: new Map() };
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

// the wheel's pose for both the panel and the 3D table: rotor angle, ball angle (world), ball radius (1 = the track, 0.78 = a pocket)
const ease = (p) => 1 - Math.pow(1 - p, 3);
export function wheelPose(now = serverNow(), number = S.fetchedRound === clock(now).round ? S.number : null) {
  const c = clock(now), POCK = (Math.PI * 2) / 37;
  const spinEnd = 9 * Math.PI;
  if (c.phase === 'bets') { const lastN = S.history[0]; return { rotor: c.t * 0.00025, ball: null, ballR: 0, number: null, lastN }; }
  const p = Math.min(1, (c.t - BETS_MS) / ROLL_MS), e = ease(p), rotor = BETS_MS * 0.00025 + spinEnd * e;
  if (number == null) return { rotor, ball: null, ballR: 1, number: null };
  const idx = WHEEL.indexOf(number), endRotor = BETS_MS * 0.00025 + spinEnd, target = endRotor + idx * POCK;
  const ball = target - 20 * Math.PI * (1 - e) * (1 - e);
  const ballR = p < 0.7 ? 1 : p < 0.88 ? 1 - (p - 0.7) / 0.18 * 0.22 : 0.78;
  return { rotor, ball, ballR, number: p >= 0.97 ? number : null, landed: p >= 0.97 };
}
