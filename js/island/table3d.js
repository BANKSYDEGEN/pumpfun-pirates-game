// [Emerly casino3d] BANKSY "make every current table in there functional 3d": the blackjack tables, the dice tubs and every slot
// machine in THE GOLDEN DOUBLOON and THE HIGH SEAS ROOM play on the real 3D table. Cards are dealt from the shoe onto the felt, the two
// dice are thrown down the tub and settle on the rolled faces, the slot reels spin in the machine's window and stop on the result.
// Results always come from the server (pvp casino_play through js/casino/engine.js); this file only draws them.
// Bystanders: every table near you polls the read-only pvp casino_feed (feed.ts, NOT deployed yet) and replays other players' plays;
// until it is deployed the poll fails once and stops (only your own plays animate). Cheap: one onBeforeRender per table, canvases
// drawn once, nothing runs off screen. ?table3d=0 = the old static tables.
import * as THREE from 'three';
import { readCard } from '../casino/engine.js';
import { CASINO_TABLES, CASINO_WING_TABLES } from './casinoData.js';

export const TABLE3D_ON = !(typeof location !== 'undefined' && /[?&]table3d=0(?![^&])/.test(location.search));
const CX = 21.25, CZ = -50.4;
export const SLOT_SYMS = ['seven', 'chest', 'crown', 'doubloon', 'ruby', 'anchor', 'skull'];
export const SLOT_PITCH = 1.3;
// table-local layout (three.js: x along the table, y up, z toward the players)
export const BJ = { felt: 0.886, shoe: [0.98, 0.22], dealer: [0, 0.5], player: [0, 0.98], cw: 0.16, ch: 0.23, gap: 0.1 };
export const DICE = { felt: 0.662, size: 0.16, from: [0.45, 0.5], to: [[-0.25, -0.35], [0.12, -0.4]] };
export const REEL = { y: 1.51, z: 0.392, w: 0.22, h: 0.5, dx: 0.25 };

// a station (casinoData) -> the building-frame point the hall's 'kit' placements use
export const stationPoint = (st) => [st.at.lz - CZ, -(st.at.lx - CX)];
// match every blackjack / dice / slots station to its placement (and, for slots, the machine in the bank: -1 / 0 / 1)
export function matchStations(placements, stations = [...CASINO_TABLES, ...CASINO_WING_TABLES]) {
  const out = [];
  for (const st of stations) {
    if (!['blackjack', 'dice', 'slots'].includes(st.game)) continue;
    const [sx, sz] = stationPoint(st); let best = null, bd = 1e9, slot = 0;
    for (const p of placements) {
      if (p[0] !== st.game) continue;
      const offs = st.game === 'slots' ? [-1, 0, 1] : [0];
      for (const o of offs) { const c = Math.cos(p[3]), s = Math.sin(p[3]), lx = o * SLOT_PITCH, wx = p[1] + lx * c, wz = p[2] - lx * s, d = Math.hypot(wx - sx, wz - sz); if (d < bd) { bd = d; best = p; slot = o; } }
    }
    if (best && bd < 3) out.push({ id: st.id, game: st.game, title: st.title, p: best, slot });
  }
  return out;
}
// the die face that ends up on top -> the base rotation (BoxGeometry faces: +x 3, -x 4, +y 1, -y 6, +z 2, -z 5)
export function dieBase(v) {
  const e = new THREE.Euler(); if (v === 6) e.set(Math.PI, 0, 0); else if (v === 2) e.set(-Math.PI / 2, 0, 0); else if (v === 5) e.set(Math.PI / 2, 0, 0); else if (v === 3) e.set(0, 0, Math.PI / 2); else if (v === 4) e.set(0, 0, -Math.PI / 2);
  return new THREE.Quaternion().setFromEuler(e);
}
// reel texture offset that centres symbol i in the window (3 symbols visible of 7)
export const reelOffset = (i) => { const o = 1 - (i + 2) / 7; return ((o % 1) + 1) % 1; };
const ease = (t) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);

const TABLES = new Map();   // station id -> table
export const getTable3d = (id) => TABLES.get(id) || null;
export const tables3d = () => [...TABLES.values()];
export function setTables3dVisible(on) { for (const T of TABLES.values()) T.group.visible = !!on; }   // [v659] pause / resume
export function tables3dJobs(K, parent) { const j = addTables3d(K, parent, { jobs: true }); return Array.isArray(j) ? j : []; }

