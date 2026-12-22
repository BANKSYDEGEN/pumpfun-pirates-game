// [minigames] BANKSY Dec 7 2026 2:58 AM: "Could add mini games too". Small, self-contained quest mini-games (one DOM + canvas overlay,
// lazy-imported by js/dock/storyMissions.js only when a step opens one). PC (keys), phone (on-screen pads) and controller (A/B + d-pad, polled
// here). They pay NOTHING: win = the quest step is done (the mission's server payout is the only reward). 3 fails = a SKIP button (penalty:
// +1:00 on the chapter clock, done by the caller). The overlay is role=dialog (js/gamepad.js treats it as the top layer, so the pad stops
// steering the game) and its pads are plain divs with cursor:default (not focusables: the pad nav leaves them to us).
import { playCipherWheel } from './cipherWheel.js';
import { makePilotChart, makeSignals } from './voyageGames.js';
export const GAMES = {
  chart:    { title: 'PILOT THE REEF', action: 'Undo', help: 'Visit each buoy in order, then reach the lighthouse. Use arrows or tap an adjacent square. <b>Space</b> undoes a move.' },
  signals:  { title: 'RELAY THE LIGHTS', action: 'Replay', help: 'Watch the lanterns. When it’s your turn, repeat the sequence with arrows or taps on the lights. <b>Space</b> replays.' },
  lockpick: { title: 'PICK THE LOCK', help: 'Press <b>A</b> / <b>Space</b> / tap when the pin is in the bright notch' },
  rope:     { title: 'TIE THE KNOT', help: 'Repeat the arrows in order before the rope slips' },
  cannon:   { title: 'CANNON PRACTICE', help: 'Fire (<b>A</b>) when the sight is on the target · 3 hits from 5 shots' },
  cipher:   { title: 'THE CIPHER WHEEL' },
  cups:     { title: 'FIND THE PEARL', help: 'Watch the cup with the pearl, then pick it (<b>◀ ▶</b>, <b>A</b>)' },
  dice:     { title: 'HIGH OR LOW', help: 'Will the next die roll <b>higher</b> (▲) or <b>lower</b> (▼)? Call a streak right in a row' },
  reel:     { title: 'REEL IT IN', help: 'Hold <b>A</b> to reel. Keep the line in the green or it snaps' },
  canoe:    { title: 'SHOOT THE RAPIDS', help: 'Steer (<b>◀ ▶</b>) between the rocks until you reach calm water' },
  hotcold:  { title: 'HOT OR COLD', help: 'Move (<b>◀ ▶ ▲ ▼</b>) and dig (<b>A</b>). The sand tells you how close you are' },
};
export const MAX_FAILS = 3;
const CSS = `#pfp-mini:not(.cipher){position:fixed;inset:0;z-index:90;display:flex;align-items:center;justify-content:center;background:#090d17bc;font-family:'Just Another Hand',Georgia,serif;user-select:none}
#pfp-mini .mg{box-sizing:border-box;width:min(590px,96vw);max-height:96vh;max-height:96dvh;overflow:auto;overscroll-behavior:contain;background:#f1e2bd;border:3px solid #5a3219;border-radius:14px;box-shadow:0 0 0 2px #c9a66b,0 10px 40px #0008;padding:12px 14px 14px;color:#3a2210}
#pfp-mini .mg-k{font:700 12px/1.3 system-ui,sans-serif;letter-spacing:.07em;color:#7a1010}
#pfp-mini .mg-t{font-size:clamp(23px,5vw,31px);line-height:1.05;margin:5px 0}
#pfp-mini .mg-h{font:15px/1.3 system-ui,sans-serif;margin:4px 0 8px}
#pfp-mini .mg canvas{box-sizing:border-box;display:block;width:100%;height:auto;aspect-ratio:16/9;background:#2b4a5a;border-radius:10px;border:2px solid #5a3219;touch-action:none}
#pfp-mini .mg-s{font:650 16px/1.3 system-ui,sans-serif;min-height:22px;margin:7px 0 2px;text-align:center}
#pfp-mini .mg-r{display:flex;gap:6px;justify-content:center;flex-wrap:wrap;margin-top:6px}
#pfp-mini .mg-b{box-sizing:border-box;cursor:pointer;flex:1 0 46px;max-width:100px;min-height:48px;display:flex;align-items:center;justify-content:center;border-radius:9px;background:#7a1010;color:#fff1ca;font:700 21px/1.2 system-ui,sans-serif;border:2px solid #3a0a0a;touch-action:none}
#pfp-mini .mg-b[hidden]{display:none}
#pfp-mini .mg-b.a,#pfp-mini .mg-b.q,#pfp-mini .mg-b.sk{padding:3px 6px;flex-basis:80px;font-size:14px;text-align:center}
#pfp-mini .mg-b.a{background:#205641}#pfp-mini .mg-b.q{background:#5a3219}#pfp-mini .mg-b.sk{background:#e7c786;color:#3a2210}
#pfp-mini .mg-b:active{filter:brightness(1.5);transform:translateY(1px)}
@media(max-width:540px){#pfp-mini .mg-r{display:grid;grid-template-columns:repeat(4,1fr)}
#pfp-mini .mg-b{max-width:none}#pfp-mini .mg-b.a,#pfp-mini .mg-b.q,#pfp-mini .mg-b.sk{padding:2px;font-size:13px}}
@media(min-aspect-ratio:4/3) and (max-height:530px) and (min-width:550px){
#pfp-mini .mg{display:grid;grid-template-columns:minmax(0,1fr) minmax(250px,39%);column-gap:12px;align-content:center;width:min(1030px,97vw);padding:8px}
#pfp-mini .mg>*{grid-column:2}
#pfp-mini .mg canvas{grid-column:1;grid-row:1/6;align-self:center;justify-self:center;max-width:153vh}
#pfp-mini .mg-r{display:grid;grid-template-columns:repeat(4,1fr);gap:4px}
#pfp-mini .mg-k{font-size:11px}#pfp-mini .mg-h{font-size:14px;margin:1px 0;line-height:1.2}
#pfp-mini .mg-t{font-size:22px;margin:3px 0}#pfp-mini .mg-s{font-size:14px;margin:4px 0 0}
#pfp-mini .mg-b{min-height:44px}#pfp-mini .mg-b.a,#pfp-mini .mg-b.q,#pfp-mini .mg-b.sk{font-size:12px;padding:2px}
}`;

