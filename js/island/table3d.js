// [Emerly casino3d] BANKSY "make every current table in there functional 3d": the blackjack tables, the dice tubs and every slot
// machine in THE GOLDEN DOUBLOON and THE HIGH SEAS ROOM play on the real 3D table. Cards are dealt from the shoe onto the felt, the two
// dice are thrown down the tub and settle on the rolled faces, the slot reels spin in the machine's window and stop on the result.
// Results always come from the server (pvp casino_play through js/casino/engine.js); this file only draws them.
// Bystanders: every table near you polls the read-only pvp casino_feed (feed.ts, live since v660) and replays other players' plays. Cheap: one onBeforeRender per table, canvases
// drawn once, nothing runs off screen. ?table3d=0 = the old static tables.
import * as THREE from 'three';
import { CLUB_SLOTS } from './casinoClub.js';
import { readCard, slotsMult, TABLE_CHIP_COLORS } from '../casino/engine.js';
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
// [casino2] a reel: spins up, slows, runs a quarter symbol past the line and settles back onto it (ends exactly on 1)
export function reelEase(t, dist) { t = Math.min(1, Math.max(0, t)); const over = 0.25 / 7 / Math.max(dist, 1e-6); if (t < 0.86) { const u = t / 0.86; return (1 - Math.pow(1 - u, 3)) * (1 + over); } const u = (t - 0.86) / 0.14; return 1 + over * (1 - (1 - Math.cos(u * Math.PI)) / 2); }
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
  g.fillStyle = c ? '#e2dccb' : '#7a1717';   // [matte] warm ivory cardstock instead of near-white
  g.beginPath(); g.roundRect ? g.roundRect(1, 1, 94, 134, 9) : g.rect(1, 1, 94, 134); g.fill(); g.strokeStyle = c ? '#9c8a62' : '#e2c06a'; g.lineWidth = 3; g.stroke();
  if (c) { const red = c.s === 'H' || c.s === 'D', s = SUITS[c.s] || c.s; g.fillStyle = red ? '#b0141f' : '#0e0e12'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '700 34px Georgia'; g.fillText(c.r, 26, 26); g.font = '700 54px Georgia'; g.fillText(s, 52, 84); }
  else { g.strokeStyle = '#e2c06a'; g.lineWidth = 2; g.strokeRect(10, 10, 76, 116); g.fillStyle = '#e2c06a'; g.font = '700 40px Georgia'; g.textAlign = 'center'; g.textBaseline = 'middle';  }
  const t = tex(k, low);
  if (!c && typeof Image !== 'undefined') {
    const mark = new Image();
    mark.onload = () => { g.drawImage(mark,18,38,60,60); t.needsUpdate = true; };
    mark.src = 'assets/skull_transparent.png';
  }
  cardTexCache.set(key, t); return t;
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

// ---------- chips (your bet on the felt, in the chip colours you play with) ----------
export const CHIP_VALUES = [25000, 5000, 1000, 500, 250, 100, 50, 25, 10];
export const CHIP_COLORS = TABLE_CHIP_COLORS;
export const CHIP = { r: 0.04, t: 0.011, max: 18 };
export function chipBreakdown(amount, max = CHIP.max) {   // biggest chips first; at most max chips (the rest rides on the top chips)
  let a = Math.max(0, Math.floor(Number(amount) || 0)); const out = [];
  for (const v of CHIP_VALUES) while (a >= v && out.length < max) { out.push(v); a -= v; }
  if (!out.length && amount > 0) out.push(10); return out;
}
const chipMats = new Map();
function chipMat(v) { if (chipMats.has(v)) return chipMats.get(v);
  const k = cvs(64, 64), g = k.getContext('2d'); g.fillStyle = CHIP_COLORS[v] || '#6b7580'; g.beginPath(); g.arc(32, 32, 32, 0, 7); g.fill();
  g.strokeStyle = '#f6ead0'; g.lineWidth = 7; g.setLineDash([9, 8]); g.beginPath(); g.arc(32, 32, 27, 0, 7); g.stroke(); g.setLineDash([]); g.lineWidth = 2; g.beginPath(); g.arc(32, 32, 17, 0, 7); g.stroke();
  const top = new THREE.MeshBasicMaterial({ map: tex(k, true) }), side = new THREE.MeshBasicMaterial({ color: new THREE.Color(CHIP_COLORS[v] || '#6b7580').multiplyScalar(0.8) });
  const m = [side, top, top]; chipMats.set(v, m); return m; }