function cvs(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function tex(c, low) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = low ? 1 : 4; return t; }
const SUITS = { S: '♠', H: '♥', D: '♦', C: '♣' };
const cardTexCache = new Map();
function cardTex(c0, low) {
  const c = readCard(c0), key = c ? c.r + c.s : 'back'; if (cardTexCache.has(key)) return cardTexCache.get(key);
  const k = cvs(96, 136), g = k.getContext('2d');
  g.fillStyle = c ? '#fbf6ea' : '#7a1717'; g.beginPath(); g.roundRect ? g.roundRect(1, 1, 94, 134, 9) : g.rect(1, 1, 94, 134); g.fill(); g.strokeStyle = c ? '#9c8a62' : '#e2c06a'; g.lineWidth = 3; g.stroke();
  if (c) { const red = c.s === 'H' || c.s === 'D', s = SUITS[c.s] || c.s; g.fillStyle = red ? '#c0202a' : '#16161a'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '700 34px Georgia'; g.fillText(c.r, 26, 26); g.font = '700 54px Georgia'; g.fillText(s, 52, 84); }
  else { g.strokeStyle = '#e2c06a'; g.lineWidth = 2; g.strokeRect(10, 10, 76, 116); g.fillStyle = '#e2c06a'; g.font = '700 40px Georgia'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('☠', 48, 70); }
  const t = tex(k, low); cardTexCache.set(key, t); return t;
}
function dieMats(low) {
  const P = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]] };
  return [3, 4, 1, 6, 2, 5].map(v => { const k = cvs(64, 64), g = k.getContext('2d'); g.fillStyle = '#f3ead2'; g.fillRect(0, 0, 64, 64); g.fillStyle = v === 1 ? '#b3202a' : '#1a1414';
    for (const [x, y] of P[v]) { g.beginPath(); g.arc(32 + x * 17, 32 + y * 17, v === 1 ? 9 : 6.5, 0, 7); g.fill(); } return new THREE.MeshBasicMaterial({ map: tex(k, low) }); });
}
let reelImg = null;
function reelCanvas() {
  if (reelImg) return reelImg; const k = reelImg = cvs(128, 7 * 128), g = k.getContext('2d'); g.fillStyle = '#fbf3df'; g.fillRect(0, 0, 128, 7 * 128);
  SLOT_SYMS.forEach((s, i) => { const y = i * 128 + 64; g.save(); g.translate(64, y); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 4;
    if (s === 'seven') { g.fillStyle = '#c0202a'; g.font = '900 96px Georgia'; g.fillText('7', 0, 6); }
    else if (s === 'chest') { g.fillStyle = '#7a4a26'; g.fillRect(-40, -14, 80, 44); g.fillStyle = '#6a3e20'; g.fillRect(-40, -36, 80, 22); g.fillStyle = '#e2b43a'; g.fillRect(-8, -18, 16, 18); }
    else if (s === 'crown') { g.fillStyle = '#d9a520'; g.beginPath(); g.moveTo(-42, 26); g.lineTo(-42, -22); g.lineTo(-20, 2); g.lineTo(0, -34); g.lineTo(20, 2); g.lineTo(42, -22); g.lineTo(42, 26); g.closePath(); g.fill(); }
    else if (s === 'doubloon') { g.fillStyle = '#e2b43a'; g.beginPath(); g.arc(0, 0, 40, 0, 7); g.fill(); g.strokeStyle = '#9a7316'; g.beginPath(); g.arc(0, 0, 30, 0, 7); g.stroke(); }
    else if (s === 'ruby') { g.fillStyle = '#c4162e'; g.beginPath(); g.moveTo(0, -40); g.lineTo(34, -8); g.lineTo(0, 40); g.lineTo(-34, -8); g.closePath(); g.fill(); }
    else if (s === 'anchor') { g.strokeStyle = '#1f4e8a'; g.lineWidth = 9; g.beginPath(); g.moveTo(0, -30); g.lineTo(0, 34); g.moveTo(-18, -18); g.lineTo(18, -18); g.moveTo(-32, 10); g.quadraticCurveTo(-28, 36, 0, 36); g.quadraticCurveTo(28, 36, 32, 10); g.stroke(); g.beginPath(); g.arc(0, -38, 8, 0, 7); g.stroke(); }
    else { g.fillStyle = '#ece6d6'; g.beginPath(); g.arc(0, -6, 32, 0, 7); g.fill(); g.fillRect(-18, 18, 36, 18); g.fillStyle = '#1a1414'; g.beginPath(); g.arc(-12, -6, 9, 0, 7); g.arc(12, -6, 9, 0, 7); g.fill(); }
    g.restore(); g.fillStyle = '#d8c79a'; g.fillRect(0, i * 128, 128, 2); });
  return k;
}
function signFor(T, low) {
  const c = cvs(384, 96), g = c.getContext('2d'), t = tex(c, low);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, fog: false })); sp.scale.set(1.3, 0.325, 1); sp.visible = false;
  T.say = (line1, line2, color = '#ffd76a', ms = 6000) => { g.clearRect(0, 0, 384, 96); g.fillStyle = 'rgba(14,5,2,.82)'; g.strokeStyle = '#d9b45a'; g.lineWidth = 4; g.beginPath(); g.roundRect ? g.roundRect(3, 3, 378, 90, 16) : g.rect(3, 3, 378, 90); g.fill(); g.stroke();
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = color; g.font = '700 30px Georgia'; g.fillText(String(line1).slice(0, 22), 192, 34); g.fillStyle = '#f6e7c1'; g.font = '600 22px Georgia'; g.fillText(String(line2 || '').slice(0, 30), 192, 70);
    t.needsUpdate = true; sp.visible = !T.view; T.sayUntil = performance.now() + ms; };
  return sp;
}

