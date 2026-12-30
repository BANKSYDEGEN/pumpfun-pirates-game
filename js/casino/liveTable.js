// [Emerly] LIVE ROULETTE panel (BANKSY t2911u/t2912u "like Rob Run": one shared wheel, everyone's chips on the same felt).
// Opened from the E point at the casino hall's roulette table (js/casino/ui.js open('liveroulette')). Booty only: the same gold and the
// same server path as the casino (pvp function casino_table_bet / casino_table_state -> pvp_casino_debit / pvp_casino_settle).
// The server decides the number and pays; this panel only places chips and draws. Server not live yet = "opening soon" + the classic table.
import { fitFont } from '../island/liveWheel.js';   // [v658]
import { betsOfRound, SPOTS, covers, spotLabel, oddsLabel, hitSpot, anchorOf, clock, colorOf, layoutTotal, LIVE_CHIPS, SPOT_CAP, ROUND_CAP, FELT_W, FELT_H, X0, PLAYER_COLORS, WHEEL, BETS_MS, MINE_COLOR } from './liveRoulette.js';
import * as L from './liveStore.js';
import { enterTableView } from './liveView.js';
import { mobileTableView } from './mobileTableView.js';
import { fmtGold, flushSave } from './engine.js';
import { setGoldText } from '../goldFormat.js';
import { denomSplit } from './liveRoulette.js';

const CSS = '.lr-ov{position:fixed;inset:0;z-index:81;display:none;align-items:flex-start;justify-content:center;background:rgba(6,2,1,.82);font-family:Georgia,serif;color:#f6e7c1;-webkit-user-select:none;user-select:none;overflow-y:auto;touch-action:manipulation}'
 + '.lr-ov.on{display:flex}.lr-p{width:min(100vw,760px);box-sizing:border-box;padding:max(8px,env(safe-area-inset-top)) 8px max(10px,env(safe-area-inset-bottom));display:flex;flex-direction:column;gap:7px}'
 + '.lr-top{display:flex;align-items:center;gap:8px}.lr-t{font-weight:700;letter-spacing:.08em;color:#ffd76a;font-size:17px;flex:1}.lr-g{font-size:13px;color:#ffe9a8;position:relative}.lr-pop{position:absolute;right:0;top:100%;font-weight:700;font-size:15px;white-space:nowrap;opacity:0;pointer-events:none;text-shadow:0 1px 2px #000}.lr-pop.up{color:#7dff9a}.lr-pop.dn{color:#ff9a8a}.lr-pop.go{animation:lrpop 1.8s ease-out forwards}@keyframes lrpop{0%{opacity:0;transform:translateY(4px)}12%{opacity:1}75%{opacity:1;transform:translateY(-14px)}100%{opacity:0;transform:translateY(-22px)}}'
 + '.lr-x{background:#3a1a10;border:1px solid #b8862b;color:#ffd76a;border-radius:8px;font-size:18px;width:38px;height:38px}'
 + '.lr-ph{background:#1b0d07;border:1px solid #6b4a1f;border-radius:8px;padding:6px 8px;font-size:14px;text-align:center;position:relative;overflow:hidden}.lr-ph i{position:absolute;left:0;bottom:0;height:3px;background:#ffc93c}'
 + '.lr-mid{display:flex;gap:8px;align-items:center}.lr-wh{width:112px;height:112px;flex:none}.lr-hs{display:flex;flex-wrap:wrap;gap:4px;flex:1}.lr-hs b{min-width:24px;height:24px;border-radius:12px;display:inline-flex;align-items:center;justify-content:center;font-size:12px;border:1px solid #0006}'
 + '.lr-fw{position:relative;width:100%}.lr-fw canvas{width:100%;display:block;border-radius:6px;touch-action:manipulation}'
 + '.lr-info{font-size:12px;min-height:16px;color:#ffe9a8;text-align:center}.lr-chips{display:flex;gap:5px;justify-content:center;flex-wrap:wrap}'
 + '.lr-chip{width:46px;height:46px;border-radius:50%;border:3px dashed #fff8;font-weight:700;font-size:12px;color:#fff;text-shadow:0 1px 1px #000}.lr-chip.on{outline:3px solid #ffd76a;transform:scale(1.08)}'
 + '.lr-row{display:flex;gap:6px;justify-content:center;flex-wrap:wrap}.lr-b{background:var(--action-fill,#112431);border:1px solid var(--action-line,#ac8651);color:var(--action-ink,#ffe7bb);border-radius:var(--action-radius,9px);padding:8px 12px;font:700 13px system-ui,sans-serif}.lr-b[data-k=place]:not(:disabled){background:var(--action-primary,#e9bb71);color:var(--action-primary-ink,#211709);border-color:var(--action-primary-line,#f7d68b)}.lr-b:focus-visible{outline:2px solid var(--action-focus,#fff0bc);outline-offset:2px}.lr-b:disabled{opacity:.45}'
 + '.lr-pl{font-size:12px;display:flex;flex-wrap:wrap;gap:4px 10px;justify-content:center}.lr-pl span i{display:inline-block;width:9px;height:9px;border-radius:5px;margin-right:4px}'
 + '.lr-ov.hud{background:none;pointer-events:none;align-items:stretch}.lr-ov.hud .lr-p{min-height:100%;pointer-events:none;width:min(100vw,640px)}.lr-ov.hud .lr-mid,.lr-ov.hud .lr-fw{display:none}.lr-ov.hud .lr-top,.lr-ov.hud .lr-ph,.lr-ov.hud [data-k=soon]{pointer-events:auto;background:rgba(14,5,2,.72);border-radius:8px}.lr-ov.hud .lr-top{padding:2px 6px}.lr-ov.hud [data-k=game]{margin-top:auto;pointer-events:auto;background:linear-gradient(rgba(6,2,1,0),rgba(6,2,1,.86) 22%);padding:14px 0 2px;border-radius:12px}.lr-ov.hud .lr-chip{width:44px;height:44px}'
 + '.lr-msg{font-size:15px;text-align:center;min-height:20px;color:#ffd76a;font-weight:700}.lr-soon{text-align:center;padding:14px;font-size:14px;line-height:1.5}';