let chipGeo = null;
// a chip layer for one table: stacks that fly in, then sweep to the dealer (lost) or to the player (paid / push)
function chipLayer(T, y) {
  chipGeo ||= new THREE.CylinderGeometry(CHIP.r, CHIP.r, CHIP.t, 20);
  const live = [];   // { m, from, to, t0, d, hide }
  const make = (v) => { const m = new THREE.Mesh(chipGeo, chipMat(v)); m.userData.v = v; T.group.add(m); return m; };
  const L = {
    stacks: [],   // [{ x, z, chips: [mesh] }]
    place(amount, x, z, from = [0, 1.55], delay = 0) {   // chips slide in from the player's side one by one
      const vs = chipBreakdown(amount), now = performance.now(), st = { x, z, amount, chips: [] };
      vs.forEach((v, i) => { const m = make(v), to = new THREE.Vector3(x + (i % 2) * 0.002, y + CHIP.t / 2 + i * CHIP.t, z); m.position.set(from[0], y + 0.12, from[1]);
        st.chips.push(m); live.push({ m, from: m.position.clone(), to, t0: now + delay + i * 45, d: 320 }); });
      L.stacks.push(st); T.busyUntil = Math.max(T.busyUntil, now + delay + vs.length * 45 + 340); return st;
    },
    sweep(st, to, delay = 0) {   // one stack slides away and is gone
      const now = performance.now(); st.chips.forEach((m, i) => live.push({ m, from: m.position.clone(), to: new THREE.Vector3(to[0], y + CHIP.t / 2 + i * CHIP.t, to[1]), t0: now + delay, d: 520, hide: true }));
      L.stacks = L.stacks.filter(s => s !== st); T.busyUntil = Math.max(T.busyUntil, now + delay + 540);
    },
    clear() { for (const st of L.stacks) for (const m of st.chips) { T.group.remove(m); } L.stacks = []; for (const a of live) if (a.hide) T.group.remove(a.m); live.length = 0; },
    step(now) { for (let i = live.length - 1; i >= 0; i--) { const a = live[i], k = ease((now - a.t0) / a.d); if (now < a.t0) continue; a.m.position.lerpVectors(a.from, a.to, k); a.m.position.y += Math.sin(k * Math.PI) * 0.04;
      if (k >= 1) { live.splice(i, 1); if (a.hide) T.group.remove(a.m); } } },
    get moving() { return live.length; },
  };
  return L;
}
// the result: lost chips go to the dealer's tray, a win is paid beside the bet (profit chips from the tray) then both go to the player
function settleChips(T, L, outcome, profit, tray, home) {
  const sts = [...L.stacks]; if (!sts.length) return;
  const o = String(outcome || '').toLowerCase();
  if (/push/.test(o)) { const t0 = 900; sts.forEach(st => L.sweep(st, home, t0)); return; }
  if (profit > 0) { const a = sts[0], pay = L.place(profit, a.x - 0.1, a.z, tray, 0); [...sts, pay].forEach(st => L.sweep(st, home, 1500)); return; }
  sts.forEach(st => L.sweep(st, tray, 250));
}
export const settledIn = (T) => Math.max(0, (T?.busyUntil || 0) - performance.now());
export function whenSettled(id) { const T = TABLES.get(id); return new Promise(r => setTimeout(r, settledIn(T) + 60)); }