// ---------- blackjack ----------
function buildBlackjack(T, low) {
  const geo = new THREE.PlaneGeometry(BJ.cw, BJ.ch); geo.rotateX(-Math.PI / 2);
  const pool = []; for (let i = 0; i < 14; i++) { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: cardTex(null, low), polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 })); m.visible = false; m.renderOrder = 2; T.group.add(m); pool.push(m); }
  let anims = [];
  T.show = (st) => {   // st: { player: [...], dealer: [...], finished, outcome }
    const want = []; const row = (cards, [cx, cz], k) => cards.forEach((c, i) => want.push({ c, x: cx + (i - (cards.length - 1) / 2) * BJ.gap, z: cz + i * 0.004 * k, y: BJ.felt + 0.002 + i * 0.0006 }));
    row(st.player || [], BJ.player, 1); row(st.dealer || [], BJ.dealer, -1);
    const t0 = performance.now(); anims = [];
    want.slice(0, pool.length).forEach((w, i) => { const m = pool[i], tx = cardTex(w.c, low), fresh = !m.visible || m.userData.key !== String(w.c);
      m.material.map = tx; m.material.needsUpdate = true; m.userData.key = String(w.c);
      if (!m.visible) m.position.set(BJ.shoe[0], BJ.felt + 0.06, BJ.shoe[1]); m.visible = true; anims.push({ m, from: m.position.clone(), to: new THREE.Vector3(w.x, w.y, w.z), t0: t0 + (fresh ? i * 120 : 0), d: fresh ? 380 : 200 }); });
    for (let i = want.length; i < pool.length; i++) pool[i].visible = false;
    T.busyUntil = t0 + want.length * 120 + 400;
  };
  T.clear = () => { for (const m of pool) m.visible = false; anims = []; };
  T.step = (now) => { for (const a of anims) { const k = ease((now - a.t0) / a.d); a.m.position.lerpVectors(a.from, a.to, k); a.m.position.y += Math.sin(k * Math.PI) * 0.05; } };
  T.idleAfter = 25000;
}
// ---------- dice ----------
function buildDice(T, low) {
  const mats = dieMats(low), g = new THREE.BoxGeometry(DICE.size, DICE.size, DICE.size);
  const dice = [0, 1].map(i => { const d = new THREE.Mesh(g, mats); d.position.set(DICE.to[i][0], DICE.felt + DICE.size / 2, DICE.to[i][1]); d.quaternion.copy(dieBase(i ? 1 : 6)); T.group.add(d); return d; });
  let roll = null;
  T.show = (st) => {   // st: { dice: [a, b] }
    const vals = (st.dice || []).map(Number); if (vals.length < 2) return; const t0 = performance.now();
    roll = dice.map((d, i) => { const yaw = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), (i ? 0.7 : -0.4) + vals[i] * 0.3);
      return { d, end: yaw.multiply(dieBase(vals[i])), axis: new THREE.Vector3(i ? -1 : 1, 0.3, i ? 0.6 : -0.8).normalize(), turns: 5 + i, from: new THREE.Vector3(DICE.from[0] - i * 0.2, DICE.felt + 0.35, DICE.from[1]), to: new THREE.Vector3(DICE.to[i][0], DICE.felt + DICE.size / 2, DICE.to[i][1]), t0: t0 + i * 90 }; });
    T.busyUntil = t0 + 1700;
  };
  const q = new THREE.Quaternion();
  T.step = (now) => { if (!roll) return; let done = true;
    for (const r of roll) { const t = Math.min(1, Math.max(0, (now - r.t0) / 1500)); if (t < 1) done = false;
      const k = ease(t); r.d.position.lerpVectors(r.from, r.to, k); const hop = Math.abs(Math.cos(t * Math.PI * 3.5)) * 0.3 * Math.pow(1 - t, 2); r.d.position.y = r.to.y + hop + (1 - k) * (r.from.y - r.to.y) * 0.3;
      q.setFromAxisAngle(r.axis, r.turns * Math.PI * 2 * Math.pow(1 - t, 2)); r.d.quaternion.copy(r.end).premultiply(q); }
    if (done) roll = null; };
}
// ---------- slots ----------
function buildSlots(T, low) {
  const img = reelCanvas(), base = tex(img, low); base.wrapS = base.wrapT = THREE.RepeatWrapping; base.repeat.set(1, 3 / 7);
  const geo = new THREE.PlaneGeometry(REEL.w, REEL.h), mx = T.slot * SLOT_PITCH;
  const reels = [0, 1, 2].map(k => { const t = base.clone(); t.needsUpdate = true; t.offset.y = reelOffset([0, 2, 3][k]); const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: t })); m.position.set(mx + (k - 1) * REEL.dx, REEL.y, REEL.z); T.group.add(m); return m; });
  let spin = null;
  T.show = (st) => {   // st: { reels: ['seven', ...] }
    const want = (st.reels || []).map(s => Math.max(0, SLOT_SYMS.indexOf(String(s).toLowerCase()))); if (want.length < 3) return; const t0 = performance.now();
    spin = reels.map((m, k) => { const from = m.material.map.offset.y, to = reelOffset(want[k]), turns = 3 + k; let d = ((from - to) % 1 + 1) % 1; return { m, from, dist: turns + d, t0, dur: 1100 + k * 450 }; });
    T.busyUntil = t0 + 2200;
  };
  T.step = (now) => { if (!spin) return; let done = true; for (const s of spin) { const t = (now - s.t0) / s.dur; if (t < 1) done = false; s.m.material.map.offset.y = (((s.from - s.dist * ease(t)) % 1) + 1) % 1; } if (done) spin = null; };
  T.focus = [mx, REEL.y - 0.2, 0];
}

