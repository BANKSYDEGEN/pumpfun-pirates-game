// [usa250] the USA250 DIGITAL IMPACT NETWORK walkthrough (BANKSY t2763u "walk people through what it is and how to sign up and why to
// sign up"): 1 WHAT IT IS · 2 WHY SIGN UP · 3 HOW TO SIGN UP (sign-up buttons open usa250din.com's own pages in a new tab) · $USA250
// (the live board + the official mint address with COPY). Opened from the hall's desk / chart board (E · X on a controller · tap).
// Keyboard: ← → steps, Esc closes. Controller: d-pad / stick ← → steps, A presses the focused button, B closes. Phone: scrolls in portrait.
import { STEPS, LINKS, safeLink, USA250, DIN_LOGO, DISCLAIMER, COIN_NOTE, CA_NOTE, BRAND, KEY_HOOK } from './data.js';
const TABS = [...STEPS.map(s => ({ id: s.id, label: s.n + ' ' + s.title })), { id: 'coin', label: USA250.title }];
let root = null, tab = 'what', raf = 0, padPrev = null, boardCv = null, feed = null, wall = null, boardRev = '';
export const isOpen = () => !!(root && !root.hidden);
export function openLink(u) { const s = safeLink(u); if (s && typeof window !== 'undefined') window.open(s, '_blank', 'noopener,noreferrer'); return s; }
const CSS = `#usa250-ui{position:fixed;inset:0;z-index:9000;display:flex;align-items:center;justify-content:center;background:rgba(4,8,20,.62);font-family:Arial,Helvetica,sans-serif}
#usa250-ui[hidden]{display:none}
#usa250-ui .u-card{width:min(760px,94vw);max-height:92vh;display:flex;flex-direction:column;background:${BRAND.navyD};color:${BRAND.white};border:3px solid ${BRAND.gold};border-radius:14px;box-shadow:0 10px 40px rgba(0,0,0,.6);overflow:hidden}
#usa250-ui .u-top{display:flex;align-items:center;gap:12px;padding:12px 14px;background:linear-gradient(180deg,${BRAND.navy},${BRAND.navyD});border-bottom:4px solid ${BRAND.red}}
#usa250-ui .u-top img{width:54px;height:54px;border-radius:8px;border:2px solid ${BRAND.gold}}
#usa250-ui .u-top h2{flex:1;margin:0;font:bold 21px Georgia,serif;color:${BRAND.gold};letter-spacing:.5px;line-height:1.15}
#usa250-ui .u-top small{display:block;font:bold 12px Arial,sans-serif;color:#c9d3ee;letter-spacing:1px}
#usa250-ui button{font:bold 15px Arial,sans-serif;cursor:pointer;border-radius:9px;border:2px solid ${BRAND.gold};background:${BRAND.navy};color:${BRAND.white};padding:9px 12px;min-height:42px}
#usa250-ui button:focus-visible,#usa250-ui button.u-focus{outline:3px solid #fff;outline-offset:2px}
#usa250-ui .u-x{background:${BRAND.red};border-color:#fff;min-width:44px}
#usa250-ui .u-tabs{display:flex;gap:6px;padding:10px 12px 0;flex-wrap:wrap}
#usa250-ui .u-tabs button{flex:1 1 0;min-width:120px;background:#1c2b5c;font-size:14px}
#usa250-ui .u-tabs button[aria-selected=true]{background:${BRAND.gold};color:${BRAND.navyD}}
#usa250-ui .u-body{padding:14px 18px;overflow:auto;-webkit-overflow-scrolling:touch}
#usa250-ui .u-lead{font:bold 15px Arial,sans-serif;color:${BRAND.gold};letter-spacing:1px;margin:2px 0 10px}
#usa250-ui ul{margin:0;padding-left:0;list-style:none}
#usa250-ui li{position:relative;padding:7px 0 7px 30px;font-size:17px;line-height:1.35;border-bottom:1px solid rgba(255,255,255,.08)}
#usa250-ui li:before{content:'\\2605';position:absolute;left:4px;top:6px;color:${BRAND.gold};font-size:17px}
#usa250-ui ol li:before{content:counter(u);counter-increment:u;background:${BRAND.red};color:#fff;border-radius:50%;width:22px;height:22px;font:bold 14px/22px Arial;text-align:center;top:8px}
#usa250-ui ol{counter-reset:u;margin:0;padding:0;list-style:none}
#usa250-ui .u-cta{display:flex;flex-wrap:wrap;gap:8px;margin-top:14px}
#usa250-ui .u-cta button{flex:1 1 200px;background:${BRAND.red};border-color:#fff;font-size:16px}
#usa250-ui .u-cta button.u-sec{background:${BRAND.navy};border-color:${BRAND.gold}}
#usa250-ui .u-nav{display:flex;gap:8px;padding:10px 14px;border-top:1px solid rgba(238,176,105,.35)}
#usa250-ui .u-nav .u-next{flex:1;background:${BRAND.gold};color:${BRAND.navyD}}
#usa250-ui .u-fine{font-size:11.5px;color:#aab4cf;padding:0 16px 10px;line-height:1.35}
#usa250-ui canvas{width:auto;height:auto;max-width:min(560px,100%);max-height:max(180px,calc(92vh - 390px));display:block;margin:0 auto;border-radius:8px}
#usa250-ui .u-ca{display:flex;gap:8px;align-items:center;margin:10px 0;flex-wrap:wrap}
#usa250-ui .u-ca code{flex:1 1 260px;font:bold 13px monospace;background:#0006;border:1px solid ${BRAND.goldD};border-radius:6px;padding:9px;word-break:break-all;user-select:all}
#usa250-ui .u-note{font-size:13.5px;color:#d9def0;margin:6px 0;line-height:1.4}
@media (max-width:520px){#usa250-ui .u-card{width:98vw;max-height:96vh}#usa250-ui .u-top h2{font-size:17px}#usa250-ui li{font-size:15.5px}#usa250-ui .u-tabs button{min-width:46%;font-size:13px}}`;
function el(tag, props = {}, kids = []) { const e = document.createElement(tag); for (const [k, v] of Object.entries(props)) { if (k === 'on') e.addEventListener('click', v); else if (k === 'text') e.textContent = v; else e.setAttribute(k, v); } for (const c of kids) e.append(c); return e; }
function build() { const st = el('style', { id: 'usa250-css' }); st.textContent = CSS; document.head.append(st);
  root = el('div', { id: 'usa250-ui', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'USA250 Digital Impact Network' }); root.hidden = true;
  root.addEventListener('click', e => { if (e.target === root) close(); });
  document.body.append(root); KEY_HOOK.down = onKey; KEY_HOOK.up = (e) => { if (isOpen()) e.stopImmediatePropagation(); };   // the hook listener is installed at boot (areas/usa250.js), ahead of the walker
  if (!KEY_HOOK.installed) { addEventListener('keydown', onKey, true); addEventListener('keyup', KEY_HOOK.up, true); } }   // fallback when the area module never loaded