// ---------- blackjack ----------
// [casino2] real dealing order (player, dealer, player, dealer face down), every card slides out of the shoe face down and turns over
// as it lands; the hole card turns over when you stand, then the dealer draws one card at a time. Cards sit between your betting
// circle and the dealer's tray; your chips sit in the circle. busyUntil = the moment the last card / chip is at rest.
export const BJ_SPOT = { bet: [0, 1.0], player: [-0.07, 0.8], dealer: [-0.07, 0.47], step: 0.085, discard: [-1.0, 0.22], tray: [0, 0.2], home: [0, 1.6] };
export function bjPlan(prev, next) {   // which cards are new / turned over, in dealing order: [{ who, i, flip }]
  const P0 = prev?.player || [], D0 = prev?.dealer || [], P = next.player || [], D = next.dealer || [], out = [];
  const fresh = !P0.length && !D0.length;
  if (fresh) { for (let i = 0; i < Math.max(P.length, D.length, 2); i++) { if (i < P.length) out.push({ who: 'p', i }); if (i < D.length) out.push({ who: 'd', i }); } return out; }
  for (let i = P0.length; i < P.length; i++) out.push({ who: 'p', i });
  for (let i = 0; i < D.length; i++) { if (i < D0.length) { if (D0[i] == null && D[i] != null) out.push({ who: 'd', i, flip: true }); } else out.push({ who: 'd', i }); }
  return out;
}
// [matte] BANKSY t3072u "blackjack card brightness too shiny": the cards were unlit MeshBasic (full-bright texture, ~0.95 linear, over the
// desktop bloom threshold 0.9-0.95, so they glowed). Now matte cardstock: rough, no metal, almost no environment reflection, and a fixed
// self-lit share of the card texture (like the casino's baked interior light) so they read the same on phones (no casino lights) and indoors,
// while staying under the bloom threshold. Suit / rank ink is darkened so it stays crisp on the ivory stock.
const CARD_MATTE = { roughness: 0.96, metalness: 0, envMapIntensity: 0.18, emissiveIntensity: 0.62 };
function cardMat(c0, low, side) { const map = cardTex(c0, low); const m = new THREE.MeshStandardMaterial({ map, color: 0x8c8c8c, emissive: 0xffffff, emissiveMap: map, ...CARD_MATTE, side, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }); m.name = 'bj_card_matte'; return m; }
function buildBlackjack(T, low) {
  const geo = new THREE.PlaneGeometry(BJ.cw, BJ.ch); geo.rotateX(-Math.PI / 2);
  const back = cardMat(null, low, THREE.BackSide);
  const mkCard = () => { const g = new THREE.Group(), f = new THREE.Mesh(geo, cardMat(null, low, THREE.FrontSide)), b = new THREE.Mesh(geo, back);
    f.renderOrder = b.renderOrder = 2; g.add(f, b); g.userData.face = f; g.visible = false; T.group.add(g); return g; };
  const pool = []; for (let i = 0; i < 14; i++) pool.push(mkCard());
  const chips = T.chips = chipLayer(T, BJ.felt + 0.001);
  let shown = { player: [], dealer: [] }, cards = { p: [], d: [] }, anims = [], free = [...pool];
  const spot = (who, i) => { const [x, z] = who === 'p' ? BJ_SPOT.player : BJ_SPOT.dealer; return new THREE.Vector3(x + i * BJ_SPOT.step, BJ.felt + 0.002 + i * 0.0012, z + (who === 'p' ? -i * 0.012 : 0)); };
  const setFace = (m, c) => { const f = m.userData.face; f.material.map = f.material.emissiveMap = cardTex(c, low); f.material.needsUpdate = true; m.userData.card = c; };
  T.collect = (delay = 0) => {   // the dealer picks the cards up into the discard rack
    const now = performance.now(), all = [...cards.p, ...cards.d]; cards = { p: [], d: [] }; shown = { player: [], dealer: [] };
    all.forEach((m, k) => anims.push({ m, from: (m.userData.at || m.position).clone(), to: new THREE.Vector3(BJ_SPOT.discard[0], BJ.felt + 0.12, BJ_SPOT.discard[1]), r0: m.rotation.z, r1: Math.PI, t0: now + delay + k * 40, d: 420, hide: true }));
    T.busyUntil = Math.max(T.busyUntil, now + delay + all.length * 40 + 440);
  };
  T.show = (st) => {   // st: { player: [...], dealer: [...] }; null = a face-down hole card
    const P = st.player || [], D = st.dealer || [];
    const sameHand = shown.player.length && P.length >= shown.player.length && P.slice(0, shown.player.length).every((c, i) => String(c) === String(shown.player[i]));
    let t = Math.max(performance.now(), T.busyUntil);
    if (!sameHand && (cards.p.length || cards.d.length)) { T.collect(Math.max(0, t - performance.now())); t += 600; }
    const plan = bjPlan(sameHand ? shown : null, { player: P, dealer: D });
    for (const s of plan) {
      const list = s.who === 'p' ? cards.p : cards.d, c = (s.who === 'p' ? P : D)[s.i];
      if (s.flip) { const m = list[s.i]; if (!m) continue; setFace(m, c); const at = m.userData.at || m.position; anims.push({ m, from: at.clone(), to: at.clone(), r0: Math.PI, r1: 0, t0: t, d: 360, lift: 0.05 }); t += 420; continue; }
      const m = free.find(x => !x.visible) || pool.find(x => !x.visible); if (!m) break;
      setFace(m, c); list[s.i] = m; m.visible = true; m.userData.at = spot(s.who, s.i); m.position.set(BJ.shoe[0] - 0.05, BJ.felt + 0.06, BJ.shoe[1] + 0.08); m.rotation.set(0, 0.3, Math.PI);
      anims.push({ m, from: m.position.clone(), to: m.userData.at.clone(), r0: Math.PI, r1: c == null ? Math.PI : 0, ry0: 0.3, t0: t, d: 430 }); t += 330;
    }
    shown = { player: [...P], dealer: [...D] };
    T.busyUntil = Math.max(T.busyUntil, t + 160);
  };
  T.clear = () => { for (const m of pool) m.visible = false; cards = { p: [], d: [] }; shown = { player: [], dealer: [] }; anims = []; chips.clear(); };
  T.step = (now) => { chips.step(now);
    for (let i = anims.length - 1; i >= 0; i--) { const a = anims[i]; if (now < a.t0) continue; const k = ease((now - a.t0) / a.d);
      a.m.position.lerpVectors(a.from, a.to, k); a.m.position.y += Math.sin(k * Math.PI) * (a.lift ?? 0.03);
      a.m.rotation.z = a.r0 + (a.r1 - a.r0) * Math.min(1, Math.max(0, (now - a.t0) / a.d * 1.15)); a.m.rotation.y = (a.ry0 || 0) * (1 - k);
      if (k >= 1) { anims.splice(i, 1); if (a.hide) a.m.visible = false; } } };
  T.bet = (amount, extra) => chips.place(amount, BJ_SPOT.bet[0] + (extra ? 0.1 : 0), BJ_SPOT.bet[1] - (extra ? 0.02 : 0));
  T.settle = (outcome, profit) => settleChips(T, chips, outcome, profit, BJ_SPOT.tray, BJ_SPOT.home);
  T.idleAfter = 25000;
}
// ---------- dice ----------
// [casino2] the throw: out of your hand, across the tub to the far wall, back off it, two or three dying hops and a short roll to rest,
// the tumble slowing to the server's faces (no snap at the end). Your chips sit on the box you bet (UNDER 7 / SEVEN / OVER 7 / DOUBLES).
export const DICE_SPOT = { under7: [-0.79, 0.0], seven: [0, 0.02], over7: [0.79, 0.0], doubles: [0, 0.45], tray: [0, -0.62], home: [0, 1.1] };
export const DICE_MS = 1900;
export function dicePath(t, from, wall, to, felt, size) {   // t 0..1 -> [x, y, z]; ends exactly at rest on 'to'
  const rest = felt + size / 2;
  if (t < 0.32) { const u = t / 0.32; return [from[0] + (wall[0] - from[0]) * u, rest + (from[1] - rest) * (1 - u) + Math.sin(u * Math.PI) * 0.18 * (1 - u), from[2] + (wall[2] - from[2]) * u]; }
  const u = (t - 0.32) / 0.68, k = 1 - Math.pow(1 - u, 2.2), hops = [0.11, 0.045, 0.015], seg = Math.min(2, Math.floor(u * 4)), su = u * 4 - seg;
  const hop = seg < 3 && u < 0.75 ? Math.sin(Math.min(1, su) * Math.PI) * hops[seg] : 0;
  return [wall[0] + (to[0] - wall[0]) * k, rest + hop, wall[2] + (to[2] - wall[2]) * k];
}
function buildDice(T, low) {
  DICE.size = 0.12; const mats = dieMats(low), g = new THREE.BoxGeometry(DICE.size, DICE.size, DICE.size);
  const TO = [[-0.2, -0.08], [0.13, 0.0]];
  const dice = [0, 1].map(i => { const d = new THREE.Mesh(g, mats); d.position.set(TO[i][0], DICE.felt + DICE.size / 2, TO[i][1]); d.quaternion.copy(dieBase(i ? 1 : 6)); T.group.add(d); return d; });
  const chips = T.chips = chipLayer(T, DICE.felt + 0.001);
  let roll = null;
  T.show = (st) => {   // st: { dice: [a, b] }
    const vals = (st.dice || []).map(Number); if (vals.length < 2) return; const t0 = Math.max(performance.now(), T.busyUntil);
    roll = dice.map((d, i) => { const yaw = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), (i ? 0.7 : -0.4) + vals[i] * 0.3);
      return { d, end: yaw.multiply(dieBase(vals[i])), axis: new THREE.Vector3(i ? -1 : 1, 0.25, i ? 0.5 : -0.7).normalize(), turns: 3 + i,
        from: [0.15 + i * 0.12, DICE.felt + 0.45, 0.75], wall: [-0.05 + i * 0.22, 0, -0.56 + i * 0.03], to: [TO[i][0], 0, TO[i][1]], t0: t0 + i * 70, value: vals[i] }; });
    T.busyUntil = t0 + 70 + DICE_MS + 60; T.rolled = vals;
  };
  const q = new THREE.Quaternion();
  T.step = (now) => { chips.step(now); if (!roll) return; let done = true;
    for (const r of roll) { const t = Math.min(1, Math.max(0, (now - r.t0) / DICE_MS)); if (t < 1) done = false;
      const [x, y, z] = dicePath(t, r.from, r.wall, r.to, DICE.felt, DICE.size); r.d.position.set(x, y, z);
      q.setFromAxisAngle(r.axis, r.turns * Math.PI * 2 * Math.pow(1 - t, 2.4)); r.d.quaternion.copy(r.end).premultiply(q); }
    if (done) roll = null; };
  T.topFaces = () => dice.map(d => { const up = new THREE.Vector3(0, 1, 0), N = { 3: [1, 0, 0], 4: [-1, 0, 0], 1: [0, 1, 0], 6: [0, -1, 0], 2: [0, 0, 1], 5: [0, 0, -1] };
    let best = 0, bv = -2; for (const v in N) { const n = new THREE.Vector3(...N[v]).applyQuaternion(d.quaternion); if (n.dot(up) > bv) { bv = n.dot(up); best = +v; } } return best; });
  T.bet = (amount, choice) => { const sp = DICE_SPOT[choice] || DICE_SPOT.seven; return chips.place(amount, sp[0], sp[1], DICE_SPOT.home); };
  T.settle = (outcome, profit) => settleChips(T, chips, outcome, profit, DICE_SPOT.tray, DICE_SPOT.home);
}
// ---------- slots ----------
function buildSlots(T, low) {
  const img = reelCanvas(), base = tex(img, low); base.wrapS = base.wrapT = THREE.RepeatWrapping; base.repeat.set(1, 3 / 7);
  const geo = new THREE.PlaneGeometry(REEL.w, REEL.h), mx = T.slot * SLOT_PITCH;
  const reels = [0, 1, 2].map(k => { const t = base.clone(); t.needsUpdate = true; t.offset.y = reelOffset([0, 2, 3][k]); const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: t })); m.position.set(mx + (k - 1) * REEL.dx, REEL.y, REEL.z); T.group.add(m); return m; });
  // Shared edge rails mark only the middle row. Illuminate a paid result
  // after all three reels have come to rest, including two-symbol returns.
  const frame=new THREE.Group(), rail=new THREE.BoxGeometry(.754,.009,.009);
  const brass=new THREE.MeshBasicMaterial({color:0xe9b550,toneMapped:false});
  for(const v of [-1,1]){
    const edge=new THREE.Mesh(rail,brass);
    edge.position.set(mx,REEL.y+v*REEL.h/6,REEL.z+.009);frame.add(edge);
  }
  frame.name='centre_payline';T.group.add(frame);
  let spin = null, paid=false;
  // [v669] BANKSY pt2960u: a real 3D lever on the machine's right side: tap it to play; it swings down and back, THEN the reels spin
  const lever = new THREE.Group(); lever.name = 'slot_lever'; lever.position.set(mx + 0.37, REEL.y - 0.12, REEL.z + 0.06);
  { const gold = new THREE.MeshBasicMaterial({ color: 0xc9a14a }), arm = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.34, 8), gold); arm.position.y = 0.17; lever.add(arm);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.04, low ? 10 : 14, low ? 8 : 10), new THREE.MeshBasicMaterial({ color: 0xc0262d })); knob.position.y = 0.35; lever.add(knob);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.05, 10), gold); hub.rotation.z = Math.PI / 2; lever.add(hub);
    const hit = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.46, 0.16), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.002, depthWrite: false })); hit.position.y = 0.2; lever.add(hit); }   // hit box opacity not 0: the tap ray skips fully clear meshes
  T.group.add(lever); T.lever = lever; let pull = 0;
  T.pullLever = () => { pull = performance.now(); };
  T.show = (st) => {   // st: { reels: ['seven', ...] }
    paid=slotsMult(st.reels||[])>0;
    brass.color.setHex(0xe9b550);
    const want = (st.reels || []).map(s => Math.max(0, SLOT_SYMS.indexOf(String(s).toLowerCase()))); if (want.length < 3) return; if (performance.now() - pull > 700) pull = performance.now(); const t0 = pull + 420;   // the reels start once the lever is down
    spin = reels.map((m, k) => { const from = m.material.map.offset.y, to = reelOffset(want[k]), turns = 3 + k; let d = ((from - to) % 1 + 1) % 1; return { m, from, dist: turns + d, t0: t0 + k * 60, dur: 1200 + k * 480 }; });
    T.busyUntil = t0 + 2 * 60 + 1200 + 2 * 480 + 80; T.want = want;
  };
  T.step = (now) => { { const u = (now - pull) / 700; lever.rotation.x = u > 0 && u < 1 ? 1.1 * Math.sin(Math.PI * Math.min(1, u * 1.15)) : 0; }
    if (!spin) return; let done = true; for (const s of spin) { const t = Math.max(0, (now - s.t0) / s.dur); if (t < 1) done = false; s.m.material.map.offset.y = (((s.from - s.dist * reelEase(t, s.dist)) % 1) + 1) % 1; } if (done) {spin = null;brass.color.setHex(paid?0x65ffbd:0xe9b550);} };
  T.reelSyms = () => reels.map(m => { const o = m.material.map.offset.y; let bi = 0, bd = 9; for (let i = 0; i < 7; i++) { const d = Math.abs(((reelOffset(i) - o + 1.5) % 1) - 0.5); if (d < bd) { bd = d; bi = i; } } return SLOT_SYMS[bi]; });
  T.focus = [mx, REEL.y - 0.2, 0];
}