// the hall calls this once (after the kit is placed): one 3D table per blackjack / dice / slots station
export function addTables3d(K, parent, opts) {   // [v659] opts.jobs = true: return one build job per table
  if (!TABLE3D_ON || (TABLES.size && !(opts && opts.jobs))) return TABLES.size;
  try {
    const low = !!K?.low, list = matchStations(K?.placements || []);
    const jobs = list.map(s => () => { if (TABLES.has(s.id)) return;
      const [, px, pz, yaw] = s.p, group = new THREE.Group(); group.name = 'table3d_' + s.id; group.position.set(px, 0, pz); group.rotation.y = yaw;
      const T = { id: s.id, game: s.game, title: s.title, slot: s.slot, group, view: false, busyUntil: 0, sayUntil: 0, lastPlay: 0, setView(on) { T.view = !!on; if (T.sign) T.sign.visible = !on && performance.now() < T.sayUntil; } };
      if (s.game === 'blackjack') { buildBlackjack(T, low); T.focus = [0, BJ.felt, 0.7]; T.span = 2.1; }
      else if (s.game === 'dice') { buildDice(T, low); T.focus = [0, DICE.felt, -0.1]; T.span = 2.3; }
      else { buildSlots(T, low); T.span = 1.25; }
      T.sign = signFor(T, low); T.sign.position.set(s.game === 'slots' ? T.slot * SLOT_PITCH : 0, s.game === 'slots' ? 2.95 : 1.75, s.game === 'slots' ? 0.3 : 0.2); group.add(T.sign);
      // the per-frame hook rides an invisible 1-triangle mesh (onBeforeRender only fires while the table is in view)
      const hook = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.001, 0, 0, 0, 0.001, 0], 3)), new THREE.MeshBasicMaterial({ visible: true, transparent: true, opacity: 0, depthWrite: false }));
      hook.position.set(T.focus[0], (T.focus[1] || 1) + 0.3, T.focus[2]); hook.frustumCulled = false; hook.renderOrder = 9;
      const v = new THREE.Vector3();
      hook.onBeforeRender = (r, sc, cam) => { const now = performance.now(); T.step?.(now); if (T.sign.visible && now > T.sayUntil) T.sign.visible = false;
        if (now - (T._near || 0) > 1000) { T._near = now; group.getWorldPosition(v); if (v.distanceTo(cam.position) < 16) feedSeen(); } };
      group.add(hook); (parent || K.lods[0]).add(group); TABLES.set(s.id, T);
    });
    if (opts && opts.jobs) return jobs;
    for (const j of jobs) j();
    return TABLES.size;
  } catch (e) { console.warn('[casino] 3d tables', e); return 0; }
}