function render() { const step = STEPS.find(s => s.id === tab), i = TABS.findIndex(t => t.id === tab);
  const card = el('div', { class: 'u-card' });
  const logo = el('img', { src: DIN_LOGO, alt: 'USA250 DIN logo' });
  card.append(el('div', { class: 'u-top' }, [logo, el('h2', {}, ['USA250 DIGITAL IMPACT NETWORK', el('small', { text: 'USA250DIN.COM \u00b7 OFFICIAL SITE' })]), el('button', { class: 'u-x', 'aria-label': 'Close', text: '\u2715', on: close })]));
  card.append(el('div', { class: 'u-tabs', role: 'tablist' }, TABS.map(t => el('button', { role: 'tab', 'aria-selected': String(t.id === tab), 'data-tab': t.id, text: t.label, on: () => go(t.id) }))));
  const body = el('div', { class: 'u-body' });
  if (step) { body.append(el('div', { class: 'u-lead', text: step.lead }), el(step.id === 'how' ? 'ol' : 'ul', {}, step.lines.map(l => el('li', { text: l }))));
    if (step.id === 'how') body.append(el('div', { class: 'u-cta' }, [
      el('button', { 'data-link': 'recipient', text: 'REGISTER AS A RECIPIENT \u2197', on: () => openLink(LINKS.recipient) }),
      el('button', { 'data-link': 'contributor', text: 'REGISTER AS A CONTRIBUTOR \u2197', on: () => openLink(LINKS.contributor) }),
      el('button', { class: 'u-sec', 'data-link': 'participate', text: 'WHO CAN PARTICIPATE \u2197', on: () => openLink(LINKS.participate) }),
      el('button', { class: 'u-sec', 'data-link': 'phantom', text: 'WALLET GUIDE \u2197', on: () => openLink(LINKS.phantom) })]));
    if (step.id === 'why') body.append(el('div', { class: 'u-cta' }, [el('button', { class: 'u-sec', 'data-link': 'directory', text: 'BROWSE THE DIRECTORY \u2197', on: () => openLink(LINKS.directory) }), el('button', { class: 'u-sec', 'data-link': 'howItWorks', text: 'HOW IT WORKS \u2197', on: () => openLink(LINKS.howItWorks) })]));
    if (step.id === 'what') body.append(el('div', { class: 'u-cta' }, [el('button', { class: 'u-sec', 'data-link': 'site', text: 'USA250DIN.COM \u2197', on: () => openLink(LINKS.site) }), el('button', { class: 'u-sec', 'data-link': 'xDin', text: '@USA250DIN ON X \u2197', on: () => openLink(LINKS.xDin) })]));
  } else {   // $USA250
    boardCv = el('canvas', { width: '640', height: '512', 'aria-label': '$USA250 live board' }); body.append(boardCv); drawBoard(true);
    const code = el('code', { text: USA250.ca }), copy = el('button', { text: 'COPY CA', on: () => { try { navigator.clipboard.writeText(USA250.ca).then(() => { copy.textContent = 'COPIED \u2713'; }, () => {}); } catch {} } });
    body.append(el('div', { class: 'u-ca' }, [code, copy]), el('div', { class: 'u-note', text: CA_NOTE }), el('div', { class: 'u-note', text: COIN_NOTE }),
      el('div', { class: 'u-cta' }, [el('button', { class: 'u-sec', 'data-link': 'coinSite', text: 'USA250COIN.COM \u2197', on: () => openLink(LINKS.coinSite) }), el('button', { class: 'u-sec', 'data-link': 'xCoin', text: '@USA250_COIN ON X \u2197', on: () => openLink(LINKS.xCoin) })])); }
  card.append(body);
  const nav = el('div', { class: 'u-nav' }); if (i > 0) nav.append(el('button', { class: 'u-back', text: '\u2190 BACK', on: () => go(TABS[i - 1].id) }));
  nav.append(i < TABS.length - 1 ? el('button', { class: 'u-next', text: (i === 2 ? '$USA250 CHART' : 'NEXT: ' + TABS[i + 1].label.replace(/^\d /, '')) + ' \u2192', on: () => go(TABS[i + 1].id) }) : el('button', { class: 'u-next', text: 'DONE', on: close }));
  card.append(nav, el('div', { class: 'u-fine', text: DISCLAIMER }));
  root.replaceChildren(card); }
