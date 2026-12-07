// [minigames] BANKSY Dec 7 2026 2:58 AM: "Could add mini games too". Small, self-contained quest mini-games (one DOM + canvas overlay,
// lazy-imported by js/dock/storyMissions.js only when a step opens one). PC (keys), phone (on-screen pads) and controller (A/B + d-pad, polled
// here). They pay NOTHING: win = the quest step is done (the mission's server payout is the only reward). 3 fails = a SKIP button (penalty:
// +1:00 on the chapter clock, done by the caller). The overlay is role=dialog (js/gamepad.js treats it as the top layer, so the pad stops
// steering the game) and its pads are plain divs with cursor:default (not focusables: the pad nav leaves them to us).
export const GAMES = {
  lockpick: { title: 'PICK THE LOCK', help: 'Press <b>A</b> / <b>Space</b> / tap when the pin is in the bright notch' },
  rope:     { title: 'TIE THE KNOT', help: 'Repeat the arrows in order before the rope slips' },
  cannon:   { title: 'CANNON PRACTICE', help: 'Fire (<b>A</b>) when the sight is on the target · 3 hits from 5 shots' },
  cipher:   { title: 'THE CIPHER WHEEL', help: 'Turn the wheel (<b>◀ ▶</b>) and lock (<b>A</b>) each symbol in the order the clue gave you' },
  cups:     { title: 'FIND THE PEARL', help: 'Watch the cup with the pearl, then pick it (<b>◀ ▶</b>, <b>A</b>)' },
  dice:     { title: 'HIGH OR LOW', help: 'Will the next die roll <b>higher</b> (▲) or <b>lower</b> (▼)? Call a streak right in a row' },
  reel:     { title: 'REEL IT IN', help: 'Hold <b>A</b> to reel. Keep the line in the green or it snaps' },
  canoe:    { title: 'SHOOT THE RAPIDS', help: 'Steer (<b>◀ ▶</b>) between the rocks until you reach calm water' },
  hotcold:  { title: 'HOT OR COLD', help: 'Move (<b>◀ ▶ ▲ ▼</b>) and dig (<b>A</b>). The sand tells you how close you are' },
};
export const MAX_FAILS = 3;
const CSS = `#pfp-mini{position:fixed;inset:0;z-index:90;display:flex;align-items:center;justify-content:center;background:rgba(10,6,2,.62);font-family:'Just Another Hand',cursive;touch-action:none;user-select:none}
#pfp-mini .mg{width:min(560px,96vw);background:#f1e2bd;border:3px solid #5a3219;border-radius:14px;box-shadow:0 0 0 2px #c9a66b,0 10px 40px rgba(0,0,0,.5);padding:10px 12px 12px;color:#3a2210}
#pfp-mini .mg-k{font-size:17px;letter-spacing:1px;color:#7a1010}#pfp-mini .mg-t{font-size:30px;line-height:1}#pfp-mini .mg-h{font-size:18px;margin:2px 0 6px}
#pfp-mini canvas{display:block;width:100%;aspect-ratio:16/9;background:#2b4a5a;border-radius:10px;border:2px solid #5a3219}
#pfp-mini .mg-s{font-size:20px;min-height:24px;margin:6px 0 2px;text-align:center}
#pfp-mini .mg-r{display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-top:6px}
#pfp-mini .mg-b{cursor:default;min-width:58px;min-height:52px;display:flex;align-items:center;justify-content:center;border-radius:10px;background:#7a1010;color:#ffd98a;font-size:24px;border:2px solid #3a0a0a;touch-action:none}
#pfp-mini .mg-b[hidden]{display:none}#pfp-mini .mg-b.a{background:#1f6b2a;min-width:90px}#pfp-mini .mg-b.q{background:#5a3219;font-size:19px}#pfp-mini .mg-b.sk{background:#c9a66b;color:#3a2210;font-size:19px}`;