// a result (yours from js/casino/ui.js, or a bystander's from the feed) -> the table
export function playOn(id, game, res, who = '') {
  const T = TABLES.get(id); if (!T || !res) return false; const d = res.detail || res;
  if (game === 'blackjack') { T.show({ player: d.player || res.player || [], dealer: d.dealer || res.dealer || [] }); if (res.finished || d.finished) T.say(who || 'BLACKJACK', outcomeLine(res, d)); }
  else if (game === 'dice') { const dice = d.dice || res.dice; if (!dice) return false; T.show({ dice }); setTimeout(() => T.say(who || "DEAD MAN'S DICE", dice[0] + ' + ' + dice[1] + ' = ' + (dice[0] + dice[1]) + ' · ' + outcomeLine(res, d)), 1500); }
  else if (game === 'slots') { const reels = d.reels || res.reels; if (!reels) return false; T.show({ reels }); setTimeout(() => T.say(who || 'TREASURE SLOTS', outcomeLine(res, d)), 2100); }
  T.lastPlay = performance.now(); return true;
}
const outcomeLine = (res, d) => { const o = String(res.outcome || d.outcome || '').toLowerCase(); return o === 'push' ? 'PUSH' : /win|blackjack/.test(o) || (res.delta > 0) ? 'WINS' : 'NO LUCK'; };
export const clearTable = (id) => { const T = TABLES.get(id); try { T?.clear?.(); } catch {} };

// ---------- the bystander feed (pvp casino_feed; read only) ----------
const FEED = { caller: null, off: false, last: 0, seenAt: 0, busy: false, mine: new Map(), timer: 0, since: Date.now() - 4000 };
export function setFeedCaller(fn) { FEED.caller = typeof fn === 'function' ? fn : null; }
export const markMine = (id) => FEED.mine.set(id, Date.now());
export const feedState = () => ({ off: FEED.off, since: FEED.since });
function feedSeen() { FEED.seenAt = Date.now(); if (!FEED.timer && !FEED.off) FEED.timer = setInterval(feedTick, 4000); }
async function feedTick() {
  if (FEED.off || Date.now() - FEED.seenAt > 15000 || (typeof document !== 'undefined' && document.hidden)) { if (Date.now() - FEED.seenAt > 15000) { clearInterval(FEED.timer); FEED.timer = 0; } return; }
  if (FEED.busy) return; FEED.busy = true;
  try {
    if (!FEED.caller) { const m = await import('../pvpSave.js'); if (typeof m.invApi === 'function') FEED.caller = (a, b) => m.invApi(a, b); }
    const r = await FEED.caller?.('casino_feed', {});
    if (!r || r.ok === false || !Array.isArray(r.plays)) { if (++FEED.fails >= 2 || !r) { FEED.off = true; clearInterval(FEED.timer); FEED.timer = 0; } return; }
    FEED.fails = 0; applyFeed(r.plays);
  } catch { FEED.off = true; clearInterval(FEED.timer); FEED.timer = 0; } finally { FEED.busy = false; }
}
FEED.fails = 0;
export function applyFeed(plays) {
  let shown = 0; const fresh = plays.filter(p => p && p.at > FEED.since && TABLES.has(p.table)).sort((a, b) => a.at - b.at);
  for (const p of fresh) { FEED.since = Math.max(FEED.since, p.at); const mine = FEED.mine.get(p.table); if (mine && Math.abs(p.at - mine) < 12000) continue;
    const T = TABLES.get(p.table); if (T.view) continue; if (playOn(p.table, p.game, { ...(p.detail || {}), outcome: p.outcome, finished: true, detail: p.detail }, String(p.n || 'PIRATE').slice(0, 16))) shown++; }
  return shown;
}

