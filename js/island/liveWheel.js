// [Emerly] LIVE ROULETTE v654 (BANKSY t2919u "make it a physical table in the casino they can walk up to and see spinning like Rob Run"):
// the hall's main roulette table IS the game. On the table (table-local frame, x along the felt, +z the players' side, y up; the group sits in the hall frame):
//  - a printed 157-spot felt panel (tap target when you are at the table), a highlight layer (the spot you point at, the winning number),
//  - a turning pocket ring + the ball that drops into the server's number (same round clock for everybody, js/casino/liveStore.js),
//  - everyone's chips as instanced stacks in their colour (one InstancedMesh), the dolly on the winning number,
//  - a billboard sign above the table: phase + countdown, last numbers, who is betting.
// Cheap: 2 small canvases + 1 sprite canvas, 1 InstancedMesh, ~8 meshes, all animated from one onBeforeRender (nothing runs when off screen).
// ?livewheel=0 = none (the table is the plain printed one + the pop-up).
import * as THREE from 'three';
import {casinoTownToLocal} from './casinoParcel.js';
import { CASINO_TABLES, CASINO_WING_TABLES } from './casinoData.js';
import { feltChips, betsOfRound, payOf, WHEEL, colorOf, covers, anchorOf, clock, spotLabel, layoutTotal, PLAYER_COLORS, MINE_COLOR, CHIP_COLORS, denomSplit, stackChips, CW, CH, LX0, LZ0, PADM, PW, PH, FELT_TOP, WHEEL_X, PANEL_CX, PANEL_CZ, toLocal, fromLocal } from '../casino/liveRoulette.js';
import * as L from '../casino/liveStore.js';

export { CW, CH, LX0, LZ0, PADM, PW, PH, FELT_TOP, WHEEL_X, PANEL_CX, PANEL_CZ, toLocal, fromLocal };
let TABLE = null; const LIVE_TABLES = []; const RING_LIFT = 0.012;
// [Emerly casino3d] every roulette table (main hall + the two in the High Seas room) shows the same shared round; id = the station (casinoData) -> its table
export const liveTables = () => LIVE_TABLES;
// [v659] pause / resume the built tables (hidden = not drawn, their onBeforeRender stops, so the live polling idles too)
export function setLiveTablesVisible(on) { for (const T of LIVE_TABLES) T.group.visible = !!on; }
export function liveWheelJobs(K, parent) { return addLiveWheel(K, parent, { jobs: true }) || []; }
export const getLiveTable = (id) => { if (!id || LIVE_TABLES.length < 2) return TABLE; const st = [...CASINO_TABLES, ...CASINO_WING_TABLES].find(s => s.id === id); if (!st) return TABLE;
  const [x,z]=casinoTownToLocal(st.at.lx,st.at.lz); let b = TABLE, bd = 1e9; for (const T of LIVE_TABLES) { const d = Math.hypot(T.pl[1] - x, T.pl[2] - z); if (d < bd) { bd = d; b = T; } } return b; };