const BATCH_MAX = 10000000;   // [v660] pvp edge v103 + DB pvp_casino_debit: no table limits, a bet is limited only by the Booty balance (10M cap)
const CHIP_BG = { 10: '#6b7b8c', 100: '#2e7d32', 500: '#6a1b9a', 1000: '#c62828', 5000: '#1565c0', 25000: '#b8860b' };
const short = (n) => n >= 1000 ? (n % 1000 ? (n / 1000).toFixed(1) : n / 1000) + 'K' : String(n);
const POCK_COL = (n) => (n === 0 ? '#1f8a3b' : colorOf(n) === 'red' ? '#b3202a' : '#16161a');

function wheelSvg() {
  const R = 50, r0 = 30, a = (Math.PI * 2) / 37; let s = '';
  WHEEL.forEach((n, i) => { const a0 = i * a - a / 2 - Math.PI / 2, a1 = a0 + a, P = (rr, t) => (56 + rr * Math.cos(t)).toFixed(2) + ' ' + (56 + rr * Math.sin(t)).toFixed(2);
    s += '<path d="M' + P(r0, a0) + ' L' + P(R, a0) + ' A' + R + ' ' + R + ' 0 0 1 ' + P(R, a1) + ' L' + P(r0, a1) + ' A' + r0 + ' ' + r0 + ' 0 0 0 ' + P(r0, a0) + 'Z" fill="' + POCK_COL(n) + '" stroke="#c9a14a" stroke-width=".4"/>';
    const tm = i * a - Math.PI / 2; s += '<text x="' + (56 + 44 * Math.cos(tm)).toFixed(1) + '" y="' + (56 + 44 * Math.sin(tm) + 2).toFixed(1) + '" font-size="5.5" fill="#fff" text-anchor="middle" transform="rotate(' + (tm * 180 / Math.PI + 90).toFixed(1) + ' ' + (56 + 44 * Math.cos(tm)).toFixed(1) + ' ' + (56 + 44 * Math.sin(tm)).toFixed(1) + ')">' + n + '</text>'; });
  return '<svg viewBox="0 0 112 112" class="lr-wh"><circle cx="56" cy="56" r="55" fill="#3e170f" stroke="#ffc93c" stroke-width="2"/><g data-k="rotor">' + s + '<circle cx="56" cy="56" r="29" fill="#5a2a14" stroke="#c9a14a"/><circle cx="56" cy="56" r="8" fill="#ffc93c"/></g>'
    + '<circle data-k="ball" cx="56" cy="5" r="3.2" fill="#fafafa" stroke="#999" stroke-width=".5" style="display:none"/><path d="M56 0 L52 -6 L60 -6Z" fill="#ffc93c" transform="translate(0 6)"/></svg>';
}

let inst = null;
export function openLiveTable(opts) { (inst ||= createLiveTable(opts)).open(opts); return inst; }

