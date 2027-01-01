import { tr } from './i18n.js';
// [keybinds] desktop rebindable keys (localStorage 'pfp_keys_v1'). Two slots per action (main + alt). Esc is reserved (pause / close).
// Duplicates are swapped: binding a key another action uses gives that action your old key. Touch controls are unaffected.
export const ACTIONS = [
  ['left', 'Steer left', ['KeyA', 'ArrowLeft']], ['right', 'Steer right', ['KeyD', 'ArrowRight']],
  ['sailUp', 'Raise sails', ['KeyW', 'ArrowUp']], ['sailDown', 'Lower sails', ['KeyS', 'ArrowDown']],
  ['firePort', 'Fire port (left)', ['KeyQ', 'Mouse4']], ['fireStar', 'Fire starboard (right)', ['KeyE', 'MouseR']],
  ['anchor', 'Anchor', ['Space', '']], ['camera', 'Reset camera', ['KeyC', '']], ['shop', 'Shop', ['KeyU', 'KeyB']],
  ['perspective', 'Cycle camera (Near / Medium / Far / First person)', ['KeyV', '']],
  ['voice', 'Proximity microphone', ['KeyJ', '']],
  ['sprint', 'Sprint (on foot, hold)', ['ShiftLeft', 'ShiftRight']],
  ['crouch', 'Crouch / slide while sprinting', ['ControlLeft', '']],
  ['menu', 'Battle Royale menu', ['', '']], ['pause', 'Pause', ['KeyP', '']], ['sound', 'Sound on/off', ['KeyN', '']], ['full', 'Fullscreen', ['KeyF', '']],
  ['map', 'Island map (harbor)', ['KeyM', '']], ['jump', 'Jump (on foot)', ['Space', '']], // [v106] M = map (sound moved to N), Space = jump on foot
  ['weapon', 'Switch weapon (on foot)', ['KeyQ', '']], ['inventory', 'Inventory (harbor)', ['KeyI', '']], // Q cycles weapon on foot (sea Q = firePort via CTX); I = inventory
];
// [v106]/[v339] actions that only ever fire in one mode can share a key with the other mode (Space: anchor at sea, jump on foot; Q: firePort at sea, weapon on foot; E: fireStar at sea, prompt on foot)
const CTX = { anchor: 'sea', firePort: 'sea', fireStar: 'sea', jump: 'foot', sprint: 'foot', crouch: 'foot', weapon: 'foot' };
const clash = (a, b) => !(CTX[a] && CTX[b] && CTX[a] !== CTX[b]);
const KEY = 'pfp_keys_v1', RESERVED = new Set(['Escape', 'MouseL']); // left click = camera drag / orbit
// [mouse binds] mouse buttons bind like keys: 'MouseM' (wheel click), 'MouseR' (right), 'Mouse4' (side / back), 'Mouse5' (side / forward)
export const MOUSE_CODES = ['MouseL', 'MouseM', 'MouseR', 'Mouse4', 'Mouse5'];
export const mouseCode = (button) => MOUSE_CODES[button] || '';
const defaults = () => Object.fromEntries(ACTIONS.map(([id, , d]) => [id, [...d]]));
const allowed = (id, code) => !RESERVED.has(code) && !(id === 'menu' && code === 'Tab') && (code !== 'KeyV' || id === 'perspective');
export const fixedBind = (id, slot) => id === 'perspective' && slot === 0;
let map = defaults();
try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s) {
  for (const id in map) if (Array.isArray(s[id])) map[id] = [0, 1].map(i => typeof s[id][i] === 'string' && allowed(id, s[id][i]) ? s[id][i] : '');
  // V has exactly one owner. Preserve an intentional alternate camera key but migrate the old default J.
  const priorCamera = map.perspective;
  map.perspective = ['KeyV', priorCamera.find(c => c && c !== 'KeyV' && c !== 'KeyJ') || ''];
  for (const [id,,d] of ACTIONS) if(id!=='perspective'&&Array.isArray(s[id])) {
    for(let i=0;i<2;i++) if(s[id][i]==='KeyV') {
      // Replace a displaced V with the action's own default only if free in its context.
      const c=d[i];
      map[id][i]=c&&!map[id].includes(c)&&!Object.entries(map).some(([k,v])=>k!==id&&clash(k,id)&&v.includes(c))?c:'';
    }
  }
  // saved binds stay; the new mouse defaults only fill an EMPTY slot, and only if no other action already uses that button
  const used = new Set(Object.values(map).flat());
  for (const [id, , d] of ACTIONS) d.forEach((c, i) => { if (c.startsWith('Mouse') && !map[id][i] && !used.has(c)) { map[id][i] = c; used.add(c); } });
  // [v106] saves from before the map key: sound on M moves to N (if N is free), and a new action's default never steals a key you use
  if (!Array.isArray(s.map) && Array.isArray(s.sound)) { const taken = Object.entries(map).some(([k, v]) => k !== 'sound' && k !== 'map' && v.includes('KeyN'));
    map.sound = map.sound.map(c => c === 'KeyM' ? (taken ? '' : 'KeyN') : c); }
  for (const [id] of ACTIONS) if (!Array.isArray(s[id])) map[id] = map[id].map(c => c && Object.entries(map).some(([k, v]) => k !== id && clash(k, id) && v.includes(c)) ? '' : c);
} } catch {}
const subs = new Set();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(map)); } catch {} subs.forEach(f => f()); };
export const onBindsChange = (f) => { subs.add(f); };
export const binds = (id) => map[id] || [];
export const isKey = (id, code) => !!code && (map[id] || []).includes(code);
export const held = (id, keys) => (map[id] || []).some(c => c && keys[c]);
export function setBind(id, slot, code) {
  if (!map[id] || fixedBind(id,slot) || !allowed(id, code) || code === 'KeyV') return false;
  const old = map[id][slot];
  for (const k in map) for (let i = 0; i < 2; i++) if (map[k][i] === code && !(k === id && i === slot) && clash(k, id)) map[k][i] = old && allowed(k, old) ? old : ''; // swap with the action that had it
  map[id][slot] = code; save(); return true;
}
export function resetBinds() { map = defaults(); save(); }
export function keyName(code) {
  if (!code) return '—';
  const n = { MouseL: 'MOUSE L', MouseM: 'MOUSE M', MouseR: 'MOUSE R', Mouse4: 'MOUSE 4', Mouse5: 'MOUSE 5', Space: 'SPACE', ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', Tab: 'TAB', Enter: 'ENTER', ShiftLeft: 'L-SHIFT', ShiftRight: 'R-SHIFT', ControlLeft: 'L-CTRL', ControlRight: 'R-CTRL', AltLeft: 'L-ALT', AltRight: 'R-ALT', Backspace: 'BKSP', CapsLock: 'CAPS' }[code];
  return n || code.replace(/^Key/, '').replace(/^Digit/, '').replace(/^Numpad/, 'NUM ').toUpperCase();
}
// F is contextual over the default fullscreen shortcut, never over a
// movement, interaction, firing or custom weapon bind. Saved binds win.
export function fishingKeyFor(get=binds){
  return ['KeyF','KeyK','Digit6','Digit7','Digit8','Digit9'].find(code=>
    !ACTIONS.some(([id])=>get(id)?.includes(code)&&(id!=='full'||code!=='KeyF'))) || '';
}
export const fishingKeyLabel=()=>keyName(fishingKeyFor());
const both = (id) => binds(id).filter(Boolean).map(keyName).join('/');
// one-line summary used by the title, pause and in-game hint
export function controlsLine(short = false) {
  const steer = `${keyName(binds('left')[0])}/${keyName(binds('right')[0])}${binds('left')[1] && binds('right')[1] ? ` ${tr('or')} ${keyName(binds('left')[1])}/${keyName(binds('right')[1])}` : ''}`;
  const sail = `${keyName(binds('sailUp')[0])}/${keyName(binds('sailDown')[0])}`, fire = `${both('firePort')}/${both('fireStar')}`;
  return short ? `${steer} ${tr('steer')} · ${sail} ${tr('sails')} · ${fire} ${tr('broadsides')} · ${both('anchor')} ${tr('anchor')} · ${tr('drag to look')} · ${tr('wheel zoom')}`
    : `${steer} ${tr('steer')} · ${sail} ${tr('raise/lower sails')} · ${fire} ${tr('fire port/starboard')} · ${both('anchor')} ${tr('anchor')} · ${fishingKeyLabel()} ${tr('fish with equipped pole')} · H ${tr('enter anchored hull')} · ${both('perspective')} ${tr('Switch view')} · ${both('camera')} ${tr('camera')} · ${both('sound')} ${tr('sound')} · ${both('map')} ${tr('island map')} · ${both('jump')} ${tr('jump (on foot)')} · ${tr('hold')} ${both('sprint')} ${tr('sprint (on foot)')} · ${both('crouch')} ${tr('crouch / slide')} · ${tr('drag mouse to orbit')} · ${tr('wheel to zoom')}`;
}

// [mouse binds] mouse buttons (not left) act as keys: a synthetic keydown / keyup with code 'MouseR' etc., so every key handler
// (game, shop, Battle Royale menu, the rebind overlay) works unchanged. Only while playing / spectating or while rebinding.
// Right click: no context menu over the game. Side buttons: no browser back / forward while in game.
export function installMouseBinds({ inGame, canvas }) {
  const rebinding = () => { const ov = document.getElementById('ctl-ov'); return ov && !ov.classList.contains('hidden'); };
  const send = (type, e) => {
    const code = mouseCode(e.button); if (!code || code === 'MouseL') return;
    const reb = rebinding(); if (!reb && !inGame()) return;
    if (!reb && e.target !== canvas && e.target.closest?.('button, input, a, select, textarea, .overlay:not(.hidden), #shop, #pvp-menu, .faq')) return; // clicks on menus stay clicks
    if (e.button >= 3 || e.button === 1) e.preventDefault(); // no back / forward / autoscroll
    dispatchEvent(new KeyboardEvent(type, { code, key: code, bubbles: true, cancelable: true }));
  };
  // [v71] mouse back / forward (buttons 3 / 4) never navigate, on ANY screen (home, shop, settings, pop-ups, spectate)
  const side = (e) => { if (e.button === 3 || e.button === 4) { e.preventDefault(); return true; } return false; };
  addEventListener('mousedown', (e) => { side(e); send('keydown', e); }, true);
  addEventListener('mouseup', (e) => { side(e); send('keyup', e); }, true);
  addEventListener('auxclick', (e) => { if (!side(e) && e.button === 1 && inGame()) e.preventDefault(); }, true);
  addEventListener('contextmenu', (e) => { if (e.target === canvas || rebinding() || (inGame() && e.target.closest?.('#hud'))) e.preventDefault(); }, true);
  // fallback for browsers that ignore preventDefault on the side buttons: one same-URL history entry, re-pushed on back
  const trap = () => { try { history.pushState({ pfpTrap: 1 }, '', location.href); } catch {} };
  let armed = false; const arm = () => { if (armed) return; armed = true; trap(); }; // after the first interaction (browsers skip entries without one)
  addEventListener('pointerdown', arm, { capture: true, once: true }); addEventListener('keydown', arm, { capture: true, once: true });
  addEventListener('popstate', () => { if (armed) trap(); });
}

// [v339] modal / panel key isolation: Escape closes the topmost open panel; gameplay keys ignore the background while any is open
export function anyModalOpen({ allowTableView = false } = {}) {
  try {
    if (document.documentElement.dataset?.krakenGame === 'open' && !(allowTableView && document.documentElement.dataset.krakenWorldView === '1')) return true;
    const $ = (id) => document.getElementById(id);
    if ($('pfp-ship-supply-rack')&&!$('pfp-ship-supply-rack').hidden) return true;
    if ($('pfp-blacksmith')&&!$('pfp-blacksmith').hidden) return true;
    if (document.querySelector('.ship-paint[open]')) return true;
    if ($('npc-talk')) return true;
    if ($('harbor-tut')?.classList.contains('on')) return true;
    if ($('pumpfun-panel')?.classList.contains('on')) return true;
    if ($('pfp-admin-portal')?.classList.contains('on')) return true;
    if ($('inv-panel')?.classList.contains('on')) return true;
    if ($('crew-room')?.classList.contains('on') || $('ship-crew-roster')?.open) return true;
    if ($('sq-hall')?.classList.contains('on') || $('sq-note')?.classList.contains('open')) return true;
    const casino = $('casino-ui'), roulette = $('live-roulette-ui');
    for (const table of [casino, roulette, $('doubloon-table-ui')]) if (table?.classList.contains('on') && !(allowTableView && table.classList.contains('world-eye'))) return true;
    if ($('srv-modal')?.classList.contains('on')) return true;
    const srv = $('srv-modal'); if (srv && !srv.classList.contains('hidden') && srv.offsetParent) return true;
    if ($('pvp-harbor')?.classList.contains('hb-modal-open')) return true;
    if ($('pvp-menu') && !$('pvp-menu').classList.contains('hidden')) return true;
    const shop = $('shop'); if (shop && !shop.classList.contains('hidden') && shop.style.display !== 'none' && shop.offsetParent) return true;
    if (document.querySelector('.ishop-ov.on, #island-shop.on')) return true;
    if ($('ctl-ov') && !$('ctl-ov').classList.contains('hidden')) return true;
    if ($('pause') && !$('pause').classList.contains('hidden')) return true;
    if (document.documentElement.classList.contains('dk-board')) return true;
    if (document.documentElement.classList.contains('isle-map-open')) return true;
    if (document.documentElement.classList.contains('ui-profile')) return true;
    if (document.querySelector('.gp-modal.on')) return true;
    const acct = $('acct-login'); if (acct && !acct.classList.contains('hidden')) return true;
    return false;
  } catch { return false; }
}
/** Close the topmost open modal/panel. Returns true if something was closed. */
export function closeTopModal() {
  try {
    const $ = (id) => document.getElementById(id);
    const forge=$('pfp-blacksmith');if(forge&&!forge.hidden){forge.querySelector('[data-close]')?.click();return true;}
    const rack=$('pfp-ship-supply-rack');if(rack&&!rack.hidden){rack.querySelector('[data-close]')?.click();return true;}
    const paint=document.querySelector('.ship-paint[open] .paint-close'); if(paint){paint.click();return true;}
    if ($('npc-talk')) { $('npc-talk').querySelector('[data-close]')?.click(); return true; }
    if ($('pumpfun-panel')?.classList.contains('on')) { $('pumpfun-panel').querySelector('.ph-x')?.click(); return true; }
    if ($('sq-hall')?.classList.contains('on')) { $('sq-hall').querySelector('.sq-x')?.click(); return true; }
    if ($('sq-note')?.classList.contains('open')) { const pill=$('sq-note').querySelector('.sq-pill'); pill?.click(); pill?.focus({preventScroll:true}); return true; }
    if ($('pfp-admin-portal')?.classList.contains('on')) { $('pfp-admin-portal').querySelector('[data-close]')?.click(); return true; }
    if ($('crew-room')?.classList.contains('on')) { $('crew-room').querySelector('[data-close]')?.click(); return true; }
    if ($('inv-panel')?.classList.contains('on')) { $("inv-panel").classList.remove('on'); return true; }
    if ($('doubloon-table-ui')?.classList.contains('on')) { $('doubloon-table-ui').querySelector('[data-id="leave"]')?.click(); return true; }
    if ($('live-roulette-ui')?.classList.contains('on')) { $('live-roulette-ui').querySelector('[data-k="x"]')?.click(); return true; }
    if ($('casino-ui')?.classList.contains('on')) { try { $('casino-ui').querySelector('[data-k="x"]')?.click(); } catch {} $('casino-ui').classList.remove('on'); return true; }
    if ($('srv-modal')?.classList.contains('on')) { $('srv-modal').classList.remove('on'); return true; }
    const srv = $('srv-modal'); if (srv && !srv.classList.contains('hidden') && srv.offsetParent) { srv.classList.add('hidden'); srv.style.display = 'none'; return true; }
    if ($('pvp-harbor')?.classList.contains('hb-modal-open')) { $('pvp-harbor').classList.remove('hb-modal-open'); document.documentElement.classList.remove('hb-hub-open'); try { window.__pfpHarborHub?.close?.(); } catch {} return true; }
    if ($('pvp-menu') && !$('pvp-menu').classList.contains('hidden')) { $('pvp-menu').classList.add('hidden'); return true; }
    if ($('ctl-ov') && !$('ctl-ov').classList.contains('hidden')) { $('ctl-ov').classList.add('hidden'); return true; }
    if (document.documentElement.classList.contains('isle-map-open')) { try { document.getElementById('isle-map')?.querySelector('.im-x, .imap-x, [data-close]')?.click(); } catch {} document.documentElement.classList.remove('isle-map-open'); return true; }
    if (document.documentElement.classList.contains('dk-board')) { try { document.getElementById('dk-board-x')?.click(); } catch {} return true; }
    if (document.documentElement.classList.contains('ui-profile') && !['acct-login', 'acct-setpw'].some(id => $(id) && !$(id).classList.contains('hidden'))) { try { document.querySelector('#profile #pf-x, #ui-profile .up-x, .profile-x')?.click(); } catch {} document.documentElement.classList.remove('ui-profile'); return true; }
    const shop = $('shop'); if (shop && !shop.classList.contains('hidden') && shop.style.display !== 'none' && shop.offsetParent) { try { shop.querySelector('.close, .x, [data-close]')?.click(); } catch {} shop.classList.add('hidden'); return true; }
    if (document.querySelector('.ishop-ov.on')) { document.querySelector('.ishop-ov.on')?.classList.remove('on'); return true; }
    if (document.querySelector('.gp-modal.on')) { document.querySelector('.gp-modal.on')?.classList.remove('on'); return true; }
    return false;
  } catch { return false; }
}
export function installModalKeyIsolation() {
  if (typeof addEventListener !== 'function' || window.__pfpModalKeys) return;
  window.__pfpModalKeys = 1;
  addEventListener('keydown', (e) => {
    if (e.code !== 'Escape' || e.repeat) return;
    if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    if (!anyModalOpen()) return;
    if (closeTopModal()) { e.preventDefault(); e.stopImmediatePropagation(); }
  }, true);
}