// ---- the printed felt (cell units -> canvas px) ----
function frame(W, H) { return { X: (fx) => (PADM + (fx + 1) * CW) / PW * W, Y: (fy) => (PADM + fy * CH) / PH * H }; }
// [v658] a label sized to its cell: the largest font (up to maxPx) whose text fits the box with padding on every side
export function fitFont(g, txt, w, h, maxPx, pad = 0.14) {
  const base = 100; g.font = '700 ' + base + 'px Georgia'; const tw = Math.max(1e-3, g.measureText(String(txt)).width);
  const byW = (w * (1 - 2 * pad)) / tw * base, byH = h * (1 - 2 * pad) / 0.74;   // Georgia caps are about 0.7 em tall
  return Math.max(4, Math.min(maxPx, byW, byH));
}
export function paintFelt(g, W, H, upright = false) {
  const { X, Y } = frame(W, H), fs = H * 0.115;
  g.fillStyle = '#0f5a2e'; g.fillRect(0, 0, W, H); g.lineJoin = 'round';
  g.strokeStyle = '#d9b45a'; g.lineWidth = H * 0.012; g.strokeRect(H * 0.012, H * 0.012, W - H * 0.024, H - H * 0.024);
  g.lineWidth = Math.max(1, H * 0.005); g.strokeStyle = '#e8d9a8'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const box = (x0, y0, x1, y1, fill, txt, f) => { g.fillStyle = fill; g.fillRect(X(x0), Y(y0), X(x1) - X(x0), Y(y1) - Y(y0)); g.strokeRect(X(x0), Y(y0), X(x1) - X(x0), Y(y1) - Y(y0));
    if (txt) { const w=X(x1)-X(x0),h=Y(y1)-Y(y0),rw=upright?h:w,rh=upright?w:h;
      g.save();g.translate((X(x0)+X(x1))/2,(Y(y0)+Y(y1))/2);if(upright)g.rotate(Math.PI/2);
      g.font='900 100px Arial';const px=Math.min(rw*.88/Math.max(1,g.measureText(txt).width)*100,rh*.90,(f||fs)*1.65);
      g.fillStyle='#fffdf5';g.font='900 '+px.toFixed(2)+'px Arial';g.fillText(txt,0,0);g.restore(); } };   // [v658] labels fitted to their box
  box(-1, 0, 0, 3, '#1f8a3b', '0');
  for (let c = 0; c < 12; c++) for (let r = 0; r < 3; r++) { const n = 3 * c + 3 - r; box(c, r, c + 1, r + 1, colorOf(n) === 'red' ? '#a3121c' : '#141418', String(n)); }
  for (let k = 1; k <= 3; k++) box(12, 3 - k, 13, 4 - k, '#0f5a2e', '2:1', fs * 0.62);
  ['1ST 12', '2ND 12', '3RD 12'].forEach((t, d) => box(4 * d, 3.12, 4 * d + 4, 3.6, '#0f5a2e', t, fs * 0.62));
  ['1-18', 'EVEN', 'RED', 'BLACK', 'ODD', '19-36'].forEach((t, i) => box(2 * i, 3.6, 2 * i + 2, 4.2, i === 2 ? '#a3121c' : i === 3 ? '#141418' : '#0f5a2e', t, fs * 0.62));
}
const OUT = { low: [0, 3.6, 2, 4.2], even: [2, 3.6, 4, 4.2], red: [4, 3.6, 6, 4.2], black: [6, 3.6, 8, 4.2], odd: [8, 3.6, 10, 4.2], high: [10, 3.6, 12, 4.2] };
export function paintOver(g, W, H, { hover, win }) {
  g.clearRect(0, 0, W, H); const { X, Y } = frame(W, H), cov = hover ? new Set(covers(hover) || []) : null;
  const fill = (x0, y0, x1, y1, col) => { g.fillStyle = col; g.fillRect(X(x0), Y(y0), X(x1) - X(x0), Y(y1) - Y(y0)); };
  if (cov) { for (let c = 0; c < 12; c++) for (let r = 0; r < 3; r++) if (cov.has(3 * c + 3 - r)) fill(c, r, c + 1, r + 1, 'rgba(255,240,150,.5)'); if (cov.has(0)) fill(-1, 0, 0, 3, 'rgba(255,240,150,.5)');
    if (OUT[hover]) fill(...OUT[hover], 'rgba(255,240,150,.5)'); else if (/^d\d$/.test(hover)) { const d = +hover[1] - 1; fill(4 * d, 3.12, 4 * d + 4, 3.6, 'rgba(255,240,150,.5)'); } else if (/^c\d$/.test(hover)) { const k = +hover[1]; fill(12, 3 - k, 13, 4 - k, 'rgba(255,240,150,.5)'); } }
  if (win != null) { const [x0, y0, x1, y1] = win === 0 ? [-1, 0, 0, 3] : [Math.floor((win - 1) / 3), 2 - ((win - 1) % 3), Math.floor((win - 1) / 3) + 1, 3 - ((win - 1) % 3)];
    fill(x0, y0, x1, y1, 'rgba(255,215,90,.55)'); g.strokeStyle = '#ffe27a'; g.lineWidth = H * 0.016; g.strokeRect(X(x0) + 2, Y(y0) + 2, X(x1) - X(x0) - 4, Y(y1) - Y(y0) - 4); }
}