const rnd = (a, b) => a + Math.random() * (b - a);
// each game: { init(d), step(dt, inp) -> 'win' | 'fail' | null, draw(g, W, H), status() }; inp = { a, aHeld, l, r, u, d } (edges, aHeld level)
function makeGame(kind, o) {
  const d = Math.max(1, Math.min(3, o.diff | 0 || 1));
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
  if (kind === 'cipher') {
    const SYM = o.symbols || ['☠', '⚓', '☾', '✦', '⚔', '♆'], ans = (o.answer || SYM.slice(0, 3)).map(s => SYM.indexOf(s)); let cur = 0, got = [];
    return { status: () => `locked ${got.length}/${ans.length}`, step(dt, i) { if (i.l) cur = (cur + SYM.length - 1) % SYM.length; if (i.r) cur = (cur + 1) % SYM.length;
        if (!i.a) return null; if (cur !== ans[got.length]) return 'fail'; got.push(cur); return got.length >= ans.length ? 'win' : null; },
      draw(g, W, H) { const cx = W / 2, cy = H * 0.52, R = H * 0.34; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#c9a66b'; g.beginPath(); g.arc(cx, cy, R + 22, 0, 7); g.fill(); g.fillStyle = '#5a3219'; g.beginPath(); g.arc(cx, cy, R - 22, 0, 7); g.fill();
        SYM.forEach((s, j) => { const a = (j - cur) / SYM.length * Math.PI * 2 - Math.PI / 2; g.font = `${Math.round(H * (j === cur ? 0.13 : 0.09))}px serif`; g.fillStyle = j === cur ? '#7a1010' : '#3a2210'; g.fillText(s, cx + Math.cos(a) * R, cy + Math.sin(a) * R); });
        g.fillStyle = '#ffcd3c'; g.beginPath(); g.moveTo(cx - 10, cy - R - 34); g.lineTo(cx + 10, cy - R - 34); g.lineTo(cx, cy - R - 22); g.fill();
        g.font = `${Math.round(H * 0.1)}px serif`; g.fillStyle = '#ffd98a'; g.fillText(got.map(j => SYM[j]).join(' ') || '·', cx, cy); } };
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

// play one: resolves 'win' | 'skip' | 'quit'. o = { diff, title, kicker, symbols, answer, onFail(n) }
export function playMiniGame(kind, o = {}) {
  if (typeof document === 'undefined' || !GAMES[kind]) return Promise.resolve('win');
  if (!document.getElementById('pfp-mini-css')) { const st = document.createElement('style'); st.id = 'pfp-mini-css'; st.textContent = CSS; document.head.appendChild(st); }
  document.getElementById('pfp-mini')?.remove();
  const G = GAMES[kind], el = document.createElement('div'); el.id = 'pfp-mini'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true');
  const dir = ['rope', 'hotcold'].includes(kind) ? ['l', 'u', 'd', 'r'] : kind === 'dice' ? ['u', 'd'] : ['lockpick', 'cannon', 'reel'].includes(kind) ? [] : ['l', 'r'];
  const GL = { l: '◀', r: '▶', u: '▲', d: '▼' };
  el.innerHTML = `<div class="mg"><div class="mg-k">${o.kicker || 'MINI-GAME'}</div><div class="mg-t">${o.title || G.title}</div><div class="mg-h">${G.help}</div><canvas width="640" height="360"></canvas>
    <div class="mg-s"></div><div class="mg-r">${dir.map(k => `<div class="mg-b" data-k="${k}">${GL[k]}</div>`).join('')}${['dice', 'canoe'].includes(kind) ? '' : '<div class="mg-b a" data-k="a">A</div>'}<div class="mg-b q" data-k="b">B · QUIT</div><div class="mg-b sk" data-k="skip" hidden>SKIP</div></div></div>`;
  document.body.appendChild(el); document.documentElement.classList.add('mg-on');
  const cv = el.querySelector('canvas'), g = cv.getContext('2d'), sEl = el.querySelector('.mg-s'), skip = el.querySelector('[data-k=skip]');
  let game = makeGame(kind, o), fails = 0, edge = {}, held = false, last = performance.now(), raf = 0, pad = {}, wait = 0, done = null;
  const press = (k) => { if (k === 'b') return finish('quit'); if (k === 'skip') return skip.hidden ? null : finish('skip'); edge[k] = true; if (k === 'a') held = true; };
  const kmap = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', Space: 'a', Enter: 'a', KeyE: 'a', Escape: 'b', Backspace: 'b' };
  const kd = (e) => { const k = kmap[e.code]; e.preventDefault(); e.stopPropagation(); if (k && !e.repeat) press(k); };
  const ku = (e) => { if (kmap[e.code] === 'a') held = false; e.stopPropagation(); };
  addEventListener('keydown', kd, true); addEventListener('keyup', ku, true);
  el.addEventListener('pointerdown', (e) => { e.stopPropagation(); const b = e.target.closest('.mg-b'); if (b) { e.preventDefault(); press(b.dataset.k); } else if (e.target === cv) press('a'); });
  el.addEventListener('pointerup', () => { held = false; }); el.addEventListener('pointercancel', () => { held = false; });
  let resolve; const out = new Promise(r => { resolve = r; });
  function finish(r) { if (done) return; done = r; cancelAnimationFrame(raf); removeEventListener('keydown', kd, true); removeEventListener('keyup', ku, true); el.remove(); document.documentElement.classList.remove('mg-on'); resolve(r); }
  function pollPad() { const gp = navigator.getGamepads?.() || []; const p = [...gp].find(x => x && x.connected); if (!p) return; const B = (i) => !!p.buttons[i]?.pressed;
    const now = { a: B(0), b: B(1), u: B(12) || p.axes[1] < -0.6, d: B(13) || p.axes[1] > 0.6, l: B(14) || p.axes[0] < -0.6, r: B(15) || p.axes[0] > 0.6, x: B(2) };
    for (const k of ['a', 'b', 'u', 'd', 'l', 'r']) if (now[k] && !pad[k]) press(k); if (now.x && !pad.x && !skip.hidden) press('skip'); held = held && (now.a || !pad.a) ? held : held; if (pad.a && !now.a) held = false; pad = now; }
  function loop(t) { if (done) return; raf = requestAnimationFrame(loop); const dt = Math.min(0.05, (t - last) / 1000); last = t; pollPad();
    const W = cv.width, H = cv.height; g.clearRect(0, 0, W, H);
    if (wait > 0) { wait -= dt; edge = {}; if (wait <= 0) game = makeGame(kind, o); }
    else { const r = game.step(dt, { ...edge, aHeld: held }); edge = {};
      if (r === 'win') { sEl.textContent = '✔ DONE!'; game.draw(g, W, H); setTimeout(() => finish('win'), 700); done = 'pending'; return; }
      if (r === 'fail') { fails++; try { o.onFail?.(fails); } catch {} wait = 1.1; sEl.textContent = fails >= MAX_FAILS ? `✖ missed · try again, or SKIP (+1:00 on the chapter clock)${padHas() ? ' · X' : ''}` : `✖ missed · try again (${fails}/${MAX_FAILS})`; if (fails >= MAX_FAILS) skip.hidden = false; } }
    game.draw(g, W, H); if (wait <= 0) sEl.textContent = game.status(); }
  const padHas = () => [...(navigator.getGamepads?.() || [])].some(x => x && x.connected);
  raf = requestAnimationFrame(loop);
  // finish('pending') guard: the win timeout must still resolve
  const f0 = finish; finish = (r) => { if (done && done !== 'pending') return; done = null; f0(r); };   // eslint-disable-line no-func-assign
  return out;
}