// ---------- the table view (camera over the real table; taps on the table = the main button) ----------
export function enterTable3dView({ id, tableView, onTap, insetBottom = 0.46 }) {
  try { globalThis.__ensureCasinoTables?.(); } catch {}   // [v659]
  const T = TABLES.get(id), cam = tableView?.camera, W = tableView?.walker?.w, canvas = tableView?.canvas; if (!T || !cam || !W || !canvas) return null;
  const dummy = new THREE.PerspectiveCamera(), tgt = new THREE.Vector3(), pos = new THREE.Vector3(), ez = new THREE.Vector3(), ray = new THREE.Raycaster();
  const prev = W.camHook || null; let alive = true;
  const goal = () => {
    const G = T.group; G.updateWorldMatrix(true, false); const H = innerHeight || 800, asp = (innerWidth || 400) / H, tn = Math.tan(THREE.MathUtils.degToRad(cam.fov || 50) / 2);
    const portrait = asp < 1, f = portrait ? Math.max(0.4, 1 - insetBottom) : 1, span = T.span || 3;
    G.localToWorld(tgt.set(T.focus[0], T.focus[1], T.focus[2])); ez.set(0, 0, 1).transformDirection(G.matrixWorld);
    const a = THREE.MathUtils.degToRad(T.game === 'slots' ? 12 : 58), d = Math.max(1.2, (span / 2) / (tn * Math.min(asp, 1.6)) * (portrait ? 1 : 0.8));
    pos.copy(tgt).addScaledVector(ez, d * Math.cos(a)); pos.y += d * Math.sin(a);
    if (portrait) { const shift = (1 - f) * d * tn; tgt.y -= shift * Math.cos(a); tgt.addScaledVector(ez, shift * Math.sin(a)); pos.y -= shift * Math.cos(a); pos.addScaledVector(ez, shift * Math.sin(a)); }
    dummy.position.copy(pos); dummy.up.set(0, 1, 0); dummy.lookAt(tgt);
  };
  W.camHook = (dt) => { if (!alive) return; goal(); const k = 1 - Math.exp(-Math.min(0.1, dt || 0.016) * 5); cam.position.lerp(pos, k); cam.quaternion.slerp(dummy.quaternion, k);
    if (W.joy) { W.joy.on = false; W.joy.x = 0; W.joy.y = 0; } if (W.keys) for (const c in W.keys) W.keys[c] = false; };
  tableView.lock?.(true); T.setView(true);
  let down = null; const own = (e) => e.target === canvas;
  const onDown = (e) => { if (!own(e)) return; e.stopImmediatePropagation(); down = { x: e.clientX, y: e.clientY, t: performance.now() }; };
  const onUp = (e) => { if (!own(e)) return; e.stopImmediatePropagation(); const d0 = down; down = null; if (!d0 || Math.hypot(e.clientX - d0.x, e.clientY - d0.y) > 12 || performance.now() - d0.t > 700) return;
    const r = canvas.getBoundingClientRect(); ray.setFromCamera({ x: ((e.clientX - r.left) / r.width) * 2 - 1, y: -(((e.clientY - r.top) / r.height) * 2 - 1) }, cam);
    const hit = ray.intersectObject(T.group, true).find(h => h.object.isMesh && h.object.material?.visible !== false && h.object.material?.opacity !== 0); if (hit || T.game !== 'slots') onTap?.(); };
  const stop = (e) => { if (own(e)) e.stopImmediatePropagation(); };
  const ev = [['pointerdown', onDown], ['pointerup', onUp], ['pointermove', stop], ['mousedown', stop], ['mouseup', stop], ['click', stop], ['touchstart', stop], ['touchend', stop], ['wheel', stop], ['contextmenu', stop]];
  for (const [n, fn] of ev) addEventListener(n, fn, { capture: true, passive: false });
  return { table: T, exit() { if (!alive) return; alive = false; for (const [n, fn] of ev) removeEventListener(n, fn, { capture: true }); W.camHook = prev; T.setView(false); tableView.lock?.(false); } };
}