async function drawBoard(force = false) { if (!boardCv || tab !== 'coin') return;
  try { feed = feed || (await import('./feed.js')).usaFeed(); wall = wall || await import('../pumpfun/wallboards.js'); feed.tick(true);
    const r = feed.state.revision + '/' + (feed.state.updated.prices || 0); if (force || r !== boardRev) { boardRev = r; const { USA_BOARD } = await import('../island/areas/usa250.js'); wall.drawWallPanel(boardCv, USA_BOARD, feed.state, Date.now(), false); } } catch (e) { console.warn('[usa250] board', e.message); } }
function go(id) { tab = id; render(); focusFirst(); }
function focusFirst() { const b = root.querySelector('.u-cta button') || root.querySelector('.u-next'); if (b) { root.querySelectorAll('.u-focus').forEach(x => x.classList.remove('u-focus')); b.classList.add('u-focus'); b.focus({ preventScroll: true }); } }
function moveFocus(d) { const bs = [...root.querySelectorAll('button')], cur = bs.indexOf(document.activeElement); const n = bs[(cur + d + bs.length) % bs.length]; if (n) { bs.forEach(x => x.classList.remove('u-focus')); n.classList.add('u-focus'); n.focus(); } }
function step(d) { const i = TABS.findIndex(t => t.id === tab), j = Math.max(0, Math.min(TABS.length - 1, i + d)); if (j !== i) go(TABS[j].id); }
function onKey(e) { if (!isOpen()) return; const k = e.key;
  if (k === 'Escape') { close(); } else if (k === 'ArrowRight') step(1); else if (k === 'ArrowLeft') step(-1); else if (k === 'ArrowDown' || k === 'Tab') { moveFocus(e.shiftKey ? -1 : 1); } else if (k === 'ArrowUp') moveFocus(-1);
  else if (k === 'Enter' || k === ' ') { if (document.activeElement && root.contains(document.activeElement)) document.activeElement.click(); }
  e.stopImmediatePropagation(); if (k !== 'F5' && !(e.ctrlKey || e.metaKey)) e.preventDefault(); }   // the walker / hotkeys never see keys while it is open
function padLoop() { if (!isOpen()) return; raf = requestAnimationFrame(padLoop);
  const p = [...(navigator.getGamepads?.() || [])].find(g => g && g.connected); if (!p) { if (tab === 'coin' && (performance.now() | 0) % 1000 < 20) drawBoard(); return; }
  const b = i => !!p.buttons[i]?.pressed, ax = p.axes[0] || 0, ay = p.axes[1] || 0, now = { a: b(0), b: b(1), l: b(14) || ax < -.6, r: b(15) || ax > .6, u: b(12) || ay < -.6, d: b(13) || ay > .6 };
  const prev = padPrev || now; padPrev = now; const edge = k => now[k] && !prev[k];
  if (edge('b')) close(); else if (edge('a')) { if (document.activeElement && root.contains(document.activeElement)) document.activeElement.click(); }
  else if (edge('r')) step(1); else if (edge('l')) step(-1); else if (edge('d')) moveFocus(1); else if (edge('u')) moveFocus(-1);
  if (tab === 'coin' && (performance.now() | 0) % 1000 < 20) drawBoard(); }
export function openUsa250(which = 'what') { if (typeof document === 'undefined') return false; if (!root) build();
  tab = TABS.some(t => t.id === which) ? which : 'what'; render(); root.hidden = false; try { document.exitPointerLock?.(); } catch {}
  const p = [...(navigator.getGamepads?.() || [])].find(g => g && g.connected); padPrev = p ? { a: !!p.buttons[0]?.pressed, b: !!p.buttons[1]?.pressed, l: false, r: false, u: false, d: false } : null;   // the press that opened it never counts
  cancelAnimationFrame(raf); raf = requestAnimationFrame(padLoop); focusFirst(); return true; }
export function close() { if (!root) return; root.hidden = true; cancelAnimationFrame(raf); boardCv = null; }
export const _dev = { get tab() { return tab; }, go, step, TABS };