// the hall calls this once (after the kit is placed): one 3D table per blackjack / dice / slots station
export function addTables3d(K, parent, opts) {   // [v659] opts.jobs = true: return one build job per table
  if (!TABLE3D_ON || (TABLES.size && !(opts && opts.jobs))) return TABLES.size;
  try {
    const low = !!K?.low, list = matchStations(K?.placements || [], K?.club?[...CASINO_TABLES,...CASINO_WING_TABLES,...CLUB_SLOTS]:undefined);
    const jobs = list.map(s => () => { if (TABLES.has(s.id)) return;
      // Shared rooms have their own server snapshots. Never replay a private game on their felt.
      if(K.club && (s.id==='casino_blackjack_2'||s.id==='casino_dice_2'))return;
      const [, px, pz, yaw] = s.p, group = new THREE.Group(); group.name = 'table3d_' + s.id; group.position.set(px, s.p[4] || 0, pz); group.rotation.y = yaw;
      const T = { id: s.id, game: s.game, title: s.title, slot: s.slot, group, view: false, busyUntil: 0, sayUntil: 0, lastPlay: 0, setView(on) { T.view = !!on; if (T.sign) T.sign.visible = !on && performance.now() < T.sayUntil; } };
      if (s.game === 'blackjack') { buildBlackjack(T, low); T.focus = [0, BJ.felt, 0.68]; T.span = 1.6; /* [casino2] closer: the cards read on a phone */ }
      else if (s.game === 'dice') { buildDice(T, low); T.focus = [0, DICE.felt, 0.0]; T.span = 2.2; }
      else { buildSlots(T, low); T.span = 1.45; }   // [v669] wide enough to show the lever
      T.sign = signFor(T, low); T.sign.position.set(s.game === 'slots' ? T.slot * SLOT_PITCH : 0, s.game === 'slots' ? 2.95 : 1.75, s.game === 'slots' ? 0.3 : 0.2); group.add(T.sign);
      // the per-frame hook rides an invisible 1-triangle mesh (onBeforeRender only fires while the table is in view)
      const hook = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.001, 0, 0, 0, 0.001, 0], 3)), new THREE.MeshBasicMaterial({ visible: true, transparent: true, opacity: 0, depthWrite: false }));
      hook.position.set(T.focus[0], (T.focus[1] || 1) + 0.3, T.focus[2]); hook.frustumCulled = false; hook.renderOrder = 9;
      const v = new THREE.Vector3();
      hook.onBeforeRender = (r, sc, cam) => { const now = performance.now();
        // [v669] the casino sits under a frozen static-world root (opt.js / villageBuild settle set matrixAutoUpdate=false): cards, dice, chips and the lever never moved on screen. Re-enable it for this table's group.
        if (!T.group.matrixAutoUpdate || !T._sent || !T._sent.matrixAutoUpdate) { T.group.userData.live = true; let last = null; T.group.traverse(o => { o.matrixAutoUpdate = true; last = o; }); T._sent = last; }
        T.step?.(now); if (T.sign.visible && now > T.sayUntil) T.sign.visible = false;
        if (now - (T._near || 0) > 1000) { T._near = now; group.getWorldPosition(v); if (v.distanceTo(cam.position) < 16) feedSeen(); } };
      group.add(hook); (parent || K.lods[0]).add(group); TABLES.set(s.id, T);
    });
    if (opts && opts.jobs) return jobs;
    for (const j of jobs) j();
    return TABLES.size;
  } catch (e) { console.warn('[casino] 3d tables', e); return 0; }
}