function createLiveTable() {
  let waitT = 0; let o = {}, open = false, chip = 100, hover = null, view = null, hud = false, sendT = 0, sending = false, raf = 0, chosen = null, lastResultRound = -1, msgT = 0;
  const placed = L.S.placed, pending = L.S.pending;   // round -> Map(spot -> amount) (mine, confirmed) / this batch not sent yet; shared with the 3D table
  const st = document.createElement('style'); st.textContent = CSS + "body.pfp-seated #dk-acts{display:none!important}.lr-ov.hud .lr-g{display:none!important}.lr-ov.hud [data-k=game],.lr-ov.hud .lr-top,.lr-ov.hud .lr-ph{background:none!important}.lr-ov.hud .lr-t,.lr-ov.hud .lr-ph,.lr-ov.hud [data-k=game]{text-shadow:0 1px 3px #000,0 0 6px #000}@media (max-aspect-ratio:1/1){.lr-ov.hud .lr-p{padding-top:92px!important}}.lr-pop.hudpop{position:fixed!important;left:92px!important;top:46px!important;right:auto!important;z-index:2147483000!important;pointer-events:none}.lr-ov.wait3d{background:none!important;pointer-events:none}.lr-ov.wait3d .lr-p{display:none!important}.lr-ov.wait3d::after{content:'SETTING UP THE TABLE…';position:fixed;left:50%;bottom:18%;transform:translateX(-50%);padding:10px 18px;border-radius:12px;background:rgba(20,8,4,.88);border:1px solid #c9a14a;color:#ffd27a;font:700 14px Georgia,serif;letter-spacing:.08em;white-space:nowrap}"; st.textContent += '.lr-ov.world-eye.hud [data-k=game]{background:linear-gradient(#271b12f0,#150e09fa)!important;border:1px solid #a27e4c;border-radius:14px 14px 0 0;padding:8px;color:#f8e0ae}.lr-ov.world-eye.hud .lr-info{min-height:0}.lr-ov.world-eye.hud .lr-pl{max-height:58px;overflow:auto}.lr-ov.world-eye.hud .lr-p{padding-top:max(8px,env(safe-area-inset-top))!important}.lr-ov.world-eye .lr-x{min-width:44px;min-height:44px}'; st.textContent += `
.lr-ov{font-family:system-ui,sans-serif;color:#f6e8ca}
.lr-t{font:750 15px/1.25 system-ui;color:#fff0cb}
.lr-x{background:var(--action-fill,#112431);border-color:var(--action-line,#ac8651);color:var(--action-ink,#ffe7bb);border-radius:var(--action-radius,9px)}
.lr-ph{background:#11232e;border-color:#947649;color:#f1dfbd;font-size:12px}
.lr-ov.world-eye.hud [data-k=game]{background:linear-gradient(150deg,#182a36f5,#0e1922f7)!important;border-color:#b29159;border-radius:12px 12px 0 0;padding:6px}
.lr-ov.world-eye.hud .lr-top,.lr-ov.world-eye.hud .lr-ph{background:#13242ee8!important;border:1px solid #9b7b4e80;border-radius:8px}
.lr-ov.world-eye.hud .lr-info,.lr-ov.world-eye.hud .lr-msg{font:600 12px/1.35 system-ui;margin:2px 0;min-height:0}
.lr-ov.world-eye.hud .lr-msg:empty,.lr-ov.world-eye.hud .lr-pl:empty{display:none}
.lr-ov.world-eye.hud .lr-pl{gap:3px 8px;max-height:56px;overflow:auto;color:#f1dfbd}
.lr-chip:focus-visible,.lr-x:focus-visible{outline:2px solid var(--action-focus,#fff0bc);outline-offset:2px}
@media(pointer:coarse){.lr-b,.lr-x{min-height:44px;min-width:44px}
.lr-ov.hud .lr-msg{font:800 18px/1.2 system-ui;color:#ffe8a8}.lr-ov.hud .lr-ph{font:800 15px/1.3 system-ui}
.lr-ov.hud .lr-pl{max-height:44px;overflow:auto}
.lr-ov.hud .lr-msg:empty,.lr-ov.hud .lr-pl:empty{display:none}
}
@media(pointer:coarse) and (min-aspect-ratio:1/1){
.lr-ov.hud .lr-p{width:100vw;display:block;padding:6px 10px!important}
.lr-ov.hud .lr-top,.lr-ov.hud .lr-ph{width:min(46vw,320px);margin-left:auto}
.lr-ov.hud [data-k=game]{position:absolute;right:8px;top:100px;bottom:8px;width:min(42vw,320px);overflow:auto;padding:6px}
}
`; document.head.appendChild(st);   // [v668] no 2D: a label while the 3D table is set up
  const ov = document.createElement('div'); ov.className = 'lr-ov'; ov.id = 'live-roulette-ui'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', 'Live roulette');
  ov.innerHTML = '<div class="lr-p"><div class="lr-top"><div class="lr-t">LIVE ROULETTE</div><div class="lr-g" data-k="gold"></div><button class="lr-x" data-k="x" aria-label="Close">✕</button></div>'
    + '<div class="lr-ph" data-k="ph"><span data-k="pht">Connecting to the table…</span><i data-k="bar"></i></div>'
    + '<div class="lr-mid">' + wheelSvg() + '<div><div style="font-size:11px;opacity:.75;margin-bottom:3px">LAST NUMBERS</div><div class="lr-hs" data-k="hist"></div></div></div>'
    + '<div data-k="soon" class="lr-soon" hidden>The dealer is still setting up the live wheel. It opens soon!<br><button class="lr-b" data-k="classic" style="margin-top:8px">PLAY BUCCANEER ROULETTE</button></div>'
    + '<div data-k="game"><div class="lr-fw"><canvas data-k="felt"></canvas></div><div class="lr-info" data-k="info">Tap the felt to place a chip. Edges and corners bet splits, streets and corners.</div>'
    + '<div class="lr-chips" data-k="chips"></div><div class="lr-row" style="margin-top:6px"><button class="lr-b" data-k="clear">CLEAR BETS</button><button class="lr-b" data-k="place" hidden disabled>PLACE CHIP</button></div>'
    + '<div class="lr-msg" data-k="msg"></div><div class="lr-pl" data-k="pl"></div></div></div>';
  document.body.appendChild(ov);
  const q = (k) => ov.querySelector('[data-k="' + k + '"]'), cv = q('felt'), g = cv.getContext('2d');
  q('chips').innerHTML = LIVE_CHIPS.map(v => '<button class="lr-chip" data-v="' + v + '" style="background:' + CHIP_BG[v] + '">' + short(v) + '</button>').join('');
  q('chips').querySelectorAll('.lr-chip').forEach(b => { b.onclick = () => { chip = +b.dataset.v; paintChips(); }; });
  q('x').onclick = () => close(); q('classic').onclick = () => { close(); o.openClassic?.(); };
  q('clear').onclick = () => { pending.clear(); L.S.pendingD.clear(); clearTimeout(sendT); L.touch(); draw(); say(''); };
  q('rebet')?.remove();   // [v671] BANKSY: REBET removed
  let lastLayout = null;
  ov.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); close(); } });
  const say = (t, ms = 2600) => { q('msg').textContent = t; clearTimeout(msgT); if (t) msgT = setTimeout(() => { q('msg').textContent = ''; }, ms); };
  // [v658] BANKSY "make the booty come out of your money when place a chip": the shown balance drops the moment a chip is placed (pending + in flight),
  // and comes back if the server rejects the batch. The real balance (o.getGold) only changes when the server says so.
  let flight = 0, shownPrev = null;
  const gold = () => Math.max(0, Math.floor(Number(o.getGold?.()) || 0) - layoutTotal([...pending]) - flight);
  let popEl = null;
  const pop = (txt, good) => { if (!popEl) { popEl = document.createElement('div'); popEl.className = 'lr-pop'; document.body.appendChild(popEl); }   // [v669] next to the top-left HUD Booty
    popEl.textContent = txt; popEl.className = 'lr-pop hudpop ' + (good ? 'up' : 'dn'); void popEl.offsetWidth; popEl.classList.add('go'); clearTimeout(popEl._t); popEl._t = setTimeout(() => popEl.classList.remove('go'), 1900); };
  function paintChips() { q('chips').querySelectorAll('.lr-chip').forEach(b => b.classList.toggle('on', +b.dataset.v === chip)); placeControl(); }

  // ---- felt ----
  let cell = 30, W = 0, H = 0, PAD = 4;
  function size() { const w = Math.max(280, Math.min(760, cv.parentElement.clientWidth || 340)), dpr = Math.min(2, window.devicePixelRatio || 1);
    cell = (w - PAD * 2) / FELT_W; W = w; H = Math.ceil(cell * FELT_H + PAD * 2); cv.width = Math.round(w * dpr); cv.height = Math.round(H * dpr); cv.style.height = H + 'px'; g.setTransform(dpr, 0, 0, dpr, 0, 0); }
  const X = (fx) => PAD + (fx - X0) * cell, Y = (fy) => PAD + fy * cell;
  function myLayout(round) { const m = new Map(placed.get(round) || []); return m; }
  function draw() {
    if (!W) size(); g.clearRect(0, 0, W, H); g.fillStyle = '#0f5a2e'; g.fillRect(0, 0, W, H);
    const cov = hover ? new Set(covers(hover)) : null, fs = Math.max(9, cell * 0.42);
    g.lineWidth = 1; g.strokeStyle = '#e8d9a8'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 ' + fs + 'px Georgia';
    const box = (x0, y0, x1, y1, fill, txt, on) => { g.fillStyle = fill; g.fillRect(X(x0), Y(y0), (x1 - x0) * cell, (y1 - y0) * cell); if (on) { g.fillStyle = 'rgba(255,240,170,.45)'; g.fillRect(X(x0), Y(y0), (x1 - x0) * cell, (y1 - y0) * cell); }
      g.strokeRect(X(x0) + .5, Y(y0) + .5, (x1 - x0) * cell, (y1 - y0) * cell); if (txt) { const px = fitFont(g, txt, (x1 - x0) * cell, (y1 - y0) * cell, fs * 1.35); g.fillStyle = '#fff'; g.font = '700 ' + px.toFixed(2) + 'px Georgia'; g.fillText(txt, X((x0 + x1) / 2), Y((y0 + y1) / 2)); } };   // [v658] labels fitted to their box
    box(-1, 0, 0, 3, '#1f8a3b', '0', cov?.has(0));
    for (let c = 0; c < 12; c++) for (let r = 0; r < 3; r++) { const n = 3 * c + 3 - r; box(c, r, c + 1, r + 1, n && colorOf(n) === 'red' ? '#a3121c' : '#141418', String(n), cov?.has(n)); }
    g.font = '700 ' + (fs * 0.72) + 'px Georgia';
    for (let k = 1; k <= 3; k++) box(12, 3 - k, 13, 4 - k, '#0f5a2e', '2:1', hover === 'c' + k);
    for (let d = 0; d < 3; d++) box(4 * d, 3.12, 4 * d + 4, 3.6, '#0f5a2e', ['1ST 12', '2ND 12', '3RD 12'][d], hover === 'd' + (d + 1));
    ['1-18', 'EVEN', '', '', 'ODD', '19-36'].forEach((t, i) => { const id = ['low', 'even', 'red', 'black', 'odd', 'high'][i]; box(2 * i, 3.6, 2 * i + 2, FELT_H, i === 2 ? '#a3121c' : i === 3 ? '#141418' : '#0f5a2e', t || (i === 2 ? 'RED' : 'BLACK'), hover === id); });
    if (hover) { g.strokeStyle = '#fff'; g.lineWidth = 2; const a = anchorOf(hover); g.beginPath(); g.arc(X(a[0]), Y(a[1]), cell * 0.18, 0, 7); g.stroke(); g.lineWidth = 1; }
    // chips: others (their colour + initial), then mine (gold, pending dashed)
    const S = L.S, c = clock(L.serverNow()), roundBets = betsOfRound(S, c.round);   // [v658] cached when the server stops listing them
    const agg = new Map();   // spot -> [{k, n, a, me}]
    for (const b of roundBets) { if (b.me) continue; for (const [s, a] of b.bets || []) { const l = agg.get(s) || []; const e = l.find(x => x.k === b.k); if (e) e.a += a; else l.push({ k: b.k, n: b.n, a }); agg.set(s, l); } }
    const mine = myLayout(c.round);
    const chipAt = (x, y, col, txt, dashed) => { const rr = Math.max(7, cell * 0.3); g.beginPath(); g.arc(x, y, rr, 0, 7); g.fillStyle = col; g.fill(); g.setLineDash(dashed ? [3, 2] : []); g.strokeStyle = '#fff'; g.stroke(); g.setLineDash([]);
      g.fillStyle = '#fff'; g.font = '700 ' + Math.max(7, rr * 0.8) + 'px Georgia'; g.fillText(txt, x, y + .5); };
    for (const [s, l] of agg) { const a = anchorOf(s); l.forEach((e, i) => chipAt(X(a[0]) + (i + 1) * cell * 0.16, Y(a[1]) - (i + 1) * cell * 0.12, PLAYER_COLORS[e.k % PLAYER_COLORS.length], (e.n[0] || '?').toUpperCase(), false)); }
    for (const [s, a0] of mine) { const a = anchorOf(s); chipAt(X(a[0]), Y(a[1]), MINE_COLOR, short(a0), false); }
    for (const [s, a0] of pending) { const a = anchorOf(s); chipAt(X(a[0]) - cell * 0.1, Y(a[1]) - cell * 0.1, 'rgba(199,154,30,.7)', short(a0 + (mine.get(s) || 0)), true); }
    // the dolly on the winning number
    if (S.fetchedRound === c.round && S.number != null && c.phase !== 'bets' && L.ballSettled()) { const n = S.number, p = n === 0 ? [-0.5, 1.5] : [Math.floor((n - 1) / 3) + 0.5, 2.5 - ((n - 1) % 3)];
      g.fillStyle = '#ffd76a'; g.beginPath(); g.arc(X(p[0]), Y(p[1]) - cell * 0.15, cell * 0.22, 0, 7); g.fill(); g.fillStyle = '#7a4a10'; g.fillRect(X(p[0]) - cell * 0.06, Y(p[1]) - cell * 0.15, cell * 0.12, cell * 0.45); }
    // players list
    const names = new Map(); for (const b of roundBets) { const k = b.me ? 'me' : b.k; const e = names.get(k) || { n: b.me ? 'YOU' : b.n, col: b.me ? MINE_COLOR : PLAYER_COLORS[b.k % PLAYER_COLORS.length], a: 0 }; e.a += layoutTotal(b.bets); names.set(k, e); }
    q('pl').innerHTML = [...names.values()].map(e => '<span><i style="background:' + e.col + '"></i>' + esc(e.n) + ' ' + fmtGold(e.a) + '</span>').join('');
  }
  const esc = (s) => String(s).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]);
  const spotAt = (e) => { const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) * (W / r.width), y = (e.clientY - r.top) * (H / r.height); return hitSpot((x - PAD) / cell + X0, (y - PAD) / cell); };
  const eyeHint = mobileTableView()?'Tap a number or felt area to select it.':'Drag to look · tap the felt to select a spot.';
  const showInfo = (s) => { L.S.hover = s || null; L.touch(); q('info').textContent = s ? spotLabel(s) + ' · pays ' + oddsLabel(s) + (s.length > 4 && covers(s).length <= 6 ? ' · ' + covers(s).join(', ') : '') : o.tableView?.worldEye ? eyeHint : 'Tap the felt to place a chip.'; };
  cv.addEventListener('pointermove', (e) => { if (e.pointerType !== 'mouse') return; const s = spotAt(e); if (s !== hover) { hover = s; showInfo(s); draw(); } });
  cv.addEventListener('pointerleave', () => { hover = null; draw(); });
  cv.addEventListener('click', e => feltTap(spotAt(e)));

  function placeControl(reset = false) {
    if (reset) { chosen = null; hover = null; showInfo(null); }
    const b = q('place'), wantsEye = !!o.tableView?.worldEye;
    b.hidden = !wantsEye;
    b.disabled = !wantsEye || !chosen || clock(L.serverNow()).phase !== 'bets';
    b.textContent = chosen ? 'Place ' + fmtGold(chip) : 'Select a spot';
  }
  q('place').onclick = () => {
    if (!open || q('place').disabled || !chosen) return;
    if (addChip(chosen, chip)) schedule();
    draw();
  };
  const feltTap = (s) => {
    if (o.tableView?.worldEye) {
      chosen = s || null; hover = chosen; showInfo(chosen); placeControl(); draw();
      return;
    }
    if (!s) return; hover = s; showInfo(s); if (addChip(s, chip)) schedule(); draw();
  };
  const feltHover = (s) => { if (!o.tableView?.worldEye && s !== hover) { hover = s; showInfo(s); } };

  function addChip(s, amt, quiet) {
    const c = clock(L.serverNow());
    if (c.phase !== 'bets' || c.left < 900) { if (!quiet) say('No more bets'); return false; }
    const mine = myLayout(c.round), onSpot = (mine.get(s) || 0) + (pending.get(s) || 0), all = layoutTotal([...mine]) + layoutTotal([...pending]);
    // [v658] no table limits: only the player's Booty balance limits a bet
    if (amt > gold()) { if (!quiet) say('Not enough Booty'); return false; }
    if (layoutTotal([...pending]) + amt > BATCH_MAX) { flush(); }   // [v660] the server (v103) takes up to the 10M Booty cap per request: send this batch, the rest follows
    pending.set(s, (pending.get(s) || 0) + amt); { const dl = L.S.pendingD.get(s) || []; dl.push(...(LIVE_CHIPS.includes(amt) ? [amt] : denomSplit(amt))); L.S.pendingD.set(s, dl); } L.touch(); return true;   // [v673] BANKSY: 'return true' was commented out, so schedule() never ran and bets were only sent when betting closed -> server 'No more bets', nothing debited, stake 'came back'
  }
  function schedule() { clearTimeout(sendT); const c = clock(L.serverNow()); sendT = setTimeout(flush, c.left < 3500 ? 50 : 800); }
  async function flush() {
    clearTimeout(sendT); if (sending || !pending.size) return; sending = true;
    const c = clock(L.serverNow()); let bets = [...pending];
    const sentD = new Map(L.S.pendingD); pending.clear(); L.S.pendingD.clear();
    // [v658] one request carries at most BATCH_MAX (the server's MAX_BATCH; 25K before edge v103, now the 10M Booty cap, so in practice never split)
    if (layoutTotal(bets) > BATCH_MAX) { let sum = 0; const keep = [], rest = [];
      for (const [sp, a] of bets) { let left = a;
        while (left > 0) { const room = BATCH_MAX - sum; if (room <= 0) { rest.push([sp, left]); left = 0; } else if (left <= room) { keep.push([sp, left]); sum += left; left = 0; } else { keep.push([sp, room]); sum = BATCH_MAX; left -= room; } } }
      bets = keep; for (const [sp, a] of rest) pending.set(sp, (pending.get(sp) || 0) + a); }
    const amt = layoutTotal(bets); flight += amt; L.S.flightBets = new Map([...(L.S.flightBets || []), ...bets]); L.touch();   // [v669] chips on their way to the server stay on the felt
    try {
      await flushSave(o.pvp);
      const r = await L.call('casino_table_bet', { round: c.round, bets, name: o.name?.() || '' });
      if (r && r.ok) { const m = placed.get(c.round) || new Map(); for (const [s, a] of bets) m.set(s, (m.get(s) || 0) + a); placed.set(c.round, m); lastLayout = m; { const dm = L.S.denoms.get(c.round) || new Map(); for (const [sp, dl] of sentD) dm.set(sp, [...(dm.get(sp) || []), ...dl]); L.S.denoms.set(c.round, dm); if (L.S.denoms.size > 6) L.S.denoms.delete([...L.S.denoms.keys()][0]); } L.S.myRounds.add(c.round);
        if (typeof r.gold === 'number') o.setGold?.(r.gold, { fromServer: true, rev: r.rev ?? null, owner: !!r.owner });
        try { dispatchEvent(new CustomEvent('pfp-casino-wager', { detail: { game: 'roulette', bet: r.bet, mode: 'live' } })); } catch {}
        L.refresh(true); }
      else { say(r?.error ? String(r.error) : 'The dealer could not take that bet'); if (typeof r?.gold === 'number') o.setGold?.(r.gold, { fromServer: true, rev: r.rev ?? null, owner: !!r.owner }); }
    } finally { flight = Math.max(0, flight - amt); L.S.flightBets = null; sending = false; L.touch(); draw(); if (pending.size) schedule(); }
  }

  // ---- per frame: phase bar, wheel, results ----
  const PH = { bets: 'PLACE YOUR BETS', rolling: 'NO MORE BETS', dolly: 'WINNING NUMBER', reward: 'PAYING WINNERS' };
  const LEN = { bets: 20000, rolling: 15000, dolly: 5000, reward: 3000 };
  let lastPhase = '';
  function frame() {
    if (!open) return; raf = requestAnimationFrame(frame);
    const S = L.S, now = L.serverNow(), c = clock(now);
    q('soon').hidden = !L.isOff(); q('game').hidden = L.isOff();
    if (L.isOff()) { q('pht').textContent = 'LIVE ROULETTE OPENS SOON'; q('bar').style.width = '0'; return; }
    const n = S.fetchedRound === c.round && L.ballSettled() ? S.number : null;   // [v658] hidden until the ball settles
    let t = PH[c.phase] + ' · ' + Math.ceil(c.left / 1000) + 's';
    if (c.phase !== 'bets' && n != null) t = n + ' ' + colorOf(n).toUpperCase() + ' · ' + PH[c.phase];
    q('pht').textContent = t; q('bar').style.width = (100 * c.left / LEN[c.phase]).toFixed(1) + '%';
    const P = L.wheelPose(now);
    q('rotor').setAttribute('transform', 'rotate(' + (P.rotor * 180 / Math.PI).toFixed(2) + ' 56 56)');
    const ball = q('ball'); if (P.ball == null) ball.style.display = 'none'; else { const rr = P.rr != null ? P.rr / 0.52 * 48 : 51 * P.ballR - (P.ballR < 1 ? 7 : 3); ball.style.display = ''; ball.setAttribute('cx', (56 + rr * Math.cos(P.ball - Math.PI / 2)).toFixed(2)); ball.setAttribute('cy', (56 + rr * Math.sin(P.ball - Math.PI / 2)).toFixed(2)); }
    if (c.phase !== lastPhase) { lastPhase = c.phase; if (o.tableView?.worldEye) placeControl(true); if (c.phase === 'rolling') { flush(); o.sfx?.('spin'); } if (c.phase === 'bets') { pending.clear(); L.S.pendingD.clear(); L.touch(); } draw(); paintHist(); }
    // my result for this round
    // my result for this round: only once the ball has settled, and only once the server's result rows are in (retry on later frames)
    if (S.settledRound === c.round && lastResultRound !== c.round && placed.has(c.round) && L.ballSettled()) {
      const mine = (S.results || []).filter(r => r.round === c.round);
      if (mine.length) { lastResultRound = c.round;
        const bet = mine.reduce((a, r) => a + (r.bet || 0), 0), pay = mine.reduce((a,r)=>a+(Number.isSafeInteger(r.credited)&&r.credited>=0?r.credited:(r.payout||0)),0),capLimited=mine.some(r=>r.capLimited===true);
        say(capLimited?'BALANCE CAP · '+fmtGold(pay)+' PAID':pay>0?'YOU WON '+fmtGold(pay):'No luck this spin ('+fmtGold(bet)+')',4000); if (pay > 0) { o.sfx?.('win'); pop('+' + fmtGold(pay), true); }
        if (S.meta) o.setGold?.(S.meta.gold, { fromServer: true, rev: S.meta.rev, owner: S.meta.owner }); } }
    // [v658] balance popups: a drop when chips are placed, a rise when a win is paid
    const shown = gold(); if (shownPrev != null && shown < shownPrev && c.phase === 'bets') pop('-' + fmtGold(shownPrev - shown), false); shownPrev = shown;
    q('gold').textContent = fmtGold(gold());
    // [v668] the top-left HUD drops with every chip too (was only this panel); back up if the server refuses, the result re-bases it
    globalThis.__pfpGoldHold = layoutTotal([...pending]) + flight; try { setGoldText(document.getElementById('gold'), gold()); } catch {}
  }
  function paintHist() { const c = clock(L.serverNow()), h = (L.S.history || []).slice(L.S.fetchedRound === c.round && c.phase !== 'bets' && !L.ballSettled() ? 1 : 0).slice(0, 10);
    q('hist').innerHTML = h.map(n => '<b style="background:' + POCK_COL(n) + '">' + n + '</b>').join(''); }
  const unsub = L.onChange(() => { if (open) { draw(); paintHist(); } });
  const onResize = () => { if (open) { size(); draw(); } };
  addEventListener('resize', onResize);
  function close() { if (!open) return; open = false; clearTimeout(waitT); ov.classList.remove('wait3d', 'world-eye'); globalThis.__pfpGoldHold = 0; try { setGoldText(document.getElementById('gold'), Math.floor(Number(o.getGold?.()) || 0)); } catch {} try { view?.exit(); } catch {} view = null; hud = false; ov.classList.remove('hud'); L.S.hover = null; L.touch(); cancelAnimationFrame(raf); ov.classList.remove('on'); L.setPanel(false); o.onClose?.(); }
  return {
    open(opts) { o = opts || {}; if (o.pvp && typeof o.pvp()?.inv?.call === 'function') L.setCaller((a, b) => o.pvp().inv.call(a, b));
      if (!o.pvp) L.markOff(); open = true; ov.classList.add('on'); ov.classList.toggle('world-eye', !!o.tableView?.worldEye); hud = false; ov.classList.remove('hud');
      clearTimeout(waitT); ov.classList.remove('wait3d');
      if (o.tableView && !/[?&]livepopup=1(&|$)/.test(location.search)) { try { view = enterTableView({ tableView: o.tableView, onTap: feltTap, onHover: feltHover }); } catch (e) { console.warn('[casino] table view', e); view = null; } if (view) { hud = true; ov.classList.add('hud'); }
        else { ov.classList.add('wait3d'); const t0 = performance.now(), again = () => { if (!open || view) return; try { globalThis.__ensureCasinoTablesAsync?.(); view = enterTableView({ tableView: o.tableView, onTap: feltTap, onHover: feltHover }); } catch (e) { view = null; }
          if (view) { hud = true; ov.classList.add('hud'); ov.classList.remove('wait3d'); size(); draw(); } else if (performance.now() - t0 < 30000) waitT = setTimeout(again, 1000); else close(); }; waitT = setTimeout(again, 600); } }   // [v668] never the 2D pop-up: retry the 3D table
       placeControl(true);
       try { document.exitPointerLock?.(); } catch {} paintChips(); size(); draw(); L.setPanel(true); lastPhase = ''; raf = requestAnimationFrame(frame); q('x').focus({ preventScroll: true }); },
    close, get isOpen() { return open; },
  };
}
