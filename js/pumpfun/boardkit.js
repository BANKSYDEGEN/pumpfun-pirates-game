import { ageLabel, isStale } from './liveui.js';
// [hq-sportsbook] BANKSY t3056u-t3060u: every PumpFun HQ canvas board is a Vegas sportsbook / racetrack tote board:
// deep obsidian LED field, gold rail frame, glowing gold header strip with black title + emerald LIVE badge,
// gold / silver / bronze post-position badges for #1 #2 #3, big rounded-square runner-silk token art with a crisp border,
// heavy condensed sportsbook display type (Barlow Condensed Black, "PFP Board") with a dark outline, tabular figures,
// emerald / crimson odds pills and neon race-to-the-finish bonding bars. Pure 2D canvas, no three.js.
// All text is ellipsized to its column so nothing overflows. No "DexScreener" text is drawn on any board.
import { tokenLogo, skullLogo } from './logos.js';
export const C = Object.freeze({ gold: '#ffd23f', gilt: '#e0a526', red: '#ff3b4f', ink: '#05070d', parch: '#ffffff', white: '#ffffff', muted: '#c9d4ea', dim: '#9fb0cf', up: '#1ff08a', down: '#ff4d5e', live: '#1ff08a' });
export const FONT = '"PFP Board","Barlow Condensed Black","Arial Narrow","Roboto Condensed",Impact,sans-serif';
export const usd = v => v == null || !Number.isFinite(+v) ? '—' : '$' + (Math.abs(v) >= 1e9 ? (v / 1e9).toFixed(2) + 'B' : Math.abs(v) >= 1e6 ? (v / 1e6).toFixed(2) + 'M' : Math.abs(v) >= 1e3 ? (v / 1e3).toFixed(1) + 'K' : v >= 1 ? (+v).toFixed(2) : (+v).toPrecision(3));
export const pct = v => v == null || !Number.isFinite(+v) ? '—' : (v >= 0 ? '+' : '') + (+v).toFixed(Math.abs(v) >= 100 ? 0 : 1) + '%';
export const ago = (t, now) => { if (t == null) return '—'; const m = Math.max(0, Math.floor((now - t) / 60000)); return m < 60 ? m + 'm' : m < 1440 ? Math.floor(m / 60) + 'h ' + (m % 60) + 'm' : Math.floor(m / 1440) + 'd'; };
// Board text never names DexScreener (banned in-game): feed status strings from the server may still mention it.
export const cleanText = s => String(s ?? '').replace(/\bdex\s*screener\b/gi, '').replace(/\s{2,}/g, ' ').replace(/\s+([·,])/g, ' $1').trim();
export function fit(g, s, max) { s = cleanText(s); if (!max || g.measureText(s).width <= max) return s; while (s.length > 1 && g.measureText(s + '…').width > max) s = s.slice(0, -1); return s + '…'; }
// heavy display text: dark outline + drop shadow so it stays crisp on any lane colour
export function txt(g, s, x, y, n, c = C.parch, a = 'left', max = 0, shadow = true) {
  g.font = n + 'px ' + FONT; g.textAlign = a; g.textBaseline = 'middle'; const t = fit(g, s, max);
  g.save(); g.lineJoin = 'round'; g.miterLimit = 2;
  if (shadow && n >= 12) { g.lineWidth = Math.max(2.5, n * .17); g.strokeStyle = 'rgba(0,0,0,0.92)'; g.strokeText(t, x, y + Math.max(1, n * .04)); g.strokeText(t, x, y); }
  g.fillStyle = c; g.fillText(t, x, y); g.restore(); return g.measureText(t).width; }