// a result (yours from js/casino/ui.js, or a bystander's from the feed) -> the table. The sign only lights up once the table is at rest.
export function playOn(id, game, res, who = '') {
  const T = TABLES.get(id); if (!T || !res) return false; const d = res.detail || res;
  const later = (fn) => setTimeout(fn, settledIn(T) + 80);
  if (game === 'blackjack') { const fin = !!(res.finished || d.finished) && !['deal', 'playing'].includes(String(res.outcome || '')); T.show({ player: d.player || res.player || [], dealer: d.dealer || res.dealer || [] }); if (fin) { later(() => T.say(who || 'BLACKJACK', outcomeLine(res, d))); const mark = performance.now(); setTimeout(() => { if (T.lastPlay <= mark + 1 && !T.view) T.collect?.(); }, settledIn(T) + 15000); } }
  else if (game === 'dice') { const dice = d.dice || res.dice; if (!dice) return false; T.show({ dice }); later(() => T.say(who || "DEAD MAN'S DICE", dice[0] + ' + ' + dice[1] + ' = ' + (dice[0] + dice[1]) + ' · ' + outcomeLine(res, d))); }
  else if (game === 'slots') { const reels = d.reels || res.reels; if (!reels) return false; T.show({ reels }); later(() => T.say(who || 'TREASURE SLOTS', outcomeLine(res, d))); }
  T.lastPlay = performance.now(); return true;
}
const outcomeLine = (res, d) => { const o = String(res.outcome || d.outcome || '').toLowerCase(); return o === 'push' ? 'PUSH' : o === 'blackjack' ? 'BLACKJACK!' : o === 'bust' ? 'BUST' : /win/.test(o) || (res.delta > 0) ? 'WINS' : 'NO LUCK'; };
export const clearTable = (id) => { const T = TABLES.get(id); try { T?.clear?.(); } catch {} };