export function addLiveWheel(K, parent, opts) {   // [v659] opts.jobs = true: return one build job per roulette table (the lazy casino builds them across frames)
  try {
    if (typeof location !== 'undefined' && /[?&]livewheel=0(&|$)/.test(location.search)) return null;
    const f = K?.kit?.felts?.roulette, list = (K?.placements || []).filter(p => p[0] === 'roulette');
    if (!f || !list.length || TABLE) return TABLE;
    const low = !!K.low, main = list.reduce((a, p) => (p[2] > a[2] ? p : a));   // the main hall's table (the wing tables sit far back: building z << 0)
    const jobs = list.map(pl => () => { if (LIVE_TABLES.some(T => T.pl === pl)) return; const T = buildOne(pl, pl === main); if (T) LIVE_TABLES.push(T); TABLE = LIVE_TABLES.find(T => T.main) || LIVE_TABLES[0] || null; });
    if (opts && opts.jobs) return jobs;
    for (const j of jobs) j();
    return TABLE;
    function buildOne(pl, isMain) {
    const [, px, pz, yaw] = pl;
    const group = new THREE.Group(); group.name = isMain ? 'live_roulette_table' : 'live_roulette_table_wing'; group.position.set(px, 0, pz); group.rotation.y = yaw;
    const cvs = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
    const tex = (c) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = low ? 2 : 8; return t; };
    const polyOff = (n) => ({ polygonOffset: true, polygonOffsetFactor: -n, polygonOffsetUnits: -2 * n });
    // felt panel + highlight layer
    const FW = low ? 768 : 1024, FH = Math.round(FW * PH / PW), feltC = cvs(FW, FH); paintFelt(feltC.getContext('2d'), FW, FH);
    const geoP = () => { const g = new THREE.PlaneGeometry(PW, PH); g.rotateX(-Math.PI / 2); return g; };
    const felt = new THREE.Mesh(geoP(), new THREE.MeshBasicMaterial({ map: tex(feltC), color: 0xf5f0dc, ...polyOff(5) })); felt.name = 'live_roulette_felt'; felt.position.set(PANEL_CX, FELT_TOP + 0.004, PANEL_CZ); felt.renderOrder = 2;
    const overC = cvs(512, Math.round(512 * PH / PW)), overG = overC.getContext('2d'), overT = tex(overC);
    const over = new THREE.Mesh(geoP(), new THREE.MeshBasicMaterial({ map: overT, transparent: true, depthWrite: false, ...polyOff(6) })); over.name = 'live_roulette_hilite'; over.position.set(PANEL_CX, FELT_TOP + 0.0045, PANEL_CZ); over.renderOrder = 3;
    // the turning pocket ring (over the static bowl's pockets; its fixed ball is hidden under it) + the ball
    const rc = cvs(512, 512), g = rc.getContext('2d'), A = (Math.PI * 2) / 37, S = 256 / 0.43; g.translate(256, 256);
    WHEEL.forEach((n, i) => { const a0 = i * A - A / 2 - Math.PI / 2, a1 = a0 + A; g.beginPath(); g.arc(0, 0, 0.43 * S, a0, a1); g.arc(0, 0, 0.27 * S, a1, a0, true); g.closePath();
      g.fillStyle = n === 0 ? '#1f8a3b' : colorOf(n) === 'red' ? '#b3202a' : '#16161a'; g.fill(); g.strokeStyle = '#d9b45a'; g.lineWidth = 3; g.stroke();
      g.save(); g.rotate(i * A); g.fillStyle = '#fff'; g.font = '900 32px Arial'; g.textAlign = 'center'; g.fillText(String(n), 0, -0.385 * S + 9); g.restore(); });
    const rotor = new THREE.Mesh((() => { const r = new THREE.RingGeometry(0.27, 0.43, low ? 40 : 64, 1); r.rotateX(-Math.PI / 2); return r; })(), new THREE.MeshBasicMaterial({ map: tex(rc), ...polyOff(3) })); rotor.name = 'live_roulette_rotor'; rotor.position.y = RING_LIFT;   // [v668] lifted clear of the static bowl's printed pocket ring, which was drawing OVER it on phones (a still ring: the wheel looked stopped and the ball sat on the wrong number)
    const holder = new THREE.Group(); holder.name = 'live_roulette_wheel'; holder.position.set(WHEEL_X, 1.0075, 0); holder.add(rotor);
    const ballC = cvs(64, 32), bg = ballC.getContext('2d'); bg.fillStyle = '#f4f1e8'; bg.fillRect(0, 0, 64, 32); bg.fillStyle = '#9a8f78'; bg.fillRect(0, 14, 64, 4); bg.fillRect(15, 0, 3, 32); bg.fillRect(47, 0, 3, 32);   // a faint seam so the roll is visible
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.02, low ? 10 : 14, low ? 8 : 10), new THREE.MeshBasicMaterial({ map: tex(ballC), color: 0xffffff })); ball.name = 'live_roulette_ball'; ball.visible = false; holder.add(ball);
    // [v655] chips: the decorative chips' size (radius 0.045, 0.016 thick), one chip per chip placed, coloured by denomination; a thin
    // player-coloured ring under each stack says whose it is. Two InstancedMeshes, rebuilt only when the bets change.
    const MAXC = low ? 900 : 1800, CR = 0.045, CT = 0.016, MAXST = 8;
    const chipGeo = new THREE.CylinderGeometry(CR, CR, CT, low ? 10 : 16);
    const chips = new THREE.InstancedMesh(chipGeo, new THREE.MeshBasicMaterial({ color: 0xffffff }), MAXC); chips.name = 'live_roulette_chips'; chips.count = 0; chips.frustumCulled = false;
    chips.instanceMatrix.setUsage(THREE.DynamicDrawUsage); chips.setColorAt(0, new THREE.Color(1, 1, 1));
    const ringGeo = new THREE.RingGeometry(CR * 1.04, CR * 1.34, low ? 12 : 20); ringGeo.rotateX(-Math.PI / 2);
    const rings = new THREE.InstancedMesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -7, polygonOffsetUnits: -14 }), MAXST * 60); rings.name = 'live_roulette_chip_rings'; rings.count = 0; rings.frustumCulled = false;
    rings.instanceMatrix.setUsage(THREE.DynamicDrawUsage); rings.setColorAt(0, new THREE.Color(1, 1, 1));
    // the dolly
    const dolly = new THREE.Group(); dolly.name = 'live_roulette_dolly'; dolly.visible = false;
    const dm = new THREE.MeshBasicMaterial({ color: 0xffd34a }); const cone = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.085, 10), dm); cone.position.y = 0.045; const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.008, 12), dm); ring.position.y = 0.004; const top = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), dm); top.position.y = 0.092; dolly.add(cone, ring, top);
    // the sign (billboard)
    const sc = cvs(512, 200), sg = sc.getContext('2d'), st = tex(sc); st.anisotropy = 1;
    const sign = new THREE.Sprite(new THREE.SpriteMaterial({ map: st, transparent: true, depthWrite: false, fog: false })); sign.name = 'live_roulette_sign'; sign.scale.set(1.75, 0.683, 1); sign.position.set(0, 1.98, 0.1);
    group.add(felt, over, holder, chips, rings, dolly, sign); (parent || K.lods[0]).add(group);

    const originalFelt= felt.material.map; let portraitFelt=null;
    const ballAxis = new THREE.Vector3(); const T = { main: isMain, pl, group, felt, sign, holder, view: false, setView(on) { T.view = !!on; sign.visible = !on; if(!on)T.setPortrait(false); }, setPortrait(on){
      if(on&&!portraitFelt){const c=cvs(FW,FH);paintFelt(c.getContext('2d'),FW,FH,true);portraitFelt=tex(c);}
      const map=on?portraitFelt:originalFelt;if(felt.material.map!==map)felt.material.map=map;
    } };
    const POS = (n) => (n === 0 ? [-0.5, 1.5] : [Math.floor((n - 1) / 3) + 0.5, 2.5 - ((n - 1) % 3)]);
    const m4 = new THREE.Matrix4(), col = new THREE.Color(), v = new THREE.Vector3(), QI = new THREE.Quaternion();
    let lastVer = -1, lastRound = -1, lastOver = '', lastSign = '', lastT = 0, lastFelt = '';
    const DEALER_X = 0.62, DEALER_Z = -0.02;   // the dealer's side: the wheel end of the table
    const hexCol = (h) => col.set(h);
    function rebuild(c) {
      const S0 = L.S, rows = new Map();   // spot -> Map(player key -> { color, amt })
      const put = (spot, key, color, amt) => { const e = rows.get(spot) || new Map(); const o = e.get(key); if (o) o.amt += amt; else e.set(key, { color, amt }); rows.set(spot, e); };
      const FC = feltChips(c, S0, L.ballSettled()), bets = betsOfRound(S0, FC.round);   // [v658] the round's chips stay on the felt until after the winner; cached if the server stopped listing them
      const mine = new Map(); for (const b of bets) { if (b.me) for (const [s, a] of b.bets || []) mine.set(s, (mine.get(s) || 0) + a); }
      for (const [s, a] of (S0.placed.get(c.round) || [])) mine.set(s, Math.max(mine.get(s) || 0, a));
      for (const [s, a] of S0.pending) mine.set(s, (mine.get(s) || 0) + a);
      if (S0.flightBets && FC.round === clock(L.serverNow()).round) for (const [s, a] of S0.flightBets) mine.set(s, Math.max(mine.get(s) || 0, (S0.placed.get(c.round)?.get(s) || 0) + a));   // [v669] sent, not answered yet
      for (const b of bets) { if (b.me) continue; for (const [s, a] of b.bets || []) put(s, 'k' + b.k, PLAYER_COLORS[b.k % PLAYER_COLORS.length], a); }
      for (const [s, a] of mine) put(s, 'me', MINE_COLOR, a);
      const myD = S0.denoms.get(c.round) || new Map();
      let n = 0, nr = 0;
      for (const [spot, ents] of rows) { const an = anchorOf(spot); if (!an) continue; const [bx, bz] = toLocal(an[0], an[1]), arr = [...ents.entries()].slice(0, MAXST);
        arr.forEach(([key, e], i) => {
          let den = null, ordered = false;
          if (key === 'me') { const d = [...(myD.get(spot) || []), ...(S0.pendingD.get(spot) || [])]; if (d.length && d.reduce((x, y) => x + y, 0) === e.amt) { den = d; ordered = true; } }
          if (!den) den = denomSplit(e.amt);
          const stack = stackChips(den, 12, ordered), lose = FC.sweep > 0 && FC.number != null && payOf(spot, e.amt, FC.number) === 0;
          // several players on one spot: stacks side by side, offset along the cell's long side
          const k = arr.length, sc = k > 1 ? 0.8 : 1, x = bx, z = bz + (i - (k - 1) / 2) * (k > 1 ? 0.076 : 0);   // side by side along the cell's long side, a bit smaller
          if (lose && FC.sweep >= 1) return;   // swept off
          const dxs = lose ? FC.sweep * (DEALER_X - x) : 0, dzs = lose ? FC.sweep * (DEALER_Z - z) : 0, vs = lose ? 1 - FC.sweep * 0.85 : 1;   // losers slide toward the dealer (+x, the wheel end) and shrink away
          if (nr < rings.instanceMatrix.count) { m4.compose(new THREE.Vector3(x + dxs, FELT_TOP + 0.0052, z + dzs), QI, new THREE.Vector3(sc * vs, 1, sc * vs)); rings.setMatrixAt(nr, m4); rings.setColorAt(nr, hexCol(e.color)); nr++; }
          stack.forEach((dnm, j) => { if (n >= MAXC) return; m4.compose(new THREE.Vector3(x + dxs, FELT_TOP + 0.0055 + CT / 2 + j * (CT + 0.0008), z + dzs), QI, new THREE.Vector3(sc * vs, 1, sc * vs)); chips.setMatrixAt(n, m4); chips.setColorAt(n, hexCol(CHIP_COLORS[dnm] || '#6b7b8c')); n++; });
        }); }
      chips.count = n; chips.instanceMatrix.needsUpdate = true; if (chips.instanceColor) chips.instanceColor.needsUpdate = true;
      rings.count = nr; rings.instanceMatrix.needsUpdate = true; if (rings.instanceColor) rings.instanceColor.needsUpdate = true;
    }
    function signText(c) {
      const S0 = L.S, n = L.ballSettled() && S0.fetchedRound === c.round ? S0.number : null;   // [v658] the sign shows the number only after the ball settles
      if (L.isOff()) return ['ROULETTE OPENS SOON', '#ffd76a'];
      if (c.phase === 'bets') return ['PLACE YOUR BETS  ' + Math.ceil(c.left / 1000), '#ffd76a'];
      if (c.phase === 'rolling') return ['NO MORE BETS', '#ff8a7a'];
      if (n != null) return [n + ' ' + colorOf(n).toUpperCase(), n === 0 ? '#58e08a' : colorOf(n) === 'red' ? '#ff6b6b' : '#ffffff'];
      return ['SPINNING', '#ffd76a'];
    }
    function paintSign(c) {
      const [t, tc] = signText(c), S0 = L.S, hist = (S0.history || []).slice(S0.fetchedRound === c.round && c.phase !== 'bets' && !L.ballSettled() ? 1 : 0).slice(0, 10);
      const names = []; const seen = new Set(); for (const b of (S0.round === c.round ? S0.bets : [])) { const k = b.me ? 'me' : b.k; if (seen.has(k)) continue; seen.add(k); names.push([b.me ? 'YOU' : b.n, b.me ? MINE_COLOR : PLAYER_COLORS[b.k % PLAYER_COLORS.length]]); }
      const key = t + '|' + hist.join(',') + '|' + names.map(x => x[0]).join(','); if (key === lastSign) return; lastSign = key;
      sg.clearRect(0, 0, 512, 200); sg.fillStyle = 'rgba(14,5,2,.82)'; sg.strokeStyle = '#d9b45a'; sg.lineWidth = 5; sg.beginPath(); sg.roundRect ? sg.roundRect(4, 4, 504, 192, 22) : sg.rect(4, 4, 504, 192); sg.fill(); sg.stroke();
      sg.textAlign = 'center'; sg.textBaseline = 'middle'; const size = fitFont(sg,t,466,62,52,.01);
      sg.font = '700 ' + size.toFixed(1) + 'px Georgia'; sg.fillStyle = tc;
      sg.fillText(t,256,hist.length ? 52 : names.length ? 78 : 100,464);
      hist.forEach((n, i) => { const x = 40 + i * 48; sg.beginPath(); sg.arc(x, 112, 20, 0, 7); sg.fillStyle = n === 0 ? '#1f8a3b' : colorOf(n) === 'red' ? '#b3202a' : '#16161a'; sg.fill(); sg.strokeStyle = '#fff8'; sg.lineWidth = 2; sg.stroke(); sg.fillStyle = '#fff'; sg.font = '700 20px Georgia'; sg.fillText(String(n), x, 113); });
      sg.font = '600 22px Georgia'; sg.textAlign = 'left'; const line = names.slice(0, 5), cell = 468 / Math.max(1,line.length); let x = 22; for (const [nm, cc] of line) { sg.fillStyle = cc; sg.beginPath(); sg.arc(x + 8, 164, 8, 0, 7); sg.fill(); sg.fillStyle = '#f6e7c1'; sg.fillText(String(nm).slice(0, 8), x + 22, 165, cell - 29); x += cell; }
      st.needsUpdate = true;
    }
    rotor.onBeforeRender = (r, sc2, cam) => {
      if (!T.view && K.allowLiveTables && !K.allowLiveTables()) return;
      const now = performance.now(); if (now - lastT < 14) return; lastT = now;
      holder.getWorldPosition(v); if (T.view || v.distanceTo(cam.position) < 24) L.seen();
      const c = clock(L.serverNow()), P = L.wheelPose();
      rotor.rotation.y = -P.rotor; rotor.matrixAutoUpdate = true; rotor.updateMatrix(); rotor.matrixWorld.multiplyMatrices(holder.matrixWorld, rotor.matrix);   // [v668] apply the turn THIS frame (and even if a static-world freeze turned auto-updates off): the ring looked still while the ball moved
      if (P.ball == null) ball.visible = false; else { const rr = P.rr ?? 0.4; ball.visible = true; const bx = rr * Math.sin(P.ball), bz = -rr * Math.cos(P.ball), dx = bx - ball.position.x, dz = bz - ball.position.z, dd = Math.hypot(dx, dz);
        if (dd > 1e-6 && dd < 0.2 && ballAxis) { ballAxis.set(dz / dd, 0, -dx / dd); ball.rotateOnWorldAxis(ballAxis, dd / 0.02); }   // [v657] it rolls: turned by the distance it travelled
        ball.position.set(bx, (P.h ?? 0.025) + RING_LIFT, bz); ball.matrixAutoUpdate = true; ball.updateMatrix(); ball.matrixWorld.multiplyMatrices(holder.matrixWorld, ball.matrix);   // [v655] radius + height from the round clock (track, spiral, pocket hops)
      }
      const S0 = L.S, win = S0.fetchedRound === c.round && S0.number != null && c.phase !== 'bets' && L.ballSettled() ? S0.number : null;   // [v658]
      dolly.visible = win != null; if (win != null) { const [fx, fy] = POS(win), [lx, lz] = toLocal(fx, fy); dolly.position.set(lx, FELT_TOP + 0.0045, lz + 0.03); }
      const FC0 = feltChips(c, S0, L.ballSettled()), fk = FC0.round + '|' + FC0.sweep.toFixed(3) + '|' + FC0.number;
      if (S0.ver !== lastVer || c.round !== lastRound || fk !== lastFelt) { lastVer = S0.ver; lastRound = c.round; lastFelt = fk; rebuild(c); }   // [v658] also when the phase / sweep moves
      const ok = (S0.hover || '') + '|' + (win ?? ''); if (ok !== lastOver) { lastOver = ok; paintOver(overG, overC.width, overC.height, { hover: S0.hover, win }); overT.needsUpdate = true; }
      if (!T.view) paintSign(c);
    };
    return T;
    }
  } catch (e) { console.warn('[casino] live table', e); return TABLE; }
}