export function rr(g, x, y, w, h, r) { r = Math.max(0, Math.min(r, w / 2, h / 2)); g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
// obsidian LED board with a gold rail and thin inner rule
export function frame(g, W, H, { trim = 12 } = {}) {
  const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#0b1020'); bg.addColorStop(.5, '#070a14'); bg.addColorStop(1, '#04060c'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
  g.fillStyle = 'rgba(255,255,255,0.018)'; for (let y = 0; y < H; y += 4) g.fillRect(0, y, W, 1);   // faint LED scanlines
  const rail = g.createLinearGradient(0, 0, 0, H); rail.addColorStop(0, '#ffe27a'); rail.addColorStop(.5, '#d99a1c'); rail.addColorStop(1, '#ffcf4d');
  g.strokeStyle = '#000'; g.lineWidth = trim + 4; g.strokeRect(0, 0, W, H);
  g.strokeStyle = rail; g.lineWidth = trim * .6; g.strokeRect(trim * .45, trim * .45, W - trim * .9, H - trim * .9);
  g.strokeStyle = 'rgba(0,0,0,0.85)'; g.lineWidth = 2; g.strokeRect(trim, trim, W - 2 * trim, H - 2 * trim);
  g.strokeStyle = 'rgba(255,214,90,0.35)'; g.lineWidth = 1.5; g.strokeRect(trim + 3, trim + 3, W - 2 * trim - 6, H - 2 * trim - 6);
  for (const [x, y] of [[trim * .5, trim * .5], [W - trim * .5, trim * .5], [trim * .5, H - trim * .5], [W - trim * .5, H - trim * .5]]) rivet(g, x, y, trim * .42); }
export function rivet(g, x, y, r) { const gr = g.createRadialGradient(x - r * .3, y - r * .3, 1, x, y, r); gr.addColorStop(0, '#fff6cf'); gr.addColorStop(.5, '#ffd23f'); gr.addColorStop(1, '#8a5a10'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
// gold disc with an ink glyph
export function icon(g, kind, x, y, r) {
  const gr = g.createRadialGradient(x - r * .35, y - r * .35, r * .1, x, y, r); gr.addColorStop(0, '#fff3bf'); gr.addColorStop(.55, '#ffd23f'); gr.addColorStop(1, '#c98a14');
  g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.strokeStyle = '#1a1000'; g.lineWidth = Math.max(1.5, r * .12); g.stroke();
  const k = r / 20, ink = '#120c00'; g.save(); g.translate(x, y); g.scale(k, k); g.fillStyle = ink; g.strokeStyle = ink; g.lineWidth = 3; g.lineCap = 'round'; g.lineJoin = 'round';
  if (kind === 'paid') { g.font = 'bold 28px Georgia,serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('$', 0, 1); }
  else if (kind === 'bond') { g.beginPath(); g.moveTo(-9, -12); g.lineTo(9, -12); g.lineTo(0, 0); g.closePath(); g.moveTo(-9, 12); g.lineTo(9, 12); g.lineTo(0, 0); g.closePath(); g.stroke(); g.beginPath(); g.moveTo(-5, 12); g.lineTo(5, 12); g.lineTo(0, 5); g.closePath(); g.fill(); }
  else if (kind === 'callout') { g.beginPath(); g.moveTo(-11, -4); g.lineTo(-3, -4); g.lineTo(9, -11); g.lineTo(9, 11); g.lineTo(-3, 4); g.lineTo(-11, 4); g.closePath(); g.fill(); g.beginPath(); g.moveTo(-6, 4); g.lineTo(-3, 12); g.stroke(); }
  else if (kind === 'migrated') { g.beginPath(); g.arc(0, -10, 3.5, 0, 7); g.stroke(); g.beginPath(); g.moveTo(0, -6); g.lineTo(0, 12); g.moveTo(-6, -2); g.lineTo(6, -2); g.stroke(); g.beginPath(); g.arc(0, 2, 11, .35, Math.PI - .35); g.stroke(); }
  else if (kind === 'volume') { for (const [bx, bh] of [[-9, 9], [-1, 16], [7, 23]]) g.fillRect(bx - 3, 11 - bh, 6, bh); }
  else { const s = skullLogo(); if (s) g.drawImage(s, -15, -15, 30, 30); else { g.font = 'bold 22px Georgia,serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('☠', 0, 1); } }
  g.restore(); }
// emerald LIVE badge (right side of a header strip)
// A redraw is not an update. Only fresh snapshots get the green header.
export function currentFeed(state,key,now=Date.now(),symbols) {
  const at=Number(state.updated?.[key]),fresh=t=>Number.isFinite(t)&&t>0&&t<=now+30000&&!isStale(t,now);
  if (!Number.isFinite(now)||!fresh(at)||/offline|failed|stale|saved snapshot|last good|refreshing|loading|connecting/i.test(state.status?.[key] || '')) return false;
  if (key!=='prices') return true;
  const names=symbols || Object.keys(state.prices || {});
  return names.length>0&&names.every(sym=>{
    const p=state.prices?.[sym];
    return p&&!p.stale&&Number.isFinite(Number(p.price))&&Number(p.price)>0&&fresh(Number(p.updated));
  });
}
export function liveBadgeWidth(g, h, label = 'LIVE') { g.font = Math.round(h * .72) + 'px ' + FONT; return g.measureText(label).width + h * 1.15; }
export function liveBadge(g, xr, cy, h = 30, label = 'LIVE') {
  g.font = Math.round(h * .72) + 'px ' + FONT; const tw = g.measureText(label).width, w = tw + h * 1.15, x = xr - w, y = cy - h / 2;
  g.save(); g.shadowColor = 'rgba(31,240,138,0.85)'; g.shadowBlur = h * .45; g.fillStyle = '#063d22'; rr(g, x, y, w, h, h / 2); g.fill(); g.restore();
  g.strokeStyle = C.live; g.lineWidth = Math.max(2, h * .08); rr(g, x, y, w, h, h / 2); g.stroke();
  g.save(); g.shadowColor = C.live; g.shadowBlur = h * .35; g.fillStyle = C.live; g.beginPath(); g.arc(x + h * .5, cy, h * .19, 0, 7); g.fill(); g.restore();
  txt(g, label, x + h * .82, cy + h * .04, Math.round(h * .72), C.live, 'left', 0, false); return w; }
// glowing gold / amber header strip with the title in black sportsbook type, glyph badge left, LIVE badge right.
// The subtitle is intentionally not drawn (it carried small low-contrast source text); the strip is the tote-board header.
export function banner(g, W, title, kind, { y = 50, h = 62, size = 54, sub = '', subY = 104, live = true } = {}) {
  const x0 = 20, x1 = W - 20, top = y - h / 2;
  g.save(); g.shadowColor = 'rgba(255,190,40,0.55)'; g.shadowBlur = 18;
  const rg = g.createLinearGradient(0, top, 0, top + h); rg.addColorStop(0, '#ffe680'); rg.addColorStop(.45, '#ffc42e'); rg.addColorStop(1, '#f09a0c');
  g.fillStyle = rg; rr(g, x0, top, x1 - x0, h, 8); g.fill(); g.restore();
  g.strokeStyle = '#3a2200'; g.lineWidth = 3; rr(g, x0, top, x1 - x0, h, 8); g.stroke();
  g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(x0 + 8, top + 4, x1 - x0 - 16, Math.max(2, h * .06));
  const cs = 0; // [hq-sportsbook] BANKSY t3074u: checkered racing-flag strips removed; clean gold header all the way across
  const ir = h * .36, gap = 12, left = x0 + cs * 2 + 10, right = x1 - cs * 2 - 10;
  const lbw = live ? liveBadgeWidth(g, h * .5) + 12 : 0, max = right - lbw - left - 2 * ir - gap;
  let sz = size; g.font = sz + 'px ' + FONT; while (sz > 18 && g.measureText(title).width > max) { sz -= 2; g.font = sz + 'px ' + FONT; }
  const tw = Math.min(g.measureText(title).width, max), sx = (left + right - lbw) / 2 - (2 * ir + gap + tw) / 2;
  icon(g, kind, sx + ir, y, ir);
  g.font = sz + 'px ' + FONT; g.textAlign = 'left'; g.textBaseline = 'middle'; const t = fit(g, title, max);
  g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillText(t, sx + 2 * ir + gap, y + sz * .1 + 2); g.fillStyle = '#140b00'; g.fillText(t, sx + 2 * ir + gap, y + sz * .06);
  if (live) liveBadge(g, right, y, h * .5); }
// racing lane: alternating dark lanes with a subtle divider line
export function rowBg(g, i, x, y, w, h) {
  g.fillStyle = i % 2 ? '#0a0f1d' : '#121a2e'; rr(g, x, y, w, h, Math.min(7, h * .2)); g.fill();
  g.strokeStyle = 'rgba(255,210,90,0.22)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x + 6, y + h - .6); g.lineTo(x + w - 6, y + h - .6); g.stroke(); }
// post-position badge: #1 gold, #2 silver, #3 bronze, others dark with a white number
const POST = [['#fff4b8', '#ffc21a', '#8a5a00', '#1a1000'], ['#ffffff', '#cfd6e2', '#6e7787', '#10131a'], ['#ffd9b0', '#e08a3c', '#7a3f10', '#1a0c00']];
export function postBadge(g, n, cx, cy, s) {
  const p = POST[n - 1]; const w = s, h = s;
  if (p) { const gr = g.createLinearGradient(0, cy - h / 2, 0, cy + h / 2); gr.addColorStop(0, p[0]); gr.addColorStop(.5, p[1]); gr.addColorStop(1, p[2]); g.fillStyle = gr; }
  else g.fillStyle = '#1b2440';
  rr(g, cx - w / 2, cy - h / 2, w, h, s * .22); g.fill(); g.strokeStyle = p ? 'rgba(0,0,0,0.8)' : 'rgba(255,210,90,0.55)'; g.lineWidth = Math.max(1.5, s * .06); g.stroke();
  txt(g, String(n), cx, cy + s * .05, Math.round(s * .74), p ? p[3] : '#ffffff', 'center', w - 3, false); }
const hue = s => { let h = 0; for (const ch of String(s || '')) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h % 360; };
// runner-silk thumbnail: rounded square token art with a crisp white/gold border (falls back to a coloured tile + initial)
export function logo(g, row, cx, cy, r) {
  const img = tokenLogo(row?.mint, row?.imageUrl), s = r * 2, x = cx - r, y = cy - r, rad = r * .3; g.save();
  g.fillStyle = 'rgba(0,0,0,0.6)'; rr(g, x + 1.5, y + 2.5, s, s, rad); g.fill();
  if (img) { g.save(); rr(g, x, y, s, s, rad); g.clip(); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(img, x, y, s, s); g.restore(); }
  else { const hh = hue(row?.mint || row?.symbol), gr = g.createLinearGradient(x, y, x, y + s); gr.addColorStop(0, 'hsl(' + hh + ' 70% 55%)'); gr.addColorStop(1, 'hsl(' + hh + ' 65% 28%)');
    g.fillStyle = gr; rr(g, x, y, s, s, rad); g.fill(); const ch = (String(row?.symbol || row?.name || '?').replace(/^\$/, '').match(/[A-Za-z0-9]/) || ['?'])[0].toUpperCase(); txt(g, ch, cx, cy + r * .08, r * 1.5, '#ffffff', 'center'); }
  g.strokeStyle = '#000'; g.lineWidth = Math.max(2, r * .2); rr(g, x, y, s, s, rad); g.stroke();
  g.strokeStyle = '#fff3c4'; g.lineWidth = Math.max(1.4, r * .1); rr(g, x, y, s, s, rad); g.stroke(); g.restore(); }
// emerald / crimson odds pill, right-aligned at xr; returns its width
export function pill(g, v, xr, cy, n = 26, label = pct(v)) {
  g.font = n + 'px ' + FONT; const w = g.measureText(label).width + n * .8, h = n * 1.12, up = v != null && v >= 0;
  const x = xr - w, y = cy - h / 2;
  if (v == null) { g.fillStyle = '#1b2440'; rr(g, x, y, w, h, h * .28); g.fill(); g.strokeStyle = 'rgba(200,212,234,0.5)'; g.lineWidth = 1.5; g.stroke(); txt(g, label, xr - w / 2, cy + n * .05, n, C.muted, 'center', 0, false); return w; }
  const gr = g.createLinearGradient(0, y, 0, y + h);
  if (up) { gr.addColorStop(0, '#5cffab'); gr.addColorStop(1, '#0fcf6c'); } else { gr.addColorStop(0, '#ff6b78'); gr.addColorStop(1, '#e01e34'); }
  g.save(); g.shadowColor = up ? 'rgba(31,240,138,0.55)' : 'rgba(255,60,80,0.55)'; g.shadowBlur = n * .35; g.fillStyle = gr; rr(g, x, y, w, h, h * .28); g.fill(); g.restore();
  g.strokeStyle = 'rgba(0,0,0,0.75)'; g.lineWidth = Math.max(1.5, n * .07); rr(g, x, y, w, h, h * .28); g.stroke();
  const arrow = up ? '▲' : '▼', fs = Math.round(n * .62); g.font = 'bold ' + fs + 'px sans-serif';
  g.fillStyle = up ? '#03240f' : '#ffffff'; g.textAlign = 'left'; g.textBaseline = 'middle'; if (w > n * 2.6) g.fillText(arrow, x + n * .3, cy + 1);
  txt(g, label, w > n * 2.6 ? xr - n * .32 : xr - w / 2, cy + n * .05, n, up ? '#03240f' : '#ffffff', w > n * 2.6 ? 'right' : 'center', 0, false); return w; }
// neon race-to-the-finish bonding bar, value 0..1; chequered finish post at the right end
export function bar(g, x, y, w, h, v) { v = Math.max(0, Math.min(1, v || 0));
  g.fillStyle = '#02040a'; rr(g, x - 1.5, y - 1.5, w + 3, h + 3, (h + 3) / 2); g.fill();
  g.fillStyle = '#111a2e'; rr(g, x, y, w, h, h / 2); g.fill();
  if (v > 0) { const fw = Math.max(h, w * v), gr = g.createLinearGradient(x, 0, x + w, 0); gr.addColorStop(0, '#00c2ff'); gr.addColorStop(.55, '#1ff08a'); gr.addColorStop(1, v > .9 ? '#ffe14d' : '#7dff5a');
    g.save(); rr(g, x, y, w, h, h / 2); g.clip(); g.shadowColor = 'rgba(31,240,138,0.9)'; g.shadowBlur = h * 1.2; g.fillStyle = gr; rr(g, x, y, fw, h, h / 2); g.fill(); g.shadowBlur = 0; g.fillStyle = 'rgba(255,255,255,0.45)'; g.fillRect(x, y + h * .12, fw, h * .26); g.restore();
    g.save(); g.shadowColor = '#fff'; g.shadowBlur = h; g.fillStyle = '#ffffff'; g.beginPath(); g.arc(x + fw - h * .1, y + h / 2, h * .42, 0, 7); g.fill(); g.restore(); }
  const cs = h / 2; for (let r = 0; r < 2; r++) for (let c = 0; c < 2; c++) { g.fillStyle = (r + c) % 2 ? '#000' : '#fff'; g.fillRect(x + w - cs * 2 + c * cs, y + r * cs, cs, cs); }
  g.strokeStyle = 'rgba(255,220,120,0.8)'; g.lineWidth = 1.5; rr(g, x, y, w, h, h / 2); g.stroke(); }
export function tapHint(g, W, y, n = 22, s = 'TAP A TOKEN TO OPEN IT ON PUMP.FUN · NOT FINANCIAL ADVICE') {
  txt(g, s, W / 2, y, n, '#e8c766', 'center', W - 80); }
export function emptyState(g, W, status, y = 270) { const st = cleanText(status), off = /offline/i.test(st), load = !st || st === 'Loading…';
  txt(g, load ? 'LOADING…' : off ? 'FEED OFFLINE' : '—', W / 2, y, 52, C.parch, 'center', W - 80);
  txt(g, load ? 'FETCHING LATEST SNAPSHOT' : off ? 'RETRYING WHILE YOU ARE NEARBY' : st, W / 2, y + 52, 26, C.muted, 'center', W - 90); }
// one token row on a 640-wide wall board: post badge, big silk thumbnail, big ticker, labelled value, pill / text / bonding bar
// spec: { name, midLabel, mid, right: { pill: v } | { text, color }, bar: 0..1 }
export function tokenRow(g, W, i, y, h, row, spec) { const x0 = 22, x1 = W - 22, cy = y + h / 2, r = Math.min(19, h * .44);
  rowBg(g, i, x0, y + 1, x1 - x0, h - 3); postBadge(g, i + 1, x0 + 20, cy, Math.min(32, h * .74));
  logo(g, row, x0 + 40 + r + 2, cy, r); const nx = x0 + 40 + 2 * r + 12;
  if (spec.bar != null) { txt(g, spec.name, nx, cy + 1, 29, '#ffffff', 'left', 150);
    const pctW = 92; let bx = nx + 150;
    const mw = txt(g, spec.mid, bx, cy + 1, 24, '#ffffff', 'left', 90); bx += mw + 12;   // MC beside the ticker, clear of the bar
    const bw = x1 - 12 - pctW - 10 - bx;
    bar(g, bx, cy - Math.max(10, h * .27) / 2, bw, Math.max(10, h * .27), spec.bar); txt(g, spec.right.text, x1 - 12, cy + 1, 28, C.gold, 'right', pctW); return; }
  const rx = x1 - 12; let rw = 0;
  if (spec.right?.pill !== undefined) rw = pill(g, spec.right.pill, rx, cy, 25); else if (spec.right) rw = txt(g, spec.right.text, rx, cy + 1, 24, spec.right.color && spec.right.color !== '#c9b48c' ? spec.right.color : '#dbe6ff', 'right', 170);
  const mx = rx - rw - 16, vw = txt(g, spec.mid, mx, cy + 1, 27, '#ffffff', 'right', 130);
  if (spec.midLabel) txt(g, spec.midLabel, mx - vw - 7, cy + 2, 18, '#9fb6e0', 'right');
  txt(g, spec.name, nx, cy + 1, 29, '#ffffff', 'left', Math.max(60, mx - vw - (spec.midLabel ? 40 : 12) - nx)); }
export const withUpdated = (status, at, now = Date.now()) => status ? status + (at ? ' · ' + ageLabel(at,now) : '') : '';
export function footer(g, W, H, status, at, now = Date.now()) { const cached=/saved snapshot|last good|refreshing/i.test(status||'');const old=at&&(isStale(at,now)||/offline|failed/i.test(status||'')||cached);
  const s = !at ? cleanText(status) : old ? (/offline/i.test(status || '') ? 'FEED OFFLINE · last good snapshot · ' : cached?'SAVED SNAPSHOT · ':'STALE · ') + ageLabel(at, now).replace(/^STALE · /, '') : ageLabel(at, now);
  g.fillStyle = 'rgba(255,210,90,0.35)'; g.fillRect(24, H - 60, W - 48, 1.5);
  if (s) txt(g, s.toUpperCase(), 26, H - 33, 20, old ? '#ffb347' : '#aebde0', 'left', W * .46);
  txt(g, 'VIEW TOKEN ON PUMP.FUN', W - 26, H - 33, 20, '#e8c766', 'right', W * .46); }
// ---- phone layout: post badge · big silk · ticker · ONE key value ----
export const SANS = FONT;
export function btxt(g, s, x, y, n, c = '#ffffff', a = 'left', max = 0, shadow = true) { return txt(g, s, x, y, n, c === '#fff8e6' || c === '#ffe9b8' ? '#ffffff' : c, a, max, shadow); }
export function compactBanner(g, W, title, kind, live=true) { banner(g, W, title, kind, { live, y: 48, h: 72, size: 64 }); }
export function compactRow(g, W, i, y, h, row, spec) { const x0 = 22, x1 = W - 22, cy = y + h / 2, r = Math.min(18, h * .44);
  rowBg(g, i, x0, y + 1, x1 - x0, h - 3); postBadge(g, i + 1, x0 + 19, cy, Math.min(30, h * .72));
  logo(g, row, x0 + 38 + r + 2, cy, r); const nx = x0 + 38 + 2 * r + 12;
  const vw = btxt(g, spec.value, x1 - 12, cy + 1, 32, spec.color === C.gold ? C.gold : '#ffffff', 'right', 230);
  if (spec.bar != null) {
    const start=nx+191;
    bar(g,start,cy-5,x1-28-Math.max(vw,125)-start,10,spec.bar);
    btxt(g,spec.name,nx,cy+1,31,'#ffffff','left',174);
    return;
  }
  btxt(g, spec.name, nx, cy + 1, 34, '#ffffff', 'left', Math.max(80, x1 - 12 - vw - 18 - nx)); }
export function compactEmpty(g, W, status) { const st = cleanText(status), off = /offline/i.test(st), load = !st || st === 'Loading…';
  btxt(g, load ? 'LOADING…' : off ? 'FEED OFFLINE' : '—', W / 2, 270, 52, C.parch, 'center', W - 80); if (off) btxt(g, 'RETRYING NEARBY', W / 2, 326, 30, C.muted, 'center', W - 80); }
export function compactFooter(g, W, H) { btxt(g, 'TAP TO READ', W - 30, H - 27, 23, C.gold, 'right', W * .44); }