// ---------- the bystander feed (pvp casino_feed; read only) ----------
// [casino2] polled every 3 s only while a working table is drawn near you (the tables only exist / draw inside the casino), stops 15 s
// after; the server's clock (reply 'now') is used for 'since' so a phone clock that is off doesn't hide plays; a failure backs off 60 s.
const FEED = { caller: null, off: false, seenAt: 0, busy: false, mine: new Map(), timer: 0, since: 0, skew: null, fails: 0, backoff: 0 };
export function setFeedCaller(fn) { FEED.caller = typeof fn === 'function' ? fn : null; }
export const markMine = (id) => FEED.mine.set(id, Date.now());
export const feedReset = () => { FEED.mine.clear(); FEED.since = 0; };   // tests
export const feedState = () => ({ off: FEED.off, since: FEED.since, polling: !!FEED.timer, fails: FEED.fails });
function feedSeen() { FEED.seenAt = Date.now(); if (!FEED.timer && !FEED.off) { FEED.timer = setInterval(feedTick, 3000); feedTick(); } }
async function feedTick() {
  if (Date.now() - FEED.seenAt > 15000) { clearInterval(FEED.timer); FEED.timer = 0; return; }
  if (FEED.off || FEED.busy || Date.now() < FEED.backoff || (typeof document !== 'undefined' && document.hidden)) return;
  FEED.busy = true;
  try {
    if (!FEED.caller) { const m = await import('../pvpSave.js'); if (typeof m.invApi === 'function') FEED.caller = (a, b) => m.invApi(a, b); }
    const r = await FEED.caller?.('casino_feed', {});
    if (!r || r.ok === false || !Array.isArray(r.plays)) { if (/bad action|unknown/i.test(String(r?.error || ''))) FEED.off = true; else FEED.backoff = Date.now() + 60000; FEED.fails++; return; }
    FEED.fails = 0; if (typeof r.now === 'number') FEED.skew = r.now - Date.now(); applyFeed(r.plays, r.now);
  } catch { FEED.backoff = Date.now() + 60000; FEED.fails++; } finally { FEED.busy = false; }
}
export function applyFeed(plays, now) {
  const srvNow = typeof now === 'number' ? now : Date.now() + (FEED.skew || 0);
  if (!FEED.since) FEED.since = srvNow - 6000;   // first poll: only what just happened
  let shown = 0; const fresh = plays.filter(p => p && p.at > FEED.since && TABLES.has(p.table)).sort((a, b) => a.at - b.at);
  for (const p of fresh) { FEED.since = Math.max(FEED.since, p.at); const mine = FEED.mine.get(p.table); if (mine && Math.abs(p.at - (mine + (FEED.skew || 0))) < 12000) continue;
    const T = TABLES.get(p.table); if (T.view) continue; if (playOn(p.table, p.game, { ...(p.detail || {}), outcome: p.outcome, finished: p.outcome !== 'deal', detail: p.detail }, String(p.n || 'PIRATE').slice(0, 16))) shown++; }
  return shown;
}