const rnd = (a, b) => a + Math.random() * (b - a);
// each game: { init(d), step(dt, inp) -> 'win' | 'fail' | null, draw(g, W, H), status() }; inp = { a, aHeld, l, r, u, d } (edges, aHeld level)
function makeGame(kind, o) {
  const d = Math.max(1, Math.min(3, o.diff | 0 || 1));
  if (kind === 'chart') return makePilotChart(d);
  if (kind === 'signals') return makeSignals(d);
  if (kind === 'lockpick' || kind === 'cannon') {
    const need = kind === 'cannon' ? 3 : d + 1, shots = 5; let ang = 0, sp = 2.2 + d * 0.7, zone = rnd(0, Math.PI * 2), w = 0.62 - d * 0.1, hits = 0, used = 0, tx = 0.5, tv = 0.18 + d * 0.08, flash = 0;
    return { status: () => kind === 'cannon' ? `hits ${hits}/${need} · shots left ${shots - used}` : `pins ${hits}/${need}`,
      step(dt, i) { flash = Math.max(0, flash - dt);
        if (kind === 'cannon') { tx += tv * dt; if (tx > 0.9 || tx < 0.1) tv = -tv; ang += sp * dt * 0.35; }
        else ang += sp * dt;
        if (!i.a) return null; flash = 0.25;
        if (kind === 'cannon') { used++; const sx = 0.5 + 0.42 * Math.sin(ang); if (Math.abs(sx - tx) < 0.06 - d * 0.008) hits++; if (hits >= need) return 'win'; return used >= shots ? 'fail' : null; }
        let dd = Math.atan2(Math.sin(ang - zone), Math.cos(ang - zone)); if (Math.abs(dd) < w / 2) { hits++; zone = rnd(0, Math.PI * 2); sp = -sp * 1.1; return hits >= need ? 'win' : null; } return 'fail'; },
      draw(g, W, H) { if (kind === 'cannon') { g.fillStyle = '#4a7b94'; g.fillRect(0, H * 0.55, W, H * 0.45); const x = tx * W; g.fillStyle = '#3a2210'; g.fillRect(x - 30, H * 0.48, 60, 16); g.fillStyle = '#111'; g.fillRect(x - 2, H * 0.22, 4, H * 0.27); g.fillRect(x - 16, H * 0.26, 18, 14);
          const sx = (0.5 + 0.42 * Math.sin(ang)) * W; g.strokeStyle = flash ? '#ff5a2a' : '#ffd98a'; g.lineWidth = 3; g.beginPath(); g.arc(sx, H * 0.5, 22, 0, 7); g.moveTo(sx - 30, H * 0.5); g.lineTo(sx + 30, H * 0.5); g.moveTo(sx, H * 0.5 - 30); g.lineTo(sx, H * 0.5 + 30); g.stroke(); return; }
        const cx = W / 2, cy = H / 2, R = H * 0.36; g.lineWidth = 16; g.strokeStyle = '#6b5a40'; g.beginPath(); g.arc(cx, cy, R, 0, 7); g.stroke();
        g.strokeStyle = '#ffcd3c'; g.beginPath(); g.arc(cx, cy, R, zone - w / 2, zone + w / 2); g.stroke();
        g.strokeStyle = flash ? '#fff' : '#e8e0d0'; g.lineWidth = 5; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(ang) * (R + 10), cy + Math.sin(ang) * (R + 10)); g.stroke();
        g.fillStyle = '#3a2210'; g.beginPath(); g.arc(cx, cy, 14, 0, 7); g.fill(); } };
  }
  if (kind === 'rope') {
    const ARR = ['◀', '▶', '▲', '▼'], keys = ['l', 'r', 'u', 'd'], n = 3 + d; const seq = Array.from({ length: n }, () => Math.floor(Math.random() * 4)); let k = 0, t = 0, per = 2.6 - d * 0.45;
    return { status: () => `knot ${k}/${n}`, step(dt, i) { t += dt; if (t > per) return 'fail'; const hit = keys.findIndex(q => i[q]); if (hit < 0) return null; if (hit !== seq[k]) return 'fail'; k++; t = 0; return k >= n ? 'win' : null; },
      draw(g, W, H) { g.font = `bold ${Math.round(H * 0.16)}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; const sw = W / (n + 1);
        seq.forEach((a, j) => { g.fillStyle = j < k ? '#6fbf73' : j === k ? '#ffcd3c' : '#e8e0d0'; g.fillText(ARR[a], sw * (j + 1), H * 0.45); });
        g.fillStyle = '#c9a66b'; g.fillRect(W * 0.1, H * 0.78, W * 0.8 * Math.max(0, 1 - t / per), 10); } };
  }
  if (kind === 'cups') {
    let pos = [0, 1, 2], ball = Math.floor(Math.random() * 3), ph = 'show', t = 0, swaps = 4 + d * 3, sw = null, sel = 1, dur = 0.55 - d * 0.1;
    return { status: () => ph === 'pick' ? 'which cup?' : ph === 'show' ? 'the pearl is under…' : 'watch closely…', step(dt, i) { t += dt;
        if (ph === 'show') { if (t > 1.4) { ph = 'mix'; t = 0; } return null; }
        if (ph === 'mix') { if (!sw) { const a = Math.floor(Math.random() * 3); let b = (a + 1 + Math.floor(Math.random() * 2)) % 3; sw = [a, b]; t = 0; }
          if (t >= dur) { const [a, b] = sw; const ia = pos.indexOf(a), ib = pos.indexOf(b); [pos[ia], pos[ib]] = [pos[ib], pos[ia]]; sw = null; if (--swaps <= 0) { ph = 'pick'; } } return null; }
        if (i.l) sel = Math.max(0, sel - 1); if (i.r) sel = Math.min(2, sel + 1); if (!i.a) return null; return pos[sel] === ball ? 'win' : (ph = 'show', t = -0.6, sel = pos.indexOf(ball), 'fail'); },
      draw(g, W, H) { const slotX = (s) => W * (0.25 + 0.25 * s); for (let c = 0; c < 3; c++) { let s = pos.indexOf(c), x = slotX(s), y = H * 0.6;
          if (sw && sw.includes(c)) { const other = sw[0] === c ? sw[1] : sw[0], k = Math.min(1, t / dur); x = slotX(s) + (slotX(pos.indexOf(other)) - slotX(s)) * k; y -= Math.sin(k * Math.PI) * (sw[0] === c ? 30 : -30); }
          const lift = ph === 'show' && c === ball ? 40 : 0; if (c === ball && (ph === 'show')) { g.fillStyle = '#f8f4e8'; g.beginPath(); g.arc(x, H * 0.66, 10, 0, 7); g.fill(); }
          g.fillStyle = '#7a4a22'; g.beginPath(); g.moveTo(x - 34, y + 20 - lift); g.lineTo(x + 34, y + 20 - lift); g.lineTo(x + 22, y - 40 - lift); g.lineTo(x - 22, y - 40 - lift); g.fill(); }
        if (ph === 'pick') { g.strokeStyle = '#ffcd3c'; g.lineWidth = 4; g.strokeRect(slotX(sel) - 42, H * 0.6 - 50, 84, 82); } } };
  }
  if (kind === 'dice') {
    let cur = 1 + Math.floor(Math.random() * 6), streak = 0, last = '', need = 1 + d;
    const roll = () => { let r; do r = 1 + Math.floor(Math.random() * 6); while (r === cur); return r; };
    return { status: () => `right in a row: ${streak}/${need}${last ? ' · ' + last : ''}`, step(dt, i) { if (!i.u && !i.d) return null; const r = roll(), ok = i.u ? r > cur : r < cur; last = `rolled ${r}`; cur = r; if (!ok) { streak = 0; return 'fail'; } return ++streak >= need ? 'win' : null; },
      draw(g, W, H) { const s = H * 0.42, x = W / 2 - s / 2, y = H * 0.26; g.fillStyle = '#f8f4e8'; g.fillRect(x, y, s, s); g.fillStyle = '#7a1010';
        const P = { 1: [[1, 1]], 2: [[0, 0], [2, 2]], 3: [[0, 0], [1, 1], [2, 2]], 4: [[0, 0], [2, 0], [0, 2], [2, 2]], 5: [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]], 6: [[0, 0], [2, 0], [0, 1], [2, 1], [0, 2], [2, 2]] }[cur];
        for (const [a, b] of P) { g.beginPath(); g.arc(x + s * (0.2 + a * 0.3), y + s * (0.2 + b * 0.3), s * 0.08, 0, 7); g.fill(); } } };
  }
  if (kind === 'reel') {
    let ten = 0.4, prog = 0, pull = 0, pt = 0, lo = 0.35, hi = 0.72 - d * 0.04;
    return { status: () => `line ${Math.round(prog * 100)}%`, step(dt, i) { pt -= dt; if (pt <= 0) { pull = rnd(-0.25, 0.55) * (0.8 + d * 0.3); pt = rnd(0.5, 1.2); }
        ten += ((i.aHeld ? 0.55 : -0.5) + pull * 0.6) * dt; ten = Math.max(0, ten); if (ten >= 1) return 'fail'; if (ten <= 0.02 && prog > 0.1) return 'fail';
        if (ten > lo && ten < hi) prog += dt * (0.16 - d * 0.02); else prog = Math.max(0, prog - dt * 0.05); return prog >= 1 ? 'win' : null; },
      draw(g, W, H) { const x = W * 0.1, w = W * 0.8, y = H * 0.4; g.fillStyle = '#6b5a40'; g.fillRect(x, y, w, 26); g.fillStyle = '#3f8f4a'; g.fillRect(x + w * lo, y, w * (hi - lo), 26); g.fillStyle = '#c62828'; g.fillRect(x + w * 0.93, y, w * 0.07, 26);
        g.fillStyle = '#ffd98a'; g.fillRect(x + w * Math.min(1, ten) - 3, y - 8, 6, 42); g.fillStyle = '#c9a66b'; g.fillRect(x, H * 0.72, w * prog, 14); g.strokeStyle = '#3a2210'; g.strokeRect(x, H * 0.72, w, 14); } };
  }
  if (kind === 'canoe') {
    let lane = 1, t = 0, rocks = [], spawn = 0, len = 14 + d * 6, sp = 0.45 + d * 0.12;
    return { status: () => `calm water in ${Math.max(0, Math.ceil(len - t))} s`, step(dt, i) { t += dt; if (i.l) lane = Math.max(0, lane - 1); if (i.r) lane = Math.min(2, lane + 1);
        spawn -= dt; if (spawn <= 0 && t < len - 1.5) { const free = Math.floor(Math.random() * 3); for (let l = 0; l < 3; l++) if (l !== free && Math.random() < 0.55 + d * 0.1) rocks.push({ l, y: -0.1 }); spawn = 1.25 - d * 0.18; }
        for (const r of rocks) r.y += sp * dt; rocks = rocks.filter(r => r.y < 1.1); if (rocks.some(r => r.l === lane && r.y > 0.74 && r.y < 0.9)) return 'fail'; return t >= len ? 'win' : null; },
      draw(g, W, H) { g.fillStyle = '#2f6f86'; g.fillRect(0, 0, W, H); g.strokeStyle = 'rgba(255,255,255,.25)'; for (let k = 0; k < 6; k++) { const yy = ((t * 120 + k * 60) % H); g.beginPath(); g.moveTo(W * 0.2, yy); g.lineTo(W * 0.24, yy + 10); g.stroke(); }
        const lx = (l) => W * (0.25 + 0.25 * l); g.fillStyle = '#5b5b5b'; for (const r of rocks) { g.beginPath(); g.ellipse(lx(r.l), r.y * H, 30, 18, 0, 0, 7); g.fill(); }
        g.fillStyle = '#8a5a2b'; g.beginPath(); g.ellipse(lx(lane), H * 0.82, 14, 34, 0, 0, 7); g.fill(); } };
  }
  // hotcold
  const N = 6; let cx = 2, cz = 2, tx = Math.floor(Math.random() * N), tz = Math.floor(Math.random() * N), digs = 0, max = 9 - d, dug = [], msg = '';
  return { status: () => `${msg ? msg + ' · ' : ''}digs left ${max - digs}`, step(dt, i) { if (i.l) cx = Math.max(0, cx - 1); if (i.r) cx = Math.min(N - 1, cx + 1); if (i.u) cz = Math.max(0, cz - 1); if (i.d) cz = Math.min(N - 1, cz + 1);
      if (!i.a || dug.some(q => q[0] === cx && q[1] === cz)) return null; digs++; const dd = Math.abs(cx - tx) + Math.abs(cz - tz); dug.push([cx, cz, dd]); if (!dd) return 'win';
      msg = dd <= 1 ? 'HOT!' : dd <= 2 ? 'warm' : dd <= 4 ? 'cool' : 'COLD'; if (digs >= max) { digs = 0; dug = []; tx = Math.floor(Math.random() * N); tz = Math.floor(Math.random() * N); msg = ''; return 'fail'; } return null; },
    draw(g, W, H) { const s = Math.min(W, H) * 0.14, ox = W / 2 - s * N / 2, oy = H / 2 - s * N / 2; g.fillStyle = '#d9c08a'; g.fillRect(ox, oy, s * N, s * N);
      for (const [a, b, dd] of dug) { g.fillStyle = dd <= 1 ? '#c62828' : dd <= 2 ? '#e08a2a' : dd <= 4 ? '#7aa0b0' : '#3a6a9a'; g.fillRect(ox + a * s + 3, oy + b * s + 3, s - 6, s - 6); }
      g.strokeStyle = '#7a1010'; g.lineWidth = 4; g.strokeRect(ox + cx * s + 2, oy + cz * s + 2, s - 4, s - 4); } };
}

// play one: resolves 'win' | 'skip' | 'quit'. Attempts carry across closing and reopening the current step.
export function playMiniGame(kind, o = {}) {
  if (typeof document === 'undefined' || !Object.hasOwn(GAMES, kind)) return Promise.resolve('quit');
  let fails = Math.max(0, Math.min(MAX_FAILS, Math.floor(Number(o.fails) || 0)));
  if (kind === 'cipher') {
    return playCipherWheel({ ...o, onFail: n => o.onFail?.(fails + n) }, MAX_FAILS - fails);
  }
  if (!document.getElementById('pfp-mini-css')) { const st = document.createElement('style'); st.id = 'pfp-mini-css'; st.textContent = CSS; document.head.appendChild(st); }
  document.getElementById('pfp-mini')?.remove();
  const G = GAMES[kind], el = document.createElement('div'); el.id = 'pfp-mini'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-labelledby', 'mg-title');
  const dir = ['rope', 'hotcold', 'chart', 'signals'].includes(kind) ? ['l', 'u', 'd', 'r'] : kind === 'dice' ? ['u', 'd'] : ['lockpick', 'cannon', 'reel'].includes(kind) ? [] : ['l', 'r'];
  const GL = { l: '◀', r: '▶', u: '▲', d: '▼' };
  el.innerHTML = `<div class="mg"><div class="mg-k">${o.kicker || 'MINI-GAME'}</div><div class="mg-t" id="mg-title">${o.title || G.title}</div><div class="mg-h">${G.help}</div><canvas width="640" height="360"></canvas>
    <div class="mg-s" role="status"></div><div class="mg-r">${dir.map(k => `<div class="mg-b" data-k="${k}">${GL[k]}</div>`).join('')}
    ${['dice', 'canoe'].includes(kind) ? '' : `<div class="mg-b a" data-k="a">${G.action ? 'A · ' + G.action : 'A'}</div>`}
    <div class="mg-b q" data-k="b">B · Quit</div><div class="mg-b sk" data-k="skip" hidden>X · Skip +1:00</div></div></div>`;
  document.body.appendChild(el); document.documentElement.classList.add('mg-on');
  const cv = el.querySelector('canvas'), g = cv.getContext('2d'), sEl = el.querySelector('.mg-s'), skip = el.querySelector('[data-k=skip]');
  let game = makeGame(kind, o), edge = {}, last = performance.now(), raf = 0, pad = null, padHeld = false, wait = 0, done = false;
  // Releases are owned by the input source that started the hold.
  const keysHeld = new Set(), pointersHeld = new Set();
  skip.hidden = fails < MAX_FAILS;
  const press = (k) => {
    if (done || !k) return;
    if (k === 'b') return finish('quit');
    if (k === 'skip') return skip.hidden ? null : finish('skip');
    if (wait > 0) return;
    edge[k] = true;
    return true;
  };
  const kmap = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', Space: 'a', Enter: 'a', KeyE: 'a', Escape: 'b', Backspace: 'b', KeyX: 'skip' };
  const kd = (e) => { const k = kmap[e.code]; e.preventDefault(); e.stopPropagation(); if (k && !e.repeat && press(k) && k === 'a') keysHeld.add(e.code); };
  const ku = (e) => { keysHeld.delete(e.code); e.stopPropagation(); };
  const releasePointer = (e) => pointersHeld.delete(e.pointerId);
  const blur = () => { keysHeld.clear(); pointersHeld.clear(); pad = null; padHeld = false; };
  const input = [['keydown', kd], ['keyup', ku], ['pointerup', releasePointer], ['pointercancel', releasePointer]];
  for (const [type, fn] of input) addEventListener(type, fn, true);
  addEventListener('blur', blur);
  el.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    const b = e.target.closest('.mg-b');
    let k;
    if (b) { e.preventDefault(); k = b.dataset.k; }
    else if (e.target === cv) {
      const rect = cv.getBoundingClientRect();
      k = game.tap ? game.tap((e.clientX - rect.left - cv.clientLeft) * cv.width / cv.clientWidth,
        (e.clientY - rect.top - cv.clientTop) * cv.height / cv.clientHeight) : 'a';
    }
    if (press(k) && k === 'a') {
      pointersHeld.add(e.pointerId);
      try { el.setPointerCapture(e.pointerId); } catch {}
    }
  });
  el.addEventListener('lostpointercapture', releasePointer);
  let resolve; const out = new Promise(r => { resolve = r; });
  function finish(r) {
    if (done && r !== 'win') return;
    done = true; cancelAnimationFrame(raf);
    for (const [type, fn] of input) removeEventListener(type, fn, true);
    removeEventListener('blur', blur);
    el.remove(); document.documentElement.classList.remove('mg-on'); resolve(r);
  }
  function pollPad() {
    let p;
    try { p = Array.from(navigator.getGamepads?.() || []).find(x => x?.connected); }
    catch { /* Embedded browsers may disable gamepads. Keep touch and keyboard active. */ }
    if (!p) { pad = null; padHeld = false; return; }
    const B = (i) => !!p.buttons[i]?.pressed;
    const now = { a: B(0), b: B(1), u: B(12) || p.axes[1] < -0.6, d: B(13) || p.axes[1] > 0.6, l: B(14) || p.axes[0] < -0.6, r: B(15) || p.axes[0] > 0.6, skip: B(2) };
    // Discard the held button that opened the overlay.
    const key = p.index + ':' + p.id;
    if (pad?.key === key) {
      for (const k in now) if (now[k] && !pad.buttons[k] && press(k) && k === 'a') padHeld = true;
      if (!now.a) padHeld = false;
    } else padHeld = false;
    pad = { key, buttons: now };
  }
  function loop(t) {
    if (done) return;
    const dt = Math.max(0, Math.min(0.05, (t - last) / 1000)); last = t;
    pollPad();
    if (done) return;
    const W = cv.width, H = cv.height; g.clearRect(0, 0, W, H);
    if (wait > 0) {
      wait -= dt;
      if (wait <= 0) {
        if (game.retry) game.retry();
        else game = makeGame(kind, o);
      }
    } else {
      const r = game.step(dt, { ...edge, aHeld: keysHeld.size > 0 || pointersHeld.size > 0 || padHeld }); edge = {};
      if (r === 'win') {
        sEl.textContent = '✔ DONE!'; game.draw(g, W, H);
        done = true; setTimeout(() => finish('win'), 700); return;
      }
      if (r === 'fail') {
        fails++; try { o.onFail?.(fails); } catch {}
        wait = 1.35;
        const reason = game.retry ? game.status() : 'Missed';
        skip.hidden = fails < MAX_FAILS;
        sEl.textContent = reason + (skip.hidden ? ` · Try again (${fails}/${MAX_FAILS})` : ' · Retry or skip for +1:00');
      }
    }
    game.draw(g, W, H);
    if (wait <= 0 && sEl.textContent !== game.status()) sEl.textContent = game.status();
    raf = requestAnimationFrame(loop);
  }
  raf = requestAnimationFrame(loop);
  return out;
}