// ---------- the table view (camera over the real table; taps on the table = the main button) ----------
export function enterTable3dView({ id, tableView, onTap, insetBottom = 0.46 }) {
  try { globalThis.__ensureCasinoTables?.(); } catch {}   // [v659]
  const T = TABLES.get(id), cam = tableView?.camera, W = tableView?.walker?.w, canvas = tableView?.canvas; if (!T || !cam || !W || !canvas) return null;
  // First person stays at the physical station. Only the HUD can submit a play.
  if (tableView.worldEye) {
    let active = true; tableView.lock?.(true); T.setView(true); document.body.classList.add('pfp-seated');
    return { table: T, exit() { if (!active) return; active = false; T.setView(false); tableView.lock?.(false); document.body.classList.remove('pfp-seated'); } };
  }
  const dummy = new THREE.PerspectiveCamera(), tgt = new THREE.Vector3(), pos = new THREE.Vector3(), ez = new THREE.Vector3(), ray = new THREE.Raycaster();
  const prev = W.camHook || null; let alive = true;
  const goal = () => {
    const G = T.group; G.updateWorldMatrix(true, false); const H = innerHeight || 800, asp = (innerWidth || 400) / H, tn = Math.tan(THREE.MathUtils.degToRad(cam.fov || 50) / 2);
    let portrait = asp < 1, f = portrait ? Math.max(0.4, 1 - (T.game === 'slots' ? 0.12 : insetBottom)) : 1, span = (T.span || 3) * (portrait && T.game === 'slots' ? 0.8 : 1);   // [v669] phone: the reels and the lever centred, not pushed off the top
    let pfx = 0; if (portrait) { const a0 = THREE.MathUtils.degToRad(T.game === 'slots' ? 12 : 58), fit = (w, h) => 1.08 * Math.max(w, h * asp / (Math.sin(a0) + 0.9 * asp * Math.cos(a0)));   // [v670] BANKSY pt2969u: phone portrait shows the WHOLE table: fit its bounds to the screen width and height from the FOV
      if (T.game === 'blackjack') span = fit(2.35, 1.7); else if (T.game === 'dice') span = fit(2.5, 1.8); else { span = fit(1.25, 1.3); pfx = 0.04; f = 0.8; } }
    G.localToWorld(tgt.set(T.focus[0] + pfx, T.focus[1], T.focus[2])); ez.set(0, 0, 1).transformDirection(G.matrixWorld);
    const a = THREE.MathUtils.degToRad(T.game === 'slots' ? 12 : 58), d = Math.max(1.2, (span / 2) / (tn * Math.min(asp, 1.6)) * (portrait ? 1 : 0.8));
    pos.copy(tgt).addScaledVector(ez, d * Math.cos(a)); pos.y += d * Math.sin(a);
    if (portrait) { const shift = (1 - f) * d * tn; tgt.y -= shift * Math.cos(a); tgt.addScaledVector(ez, shift * Math.sin(a)); pos.y -= shift * Math.cos(a); pos.addScaledVector(ez, shift * Math.sin(a)); }
    dummy.position.copy(pos); dummy.up.set(0, 1, 0); dummy.lookAt(tgt);
  };
  W.camHook = (dt) => { if (!alive) return; goal(); const k = 1 - Math.exp(-Math.min(0.1, dt || 0.016) * 5); cam.position.lerp(pos, k); cam.quaternion.slerp(dummy.quaternion, k);
    if (W.joy) { W.joy.on = false; W.joy.x = 0; W.joy.y = 0; } if (W.keys) for (const c in W.keys) W.keys[c] = false; };
  tableView.lock?.(true); T.setView(true); document.body.classList.add('pfp-seated');
  const body = W.body && W.body.isObject3D ? W.body : null, bodyVis = body ? body.visible : true; if (body) body.visible = false;   // [v669] your own pirate stood between the camera and the felt
  let down = null; const own = (e) => e.target === canvas;
  const onDown = (e) => { if (!own(e)) return; e.stopImmediatePropagation(); down = { x: e.clientX, y: e.clientY, t: performance.now() }; };
  const onUp = (e) => { if (!own(e)) return; e.stopImmediatePropagation(); const d0 = down; down = null; if (!d0 || Math.hypot(e.clientX - d0.x, e.clientY - d0.y) > 12 || performance.now() - d0.t > 700) return;
    const r = canvas.getBoundingClientRect(); ray.setFromCamera({ x: ((e.clientX - r.left) / r.width) * 2 - 1, y: -(((e.clientY - r.top) / r.height) * 2 - 1) }, cam);
    const hit = ray.intersectObject(T.group, true).find(h => h.object.isMesh && h.object.material?.visible !== false && h.object.material?.opacity !== 0); if (hit || T.game !== 'slots') onTap?.(); };
  const stop = (e) => { if (own(e)) e.stopImmediatePropagation(); };
  const ev = [['pointerdown', onDown], ['pointerup', onUp], ['pointermove', stop], ['mousedown', stop], ['mouseup', stop], ['click', stop], ['touchstart', stop], ['touchend', stop], ['wheel', stop], ['contextmenu', stop]];
  for (const [n, fn] of ev) addEventListener(n, fn, { capture: true, passive: false });
  return { table: T, exit() { if (!alive) return; alive = false; for (const [n, fn] of ev) removeEventListener(n, fn, { capture: true }); W.camHook = prev; if (body) body.visible = bodyVis; document.body.classList.remove('pfp-seated'); T.setView(false); tableView.lock?.(false); } };
}
