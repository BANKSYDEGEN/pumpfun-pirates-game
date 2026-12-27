import { tr,campaignTr,language } from './i18n.js';
// [Emerly gamepad] PUMPFUN PIRATES · CONTROLLERS (BANKSY 2:31 PM Nov 4: "work on control if they plug one in or try to play from
// PlayStation / Xbox web browser"). The standard Gamepad API (navigator.getGamepads, polled once per frame from main.js frame()).
// A pad drives the SAME input paths the keyboard / mouse / touch use: buttons send the bound key (js/keybinds.js binds, as a synthetic
// keydown / keyup, exactly like the mouse binds), so every gate (moored = no helm, on foot = no broadsides, the musket swallowing MouseR,
// Esc closing the top menu first) works unchanged. The sticks feed the walker joystick / camera + the ship camera directly.
// Menus: D-pad / left stick move a focus ring over the buttons of the top-most open menu, A clicks, B = Esc (back / close).
// Prompts say the pad button while a pad is in use ('A · TOSS A COIN'); a key press, a click or a touch switches them back.
// Consoles (Xbox Edge, PlayStation): never treated as phones (no touch sticks), TV-size UI, Xbox mouse-mode cursor asked off.
// &pad=0 (or ?pad=0) = off (no polling, no console tweaks: exactly as before).

export const PAD = {
  dead: 0.2,          // stick dead zone (radial, rescaled so just past it = 0)
  trig: 0.35,         // trigger press threshold (0-1)
  dig: 0.5,           // a stick counts as a D-pad press past this (menus, sails, steering)
  repeat: [380, 120], // menu / sail auto-repeat: first delay, then every (ms)
  look: [2.8, 1.7],   // on-foot camera turn (rad/s at full right stick): yaw, pitch
  orbit: [2.2, 1.2],  // ship camera orbit (rad/s): azimuth, polar
  aim: 420,           // musket look: virtual px/s at full stick (fed through tps.js look(), so AIM SENS + aim assist apply)
  rumble: true,
};
export const padOn = (search = '') => !/[?&]pad=0(&|$)/.test(String(search));
// standard mapping (https://w3c.github.io/gamepad/#remapping)
export const BTN = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, VIEW: 8, START: 9, L3: 10, R3: 11, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15, HOME: 16, TOUCHPAD: 17 };
export function manualLadderDpad(mode,buttons,canUse){
  if(mode!=='foot'||!(buttons[BTN.UP]||buttons[BTN.DOWN]))return null;
  const dir=+(!!buttons[BTN.UP])-(!!buttons[BTN.DOWN]);
  return canUse?.(dir)?dir:null;
}


// ---------- consoles ----------
// Xbox Edge: '... (Windows NT 10.0; Win64; x64; Xbox; Xbox Series X) ... Edg/...'. PS5: 'Mozilla/5.0 (PlayStation; PlayStation 5/10.20) AppleWebKit/...'
export function consoleKind(ua = '') { ua = String(ua); return /\bXbox\b/i.test(ua) ? 'xbox' : /PlayStation|PLAYSTATION/.test(ua) ? 'ps' : /Nintendo (Switch|WiiU)/i.test(ua) ? 'switch' : ''; }
const NAV = typeof navigator !== 'undefined' ? navigator : null;
const LOC = (() => { try { return typeof location !== 'undefined' ? location.search : ''; } catch { return ''; } })(); // (deno: no location)
import { toggleHudHidden } from './hudHide.js'; // [gold-hud]
export const PAD_ENABLED = padOn(LOC);
export const CONSOLE = PAD_ENABLED ? consoleKind(NAV?.userAgent || '') : '';

// ---------- pure helpers (node-tested: tests/gamepad.test.mjs) ----------
export const curve = (v) => Math.sign(v) * Math.pow(Math.abs(v), 1.5); // [pad-parity] gentle response curve on the look sticks: fine aim near the centre, full speed at the edge
import { gridNav } from './dock/shorePad.js'; // [pad-shore] row / column aware focus moves for item grids
import { initPadKeyboard, isPadKbField, openPadKeyboard, hidePadKeyboard, padKbIsLayer, padKbConsume, padKbHint } from './ui/padKeyboard.js'; // [pad-keyboard] on-screen keys for name + password, pad only
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export function deadzone(x, y, d = PAD.dead) { const m = Math.hypot(x, y); if (m <= d || !Number.isFinite(m)) return [0, 0]; const k = Math.min(1, (m - d) / (1 - d)) / m; return [x * k, y * k]; }
export function padBrand(id = '') { id = String(id); return /xbox|045e|xinput/i.test(id) ? 'xbox' : /054c|DualSense|DualShock|PlayStation|PS[345]\b/i.test(id) ? 'ps' : /057e|Nintendo|Pro Controller|Joy-Con/i.test(id) ? 'nintendo' : 'xbox'; }
const GLY = {
  xbox: { A: 'A', B: 'B', X: 'X', Y: 'Y', LB: 'LB', RB: 'RB', LT: 'LT', RT: 'RT', VIEW: 'VIEW', START: 'MENU', L3: 'L3', R3: 'R3', UP: '▲', DOWN: '▼', LEFT: '◀', RIGHT: '▶' },
  ps: { A: '✕', B: '○', X: '□', Y: '△', LB: 'L1', RB: 'R1', LT: 'L2', RT: 'R2', VIEW: 'CREATE', TOUCHPAD: 'TOUCHPAD', START: 'OPTIONS', L3: 'L3', R3: 'R3', UP: '▲', DOWN: '▼', LEFT: '◀', RIGHT: '▶' },
  nintendo: { A: 'B', B: 'A', X: 'Y', Y: 'X', LB: 'L', RB: 'R', LT: 'ZL', RT: 'ZR', VIEW: '−', START: '+', L3: 'L3', R3: 'R3', UP: '▲', DOWN: '▼', LEFT: '◀', RIGHT: '▶' }, // standard mapping is positional: the south button is Nintendo's B
};
export const glyphFor = (brand, b) => (GLY[brand] || GLY.xbox)[b] || b;
// one snapshot of a Gamepad (standard mapping; others best effort with the same indices)
export function readPad(gp) {
  const B = gp?.buttons || [], A = gp?.axes || [], val = (i) => { const b = B[i]; return b == null ? 0 : typeof b === 'object' ? (+b.value || (b.pressed ? 1 : 0)) : +b || 0; };
  const b = []; for (let i = 0; i < Math.max(17, B.length); i++) b[i] = i === 6 || i === 7 ? val(i) > PAD.trig : (typeof B[i] === 'object' ? !!B[i]?.pressed || val(i) > 0.5 : val(i) > 0.5);
  const [lx, ly] = deadzone(+A[0] || 0, +A[1] || 0), [rx, ry] = deadzone(+A[2] || 0, +A[3] || 0);
  return { b, hasTouchpad: padBrand(gp?.id) === 'ps' && B.length > BTN.TOUCHPAD, lt: val(6), rt: val(7), lx, ly, rx, ry, id: gp?.id || '', brand: padBrand(gp?.id), index: gp?.index ?? -1 };
}
// the pad that counts: the last one that pressed something (several pads = whoever touched one last)
export function pickPad(list, lastIndex = -1) { const pads = [...(list || [])].filter(p => p && p.connected !== false); if (!pads.length) return null; return pads.find(p => p.index === lastIndex) || pads[0]; }
export const anyInput = (s) => !!s && (s.b.some(Boolean) || Math.hypot(s.lx, s.ly) > 0 || Math.hypot(s.rx, s.ry) > 0);

// The button map, per mode. Each entry: an action name (see ACT below). '+' prefix = held (keydown on press, keyup on release).
// sea = sailing your ship (Waves, Battle Royale SOLO / SQUADS, the harbor); foot = walking the island (+ the sword pit / musket range);
// spec = spectating a battle; ui = any menu / shop / inventory / pop-up on top (focus navigation).
export const MAP = {
  sea: { [BTN.A]: 'enterHull|promptA', [BTN.X]: 'promptB|anchor', [BTN.Y]: 'goAshore|promptC', [BTN.TOUCHPAD]: 'map', [BTN.LT]: 'firePort', [BTN.RT]: 'fireStar', [BTN.LB]: 'firePort', [BTN.RB]: 'fireStar',
    [BTN.VIEW]: 'invite|menu', [BTN.START]: 'pause', [BTN.L3]: 'viewPreset', [BTN.R3]: 'goAshore|emote', [BTN.UP]: 'sailUp', [BTN.DOWN]: 'sailDown', [BTN.LEFT]: '+left', [BTN.RIGHT]: '+right', [BTN.B]: 'inventory', [BTN.HOME]: 'hideHud' }, // [gold-hud] GUIDE/PS button toggles Hide HUD · [invite-discreet] VIEW opens invite pill when one is pending (else BR menu)
  foot: { [BTN.A]: 'jump', [BTN.X]: 'weapon', [BTN.Y]: 'zipTurn|leaveHullDoor|promptA|promptB|promptC', [BTN.LEFT]: 'promptC', [BTN.RIGHT]: 'promptB', [BTN.TOUCHPAD]: 'map', [BTN.RT]: 'attack', [BTN.LT]: '+ads', [BTN.RB]: 'swap', [BTN.LB]: 'team|questLog',
    [BTN.VIEW]: 'invite|menu', [BTN.START]: 'pause', [BTN.L3]: 'viewPreset', [BTN.R3]: 'crouch', [BTN.UP]: 'emote', [BTN.DOWN]: 'inventory', [BTN.B]: 'inventory', [BTN.HOME]: 'hideHud' }, // [gold-hud]
  spec: { [BTN.A]: 'specFollow', [BTN.X]: 'specLeader', [BTN.Y]: 'specOverview', [BTN.B]: 'specHud', [BTN.LB]: 'specPrev', [BTN.RB]: 'specNext', [BTN.VIEW]: 'specBoard', [BTN.START]: 'pause' },
  ui: { [BTN.A]: 'click', [BTN.B]: 'back', [BTN.START]: 'back', [BTN.LB]: 'tabPrev', [BTN.RB]: 'tabNext', [BTN.Y]: 'click2', [BTN.X]: 'click3' },
  // [map-zoom] BANKSY 2:44 PM: while the ISLAND MAP is open — sticks pan/zoom, A recentre, B close (no sea fire / no menu focus fight)
  map: { [BTN.B]: 'mapClose', [BTN.START]: 'mapClose', [BTN.A]: 'mapRecentre', [BTN.X]: 'mapChartPin', [BTN.UP]: 'mapChartPrev', [BTN.DOWN]: 'mapChartNext', [BTN.LB]: 'mapZoomOut', [BTN.RB]: 'mapZoomIn' },
};
// One routing table for gameplay and action glyphs. Square is never an interaction on foot.
// Watercraft/swimming keep Cross primary; D-pad fills additional prompt slots without taking weapon selection.
export function footPromptBindings({prompt=[],alternateFoot=false,riding=false,fishing=false,fishingActive=false,deckMotion=false,overboard=false,collectSlot=-1,surfaceSlot=-1}={}) {
  if(riding)return ['A','Y',null,null];
  const slots=prompt.map((v,i)=>v?i:-1).filter(i=>i>=0);
  const buttons=alternateFoot&&!deckMotion&&!overboard?['A','Y']:['Y'];
  buttons.push(...(fishing||fishingActive?['LEFT','UP']:['RIGHT','LEFT','UP']));
  const mapped=[];
  // An offered pickup owns Triangle even while its receipt is pending. Do
  // not let a second press switch to surfacing, diving or another interaction.
  if(collectSlot>=0&&collectSlot<prompt.length){
    mapped[collectSlot]='Y';buttons.splice(buttons.indexOf('Y'),1);
    const ix=slots.indexOf(collectSlot);if(ix>=0)slots.splice(ix,1);
    if(buttons.includes('A')&&slots.includes(surfaceSlot)){
      mapped[surfaceSlot]='A';buttons.splice(buttons.indexOf('A'),1);slots.splice(slots.indexOf(surfaceSlot),1);
    }
  }
  slots.forEach((i,k)=>{mapped[i]=buttons[k]||null;});return mapped;
}
const promptAction=i=>['promptA','promptB','promptC','promptD'][i];
// Map owns a separate button; Triangle never falls through to a map toggle.
export function padAction(mode, button, snapshot = {}, ctx = {}) {
  if (mode === 'sea' || mode === 'foot') {
    if(mode==='sea'&&ctx.mooredHelm&&button===BTN.A)return 'setSailMoored';
    if(mode==='sea'&&ctx.mooredHelm&&button===BTN.X)return null;
    if(mode==='foot'){
      if(button===BTN.RB)return ctx.tps&&snapshot.b?.[BTN.LT]?'swap':null;
      if(button===BTN.X)return 'weapon';
      if(ctx.riding&&button===BTN.Y)return 'zipTurn';
      if(ctx.riding&&button===BTN.A)return 'promptA|jump';
      if(button===BTN.Y&&ctx.canLeaveHullDoor)return 'leaveHullDoor';
      if(button===BTN.RT&&ctx.sharkPunch)return 'sharkPunch';
      if(button===BTN.RIGHT&&(ctx.fishing||ctx.fishingActive))return 'fish';
      const route=footPromptBindings(ctx),name=Object.keys(BTN).find(k=>BTN[k]===button),i=route.indexOf(name);
      if(i>=0)return promptAction(i);
      if(button===BTN.A)return 'jump';
      if(button===BTN.Y||button===BTN.LEFT||button===BTN.RIGHT)return null;
    }
    if (button===BTN.RIGHT&&(ctx.fishing||ctx.fishingActive)) return 'fish';
    if (button === BTN.TOUCHPAD) return snapshot.hasTouchpad ? 'map' : null;
    if (button === BTN.START) return snapshot.hasTouchpad ? 'pause' : 'map|pause';
    // On pads using Start for the map, View/Create keeps settings reachable in Harbor.
    if (button === BTN.VIEW && !snapshot.hasTouchpad && ctx.harbor) return 'invite|pause';
  }
  return MAP[mode]?.[button];
}
// readable map for the CONTROLS overlay + the report (glyphs follow the pad brand)
export const MAP_HELP = {
  sea: [['LEFT STICK', 'steer · push up / down = more / less sail'], ['RIGHT STICK', 'look around'], ['RT / RB', 'fire starboard (right)'], ['LT / LB', 'fire port (left)'],
    ['A', 'Set sail at moored helm · enter hull (moored / anchored) · dock (near a berth)'], ['X', 'drop / weigh anchor at sea'], ['Y', 'Exit helm and walk deck · go ashore when available'], ['R3', 'Quick chat · go ashore when available'], ['B', 'inventory (harbor)'], ['D-PAD', '▲▼ sails · ◀▶ steer (▶ fishes when available)'], ['L3', 'Cycle Near / Medium / Far / First person'], ['VIEW', 'squad invite (when pending) · otherwise settings without touchpad / Battle Royale menu with touchpad'], ['TOUCHPAD', 'island map (PlayStation with touchpad click)'], ['MENU', 'island map without touchpad · otherwise settings'], ['GUIDE', 'hide / show HUD']],
  foot: [['LEFT STICK', 'walk (push all the way = sprint)'], ['RIGHT STICK', 'look / aim'], ['A', 'jump on land and deck · watercraft: use prompt'], ['X', 'cycle weapon (where allowed)'], ['Y', 'interact / take helm · watercraft secondary · zipline turn back'], ['LB', 'quest log / hint (while a quest is on, outside battle areas)'], ['L3', 'cycle Near / Medium / Far / First person'], ['D-PAD ◀ / ▶', 'additional prompts · ▶ fishes when available'],
    ['RT', 'swing sword / fire musket'], ['LT', 'aim down the sights (musket range)'], ['R3', 'crouch / stand · slide while sprinting'], ['RB', 'hold aim to swap shoulder'], ['LB', 'team FFA / RED / BLUE (in an area)'], ['B / D-PAD ▼', 'inventory'], ['D-PAD ▲', 'quick chat / extra prompt when all others occupied'], ['VIEW', 'squad invite (when pending) · otherwise settings without touchpad / Battle Royale menu with touchpad'], ['TOUCHPAD', 'island map (PlayStation with touchpad click)'], ['MENU', 'island map without touchpad · otherwise settings'], ['GUIDE', 'hide / show HUD']],
  ui: [['D-PAD / LEFT STICK', 'move'], ['A', 'select / press'], ['B / MENU', 'back / close (every menu)'], ['LB / RB', 'switch tabs'], ['RIGHT STICK', 'scroll'], ['◀ ▶ on a slider', 'change it']],
  map: [['LEFT STICK', 'pan the island map'], ['RIGHT STICK / LT·RT', 'zoom out / in'], ['LB / RB', 'zoom out / in (tap)'], ['A', 'recentre (fit whole island)'], ['D-PAD ↑ / ↓', 'choose a charted landmark'], ['X', 'pin / clear the selected landmark'], ['Y', 'open or close the player list'], ['B', 'back from player list / close map']],
};
// the one-line hint (title, pause, the HUD) while a pad is in use
export function padLine(short = false, b = brand) { const g = (k) => glyphFor(b, k);
  return short ? `${tr('left stick steer')} · ▲▼ ${tr('sails')} · ${g('LT')}/${g('RT')} ${tr('broadsides')} · ${g('X')} ${tr('anchor')} · ${g('Y')} ${tr('exit helm')} · L3 ${tr('camera')} · ${tr('right stick look')}`
    : `${tr('left stick steer / walk')} · ▲▼ ${tr('sails')} · ${g('LT')}/${g('RT')} ${tr('broadsides')} (${tr('on foot')} ${g('RT')} ${tr('swing / fire')}) · ${g('A')} ${tr('set sail / jump / enter hull')} · ${g('X')} ${tr('anchor / change weapon')} · ${g('Y')} ${tr('enter / exit helm / interact')} · L3 ${tr('camera')} · ${g('B')} ${tr('inventory / back')} · ${tr('right stick look')} · TOUCHPAD / ${g('START')} ${tr('map')} · ${g('VIEW')} ${tr('settings without touchpad')}`; }
// the CONTROLS overlay's controller section (button names follow the pad in use: Xbox A/B/X/Y, PlayStation ✕/○/□/△)
export function padHelpHtml(b = brand) {
  const g = (t) => t.replace(/\b(LT|RT|LB|RB|TOUCHPAD|VIEW|MENU|A|B|X|Y)\b/g, (m) => glyphFor(b, m === 'MENU' ? 'START' : m));
  const sec = (h, rows) => `<h4>${h}</h4><table><tbody>${rows.map(([k, v]) => `<tr><td>${g(k)}</td><td>${v}</td></tr>`).join('')}</tbody></table>`;
  return `<div id="pad-help"><p class="muted">🎮 CONTROLLER${connected ? '' : ' (plug one in or press a button)'}</p>${sec('SAILING', MAP_HELP.sea)}${sec('ON FOOT', MAP_HELP.foot)}${sec('ISLAND MAP', MAP_HELP.map)}${sec('MENUS', MAP_HELP.ui)}</div>`;
}
// "a|b": a when it applies, else b. Returns the resolved action (pure; ctx = { prompt: [bool, bool], area, tps, docked, harbor })
export function resolve(action, ctx = {}) {
  if (!action) return null;
  for (const a of action.split('|')) {
    const n = a.replace(/^\+/, '');
    if (n === 'promptA' && !ctx.prompt?.[0]) continue;
    if (n === 'promptB' && (!ctx.prompt?.[1] || ctx.riding)) continue; // [pad-parity] on the zipline X / D-pad ▶ never hijack the weapon switch: TURN BACK is its own button (Y)
    if (n === 'promptC' && !ctx.prompt?.[2]) continue;
    if (n === 'promptD' && !ctx.prompt?.[3]) continue;
    if (n === 'zipTurn' && !ctx.riding) continue;
    if (n === 'crouch' && (!ctx.canCrouch || ctx.riding)) continue;
    if (n === 'questLog' && !ctx.quests) continue; // [pad-parity] LB on foot (outside a battle area) opens the quest log while a quest is on
    if (n === 'attack' && !(ctx.area || ctx.armed)) continue; // [t1734u] RT swings/fires with a drawn weapon in open-world PvP too
    if (n === 'team' && !ctx.area) continue;
    if ((n === 'ads' || n === 'swap') && !ctx.tps) continue;
    if (n === 'goAshore' && !ctx.canGoAshore) continue;
    if (n === 'enterHull' && !ctx.canEnterHull) continue; // Cross / A enters only while moored or anchored
    if (n === 'leaveHullDoor' && !ctx.canLeaveHullDoor) continue; // [v350 t1838u] Triangle / Y = LEAVE HULL only at the exit door
    if ((n === 'map' || n === 'inventory') && !ctx.harbor) continue;
    if (n === 'invite' && !ctx.invites) continue; // [invite-discreet] VIEW only steals the invite when a pill is up
    return a;
  }
  return null;
}
// the key each action sends (codes from the live binds; avoid E for broadsides so the dock's E prompt never eats a shot)
export function keyFor(n, binds = () => []) {
  const pick = (id, avoid = []) => { const b = binds(id).filter(Boolean); return b.find(c => !avoid.includes(c)) || b[0] || ''; };
  switch (n) {
    case 'firePort': return pick('firePort', ['KeyE']); case 'fireStar': return pick('fireStar', ['KeyE']);
    case 'sailUp': return pick('sailUp', ['MouseR', 'MouseM', 'Mouse4', 'Mouse5']); case 'sailDown': return pick('sailDown', ['MouseR', 'MouseM', 'Mouse4', 'Mouse5']);
    case 'left': case 'right': case 'anchor': case 'camera': case 'map': case 'jump': case 'sprint': case 'crouch': return pick(n, ['MouseR', 'MouseM', 'Mouse4', 'Mouse5']);
    case 'shop': return pick('shop');
    case 'pause': case 'back': return 'Escape';
    case 'promptA': return 'KeyE'; case 'attack': return 'KeyR'; case 'team': return 'KeyG'; case 'emote': return 'KeyT'; case 'weapon': return 'KeyQ'; // Q = cycle weapon
    case 'specFollow': return 'KeyF'; case 'specLeader': return 'KeyL'; case 'specOverview': return 'KeyO'; case 'specHud': return 'KeyH'; case 'specPrev': return 'KeyQ'; case 'specNext': return 'Period'; case 'specBoard': return 'Tab';
    default: return '';
  }
}
// spatial focus move: from rect `from`, the best of `rects` in direction dir ('up' | 'down' | 'left' | 'right'); returns its index or -1
export function spatialPick(from, rects, dir) {
  const cx = (r) => r.left + r.width / 2, cy = (r) => r.top + r.height / 2, fx = cx(from), fy = cy(from);
  let best = -1, bs = Infinity;
  rects.forEach((r, i) => {
    const dx = cx(r) - fx, dy = cy(r) - fy;
    const main = dir === 'left' ? -dx : dir === 'right' ? dx : dir === 'up' ? -dy : dy, side = dir === 'left' || dir === 'right' ? Math.abs(dy) : Math.abs(dx);
    // overlap on the cross axis counts as "in line" (a row of buttons / a grid column)
    const overlap = dir === 'left' || dir === 'right' ? Math.min(r.bottom, from.bottom) - Math.max(r.top, from.top) : Math.min(r.right, from.right) - Math.max(r.left, from.left);
    if (main <= 1) return; const s = main + side * (overlap > 0 ? 0.3 : 2.2); if (s < bs) { bs = s; best = i; }
  });
  return best;
}
// auto-repeat for held directions (menus / sails): true on press, then after repeat[0] ms, then every repeat[1] ms
export function repeater() { const t = {}; return (key, down, now) => { if (!down) { delete t[key]; return false; } if (!(key in t)) { t[key] = now + PAD.repeat[0]; return true; } if (now >= t[key]) { t[key] = now + PAD.repeat[1]; return true; } return false; }; }

// ---------- live state (browser) ----------
const subs = new Set();
let active = false, brand = 'xbox', connected = 0;
export const padActive = () => active;
export const padConnected = () => connected > 0;
// Sail hold still emits its existing game keys, but generated repeats are not new player activity.
const autoRepeatKeys = new WeakSet();
export const isPadAutoRepeat = event => autoRepeatKeys.has(event);
export const padGlyph = (b) => glyphFor(brand, b);
export const onPadMode = (f) => { subs.add(f); return () => subs.delete(f); };
// prompt key label: the pad button while a pad is in use, else the keyboard key (slot 0 = the main prompt (A), 1 = the second one (X))
export const promptKey = (key, slot = 0, padBtn = null) => {
  if (!active) return key;
  if (padBtn) return padGlyph(padBtn); // Explicit contextual face-button glyph regardless of which #dk-acts slot it sits in
  if (slot === 0) return padGlyph('A');
  if (slot === 1) return padGlyph('X');
  if (slot === 2) return padGlyph('Y'); // [pad-parity] 3rd prompt = Y / △ (promptC)
  return key;
};
function setActive(v, b = brand) {
  v = !!v; if (v === active && b === brand) return; active = v; brand = b;
  const d = typeof document !== 'undefined' ? document.documentElement : null;
  if (d) { d.classList.toggle('pfp-pad', v); d.classList.toggle('pfp-pad-ps', v && b === 'ps'); }
  if (!v) clearFocusRing();
  subs.forEach(f => { try { f(v); } catch (e) { console.warn('[pad]', e); } });
}
// dock/index.js registers what only it knows (on foot, the walker, the prompt buttons, the battle areas)
export const padHooks = { dock: null };
export const registerPadDock = (h) => { padHooks.dock = h; };
let _rumble = null; export const padRumble = (w, s, ms) => { if (active) _rumble?.(w, s, ms); }; // [fish2] the fishing dock: a bite / a pull / a snap (only while the pad is the input)

// ---------- menus: what is open on top ----------
// top-most first; the first one that is really on screen is the layer the focus ring walks
const LAYERS = ['#pad-kb', '#new-wardrobe-preview', '#ship-crew-roster[open]', '#pfp-dom-confirm', '.ship-paint[open]', '#seas-crowded', '.iv-menu', '#hs-split-pop', '#pfp-admin.on', '#pfp-admin-portal.on', '#story-card.on', '#first-voyage-journal[data-offer-open="1"]', '#first-voyage-journal[data-puzzle-pad="1"]', '#first-voyage-journal[data-campaign-pad="1"]', '#ctl-ov', '#crew-room.on', '#casino-ui.on', '#fr-panel', '.pfp-hatcolor', '#prest-confirm', '.ishop-confirm', '#pfp-share', '#acct-login', '#ch-reveal', '#tm-reveal', '#tm-map', 'html.isle-map-open #soc-panel[data-pad-roster]', '#isle-map', '#emote-wheel',
  '#iv-pick-ok', '#iv-pick', '#inv-panel', '#island-shop', '#shop', '#pumpfun-panel', '#plaza-panel', '#sq-hall', '#sq-note.open', '#profile', '#pvp-menu', '#pvp-entry', '#waves-skins', '.faq', '#pause', '#pvp-dead', '#gameover', '#title']
  // [pad-parity] overlays that were missing (the pad kept steering the game under them, A jumped, B opened the inventory) + any ARIA dialog
  .concat(['#harbor-tut', '#tutorial', '#hs-panel', '#dk-skins', '#srv-modal', '#parrot-cage-panel', '#pet-panel', '#pilly-panel', '#usa250-ui', '#mm-modal', '#waves-entry', '#pvp-offer', '.gp-modal:not(.hidden)', '#pvp-harbor.hb-modal-open', '[role=alertdialog]', '[role=dialog][aria-modal=true]', '[role=dialog]']); // [invite-discreet] #sq-note.open = expanded invite panel (pill alone stays non-blocking)
const FOCUSABLE = 'button, a[href], input:not([type=hidden]), select, textarea, [tabindex]:not([tabindex="-1"]), [role=button], [role=menuitem], [role=tab], [role=radio], :is(#story-card details, #profile details[data-xp-board], #shop .ship-roadmap) > summary:first-of-type:not([tabindex="-1"]), .ew-opt, .iv-slot, [data-id], [data-skin], tr[data-id], .hs-slot:not(.hs-empty-slot), .cas-pick, .cas-chip, .fr-b, .sc-x, [data-sp-set]'; // + the inventory / shop card grids (divs with a click handler)
function shown(el) {
  if (!el || el.hidden || !el.isConnected) return false; const r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2) return false;
  const cs = getComputedStyle(el); if (cs.visibility === 'hidden' || cs.display === 'none' || +cs.opacity < 0.05) return false;
  return r.right > 0 && r.bottom > 0 && r.left < innerWidth && r.top < innerHeight;
}
export function topLayer() {
  if (typeof document === 'undefined') return null;
  for (const s of LAYERS) for (const el of document.querySelectorAll(s)) if (!el.classList.contains('hidden') && shown(el)) return el;
  if (document.documentElement.classList.contains('dk-board')) { const b = document.getElementById('pvp-board') || document.querySelector('.harbor-card, #harbor-card'); if (b && shown(b)) return b; }
  return null;
}
function styleShown(el) { if (!el.isConnected) return false; const cs = getComputedStyle(el); return cs.visibility !== 'hidden' && cs.display !== 'none' && +cs.opacity >= 0.05; }
// The current campaign journal's localized NPC offers need the same
// root scrolling as the standalone tracker. English/rollback offers stay as before.
function localizedCampaignOffer(root){return !!root?.matches?.('#first-voyage-journal[data-campaign-journal="1"][data-offer-open="1"]')&&language()!=='en';}
function campaignScroll(root){return !!root?.matches?.('#first-voyage-journal[data-campaign-pad="1"]')||localizedCampaignOffer(root);}
// Nearest scrolling ancestor; campaign controls may scroll at their root.
function scrollBox(el, root) { for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
  if(a===root&&!campaignScroll(root))break;
  const o = getComputedStyle(a).overflowY; if ((o === 'auto' || o === 'scroll') && a.scrollHeight > a.clientHeight + 2) return a;
  if(a===root)break;
} return null; }
// Blank backpack cells are destinations only while arranging, not inventory actions.
const emptyBrowseSlot = el => el.matches('#inv-panel .iv-slot[data-i][tabindex="-1"]');
function focusables(root) {
  const base = [...root.querySelectorAll(FOCUSABLE)], seen = new Set(base);
  // [pad-parity] clickable divs / cards with no role (shop cards, house storage cells, list rows): anything that shows a pointer cursor and isn't inside a focusable
  for (const el of root.querySelectorAll('div, li, span, img, label, td, tr, section, article, i, b')) {
    if (seen.has(el) || el.closest('button, a[href], select, textarea')) continue;
    if (el.children.length > 12) continue;
    let cs; try { cs = getComputedStyle(el); } catch { continue; } if (cs.cursor !== 'pointer' || cs.pointerEvents === 'none') continue;
    const par = el.parentElement; if (par && par !== root && seen.has(par)) continue; // outermost clickable only
    if (par && par !== root && getComputedStyle(par).cursor === 'pointer' && !par.matches('body, html')) continue;
    base.push(el); seen.add(el);
  }
  const out = []; for (const el of base) { if (el.disabled || emptyBrowseSlot(el) || el.closest('[hidden], .hidden')) continue;
    const sc = scrollBox(el, root);
    const dresserRow = root.matches('#island-shop.wardrobe') && el.closest('.ishop-chips,.ishop-subchips');
    if (dresserRow && dresserRow.scrollWidth > dresserRow.clientWidth + 2) {
      if (styleShown(el)) out.push(el);
      continue;
    }
    if (sc) { // [pad-shore] a cell inside a scrolling grid / list: focusable even while scrolled out of view (setRing scrolls it in) - style checks only
      if (!styleShown(el)) continue; out.push(el); continue; }
    if (!shown(el)) continue;
    const r = el.getBoundingClientRect(), x = Math.min(innerWidth - 1, Math.max(0, r.left + r.width / 2)), y = Math.min(innerHeight - 1, Math.max(0, r.top + r.height / 2)), hit = document.elementFromPoint(x, y);
    if (hit && hit !== el && !el.contains(hit) && !hit.contains(el)) continue; // covered by something on top
    out.push(el); }
  return out;
}
let ring = null, ringPos = null; // ringPos = where the focused control sat last frame (a re-rendered grid hands the focus to the control at the same spot, never back to the first one)
function clearFocusRing() { ring?.classList.remove('pad-focus'); ring?.removeAttribute?.('data-padpos'); ring = null; }
// [pad-parity] .pad-focus forces position:relative: never on absolute / fixed controls (the story card ✕, split buttons)
function setRing(el) { if (ring === el) return; ringPos = null; clearFocusRing(); if (!el) return; ring = el; try { if (getComputedStyle(el).position !== 'static') el.setAttribute('data-padpos', '1'); } catch {} el.classList.add('pad-focus'); try { el.focus({ preventScroll: true }); } catch {} try { el.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch {} }
const GRID = '.iv-slot, .hs-slot, .ishop-card, .skin-card, [data-skin], .cas-pick'; // item cells: grid-aware moves
const FIRST = ['#btn-pvp', '#pvp-entry-go', '#btn-resume', '#we-go', '#ws-done', '#al-go', '#pvp-dead-menu', '#iv-pick-ok [data-ok="no"]', '[data-ok="yes"]', '[autofocus]', '.primary', 'button.big', '.ew-opt', '.iv-act button:not([disabled])', '.iv-slot.sel', '.gp-row', '.cr-choices button[aria-pressed=true]', '.cr-choices button:not([disabled])', '.iv-slot[data-k]', '.iv-slot[data-i]', '.hs-slot:not(.hs-empty-slot)', '.ishop-card']; // [v350 t1840u] inventory / give-picker · [pad-shore] item grids start on an item, not the ✕
// A panel that knows the identity of a removed control can restore the
// controller cursor explicitly rather than relying on spatial proximity.
export function restorePadFocus(previous,next) {
  if(ring!==previous || previous?.isConnected || !next?.isConnected || next.disabled)return false;
  setRing(next);return true;
}
function startFocus(list) {
  const active=document.activeElement;
  if(active?.matches('#iv-pick .gp-row, #iv-pick .gp-x, #island-shop.wardrobe .ishop-look, #first-voyage-journal[data-campaign-pad="1"] [data-journal-control]')&&list.includes(active))return active;
  for (const q of FIRST) { const e = list.find(x => x.matches(q)); if (e) return e; } return list.find(e => e.tagName === 'BUTTON') || list[0] || null; } // the main button of each screen first
function nearestTo(list, p) { let best = null, bd = Infinity; for (const e of list) { const r = e.getBoundingClientRect(), d = Math.hypot(r.left + r.width / 2 - p.x, r.top + r.height / 2 - p.y); if (d < bd) { bd = d; best = e; } } return best; }
function activate(el) {
  if (!el) return;
  if (el.tagName === 'INPUT' && /^(text|search|email|password|number|tel|url)$/i.test(el.type || 'text')) { el.focus(); if (active && isPadKbField(el)) openPadKeyboard(el); else return; if (isPadKbField(el)) return; } // [pad-keyboard] pad-only on-screen keys for name / password; other fields still open the OS keyboard
  if (el.tagName === 'SELECT') { el.focus(); try { el.showPicker?.(); } catch {} return; }
  const r = el.getBoundingClientRect(), o = { bubbles: true, cancelable: true, composed: true, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2, button: 0, buttons: 1, pointerId: 31, pointerType: 'mouse', isPrimary: true, view: window };
  // a real click's sequence: some controls listen to pointerdown (hold buttons, the prompt buttons), most to click
  const P = typeof PointerEvent === 'function' ? PointerEvent : MouseEvent;
  el.dispatchEvent(new P('pointerdown', o)); el.dispatchEvent(new MouseEvent('mousedown', o));
  el.dispatchEvent(new P('pointerup', { ...o, buttons: 0 })); el.dispatchEvent(new MouseEvent('mouseup', { ...o, buttons: 0 }));
  if (el.isConnected) el.click();
}
function nudgeRange(el, d) { const st = +el.step || 1, v = clamp(+el.value + d * st * Math.max(1, Math.round(((+el.max || 100) - (+el.min || 0)) / 20 / st)), +el.min || 0, +el.max || 100); el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); }
function tabStep(root, d) {
  const getTabs = () => { let tabs = [...root.querySelectorAll('[role=tab], [id^="tab-"], [class*="tabs"] > button, button[class*="tab"]')].filter(shown); if (tabs.length < 2) return null;
    const row = tabs[0].parentElement; if (tabs.filter(t => t.parentElement === row).length > 1) tabs = tabs.filter(t => t.parentElement === row); return tabs; }; // the top tab row only (the island shop has a 2nd row of slots)
  const tabs = getTabs(); if (!tabs) return false;
  const cur = tabs.findIndex(t => t.matches('.on, .active, .sel, .selected, [aria-selected="true"]')); const ni = (Math.max(0, cur) + d + tabs.length) % tabs.length, n = tabs[ni];
  activate(n);
  if (!n.isConnected) { const again = getTabs(); setRing(again?.[Math.min(ni, again.length - 1)] || n); } else setRing(n); // [pad-shore] the panel re-renders its tabs on a switch (shop slot chips, crew room): keep the ring on the same tab, no jump to the top-left
  return true;
}
function scrollLayer(root, dy) {
  // Berth's portrait planner scrolls inside the dialog, including when the ring is still on a tab.
  const planner = root.matches('.ship-paint') && root.querySelector('#berth-upgrades-panel:not([hidden])');
  if (planner && planner.scrollHeight > planner.clientHeight + 2 && /(auto|scroll)/.test(getComputedStyle(planner).overflowY)) { planner.scrollTop += dy; return; }
 let el = ring || root; while (el && el !== document.body) { const cs = getComputedStyle(el); if (/(auto|scroll)/.test(cs.overflowY) && el.scrollHeight > el.clientHeight + 2) { el.scrollTop += dy; return; } el = el.parentElement; } root.scrollTop += dy; }

// ---------- the driver ----------
// opts: { game() -> { state, mode }, controls (OrbitControls), camera, binds(id) -> codes, spectating() -> bool, onActivity() }
const deadTrigger=v=>Math.max(0,(v-.12)/.88);
export function initGamepad(opts = {}) {
  if (!PAD_ENABLED || typeof window === 'undefined') return { tick() {}, on: false };
  const doc = document.documentElement;
  if (CONSOLE) { doc.classList.add('pfp-console', 'pfp-' + CONSOLE); try { if ('gamepadInputEmulation' in NAV || CONSOLE === 'xbox') NAV.gamepadInputEmulation = 'gamepad'; } catch {} } // legacy Xbox: ask for raw pad input, no mouse cursor
  const style = document.createElement('style'); style.textContent = CSS; document.head.appendChild(style);
  initPadKeyboard({ padActive: () => active, onPadMode, padGlyph }); // [pad-keyboard]
  const hasApi = typeof NAV?.getGamepads === 'function';
  // consoles: B can mean the browser's BACK (Xbox Edge in mouse mode): one same-URL history entry, re-pushed on back, from the first pad press
  let trapped = false; const trap = () => { try { history.pushState({ pfpPad: 1 }, '', location.href); } catch {} };
  if (CONSOLE) { onPadMode((v) => { if (v && !trapped) { trapped = true; trap(); } }); addEventListener('popstate', () => { if (trapped) trap(); }); }
  let lastIdx = -1, prev = null, lastPadT = -1e9; const held = new Map(), btnHeld = new Map(), rep = repeater(); // held: action -> key code down; btnHeld: button -> its held action
  const pads = () => { try { return hasApi ? NAV.getGamepads() : []; } catch { return []; } };
  const recount = () => { connected = [...pads()].filter(p => p && p.connected !== false).length; doc.classList.toggle('pfp-padc', connected > 0); };
  addEventListener('gamepadconnected', (e) => { recount(); lastIdx = e.gamepad?.index ?? lastIdx; console.info('[pad] connected', e.gamepad?.id); });
  addEventListener('gamepaddisconnected', () => { recount(); prev = null; releaseAll(); if (!connected) setActive(false); });
  // back to keyboard / mouse / touch prompts on a REAL key / click / touch (not ours, not the click Xbox mouse mode makes from the A button)
  const human = (e) => { if (!e.isTrusted || !active) return; if (performance.now() - lastPadT < 250) return; setActive(false); };
  addEventListener('keydown', human, true); addEventListener('pointerdown', human, true); addEventListener('touchstart', human, { capture: true, passive: true });
  if (!CONSOLE) { let mx = null; addEventListener('mousemove', (e) => { if (!e.isTrusted) return; if (mx && Math.hypot(e.screenX - mx[0], e.screenY - mx[1]) > 40) human(e); mx = [e.screenX, e.screenY]; }, { passive: true }); }
  const target = () => { const a = document.activeElement; return a && a !== document.body && a.tagName !== 'CANVAS' && !a.closest?.('#hud') ? a : document.body; };
  function key(code, down, repeated = false) {
    if (!code) return; const t = down ? target() : document.body;
    const event = new KeyboardEvent(down ? 'keydown' : 'keyup', { code, key: code === 'Escape' ? 'Escape' : code === 'Tab' ? 'Tab' : code === 'Space' ? ' ' : code.replace(/^Key/, '').toLowerCase(), bubbles: true, cancelable: true });
    if (down && repeated) autoRepeatKeys.add(event);
    t.dispatchEvent(event);
  }
  const tap = (code, repeated = false) => { key(code, true, repeated); key(code, false); };
  function releaseAll() { for (const [, c] of held) if (c) key(c, false); held.clear(); btnHeld.clear(); const D = padHooks.dock; D?.move?.(0, 0, false); D?.ads?.(false); D?.noclipPad?.(); }
  const rumble = (w = 0.25, s = 0.15, ms = 60) => { if (!PAD.rumble || !prefRumble()) return; try { const gp = pickPad(pads(), lastIdx); const va = gp?.vibrationActuator; va?.playEffect?.(va.type || 'dual-rumble', { duration: ms, weakMagnitude: w, strongMagnitude: s }); } catch {} };
  _rumble = rumble; // [fish2]
  const prefRumble = () => { try { return localStorage.getItem('pfp_pad_rumble') !== '0'; } catch { return true; } };

  function mode() {
    const g = opts.game?.() || {};
    const top = topLayer();
    if (top && top.id === 'isle-map') return 'map'; // [map-zoom] sticks pan/zoom the full map (not menu focus)
    if (top || (g.state && g.state !== 'playing' && !opts.spectating?.())) return 'ui';
    if (doc.classList.contains('pvp-spec') || opts.spectating?.()) return 'spec';
    if(padHooks.dock?.noclipActive?.())return 'noclip';
    return padHooks.dock?.onFoot?.() ? 'foot' : 'sea';
  }
  function context() { const D = padHooks.dock; return { deckMotion:!!D?.deckMotion?.(),overboard:!!D?.overboard?.(),sharkPunch:!!D?.sharkPunch?.(),fishing:!!D?.fishing?.(),fishingActive:!!D?.fishingActive?.(),prompt: D?.prompts?.() || [false, false], collectSlot:D?.collectSlot?.()??-1,surfaceSlot:D?.surfaceSlot?.()??-1, area: !!D?.zone?.(), armed: !!D?.armed?.(), tps: !!D?.tps?.()?.on, harbor: !!D?.on?.(), invites: !!D?.hasInvites?.(), canEnterHull: !!D?.canEnterHull?.(), canGoAshore: !!D?.canGoAshore?.(), canLeaveHullDoor: !!D?.canLeaveHullDoor?.(), riding: !!D?.riding?.(), canCrouch: !!D?.canCrouch?.(), mooredHelm:!!D?.mooredHelm?.(),alternateFoot:!!D?.alternateFoot?.(), quests: !!D?.quests?.() }; }

  function doAction(a, down, m, focus=false) {
    const hold = a.startsWith('+'), n = hold ? a.slice(1) : a, D = padHooks.dock;
    if(n==='viewPreset'){if(down)opts.toggleView?.();return;}
    if(n==='setSailMoored'){if(down)D?.setSailMoored?.();return;}
    if(n==='fish'){if(down)D?.fish?.();return;}
    if(n==='sharkPunch'){if(down)D?.punchShark?.();return;}
    if (n === 'promptA' || n === 'promptB') { if (down) { D?.press?.(n === 'promptA' ? 0 : 1); rumble(0.15, 0, 40); } return; }
    if (n === 'promptC' || n === 'promptD') { if (down) { D?.press?.(n === 'promptC' ? 2 : 3); rumble(0.15, 0, 40); } return; } // [pad-parity] the 3rd prompt (WEIGH ANCHOR, CHANGE SKIN…) had no pad button
    if (n === 'questLog') { if (down) { D?.questLog?.(focus); rumble(0.1, 0, 30); } return; }
    if (n === 'zipTurn') { if (down) { D?.zipTurn?.(); rumble(0.2, 0, 50); } return; }
    if (n === 'goAshore') { if (down) { D?.goAshore?.(); rumble(0.15, 0, 40); } return; }
    if (n === 'enterHull') { if (down) { D?.enterHull?.(); rumble(0.15, 0, 40); } return; } // Cross / A
    if (n === 'leaveHullDoor') { if (down) { D?.leaveHullDoor?.(); rumble(0.15, 0, 40); } return; } // [v350 t1838u]
    if (n === 'weapon') { if (down) { if (D?.cycleWeapon) D.cycleWeapon(); else tap('Tab'); rumble(0.12, 0, 30); } return; }
    if (n === 'ads') { D?.ads?.(down); return; }
    if (n === 'swap') { if (down) D?.tps?.()?.swap?.(); return; }
    if (n === 'camBehind') { if (down) D?.camBehind?.(); return; }
    if (n === 'menu') { if (down) document.getElementById('btn-pvp-menu')?.click(); return; }
    if (n === 'inventory') { if (down) { if (D?.posed?.()) D.standUp?.(); else document.getElementById('tm-btn')?.click(); } return; } // [bed-desk] B = GET UP while lying / seated
    if (n === 'hideHud') { if (down) toggleHudHidden(); return; } // [gold-hud]
    if (n === 'invite') { if (down) D?.openInvites?.(); return; } // [invite-discreet] VIEW → expand the under-inventory invite pill
    if (n === 'sprint') { sprint = down; return; }
    if (n === 'crouch' && m === 'foot') { if (down) D?.crouch?.(); return; }
    if (n === 'jump' && m === 'foot') { if (down) D?.jump?.(); return; }
    if (n === 'mapClose') { if (down) D?.islandMap?.close?.(); return; } // [map-zoom]
    if (n === 'mapRecentre') { if (down) D?.islandMap?.resetView?.(); return; }
    if (n === 'mapZoomIn') { if (down) D?.islandMap?.zoomIn?.(); return; }
    if (n === 'mapZoomOut') { if (down) D?.islandMap?.zoomOut?.(); return; }
    if (n === 'mapChartPrev' || n === 'mapChartNext') { if (down) D?.islandMap?.chartChoose?.(n === 'mapChartPrev' ? -1 : 1); return; }
    if (n === 'mapChartPin') { if (down) D?.islandMap?.chartPinChoice?.(); return; }
    const code = keyFor(n, opts.binds);
    if (hold) { if (down) { held.set(n, code); key(code, true); } else { key(code, false); held.delete(n); } return; }
    if (down) { tap(code); if (n === 'fireStar' || n === 'firePort' || n === 'attack') rumble(n === 'attack' ? 0.3 : 0.45, n === 'attack' ? 0.1 : 0.3, 90); }
  }
  let sprint = false, steer = 0, lastMode = '', modeT = -1e9;
  let lastStickT = -Infinity, lx = 0, ly = 0, rx = 0, ry = 0;
  function stickActivity(s, now) {
    // Snapshots have already been deadzoned. Retain the last meaningful sample
    // so slow turns add up, but drift and indefinitely held directions do not.
    if (now - lastStickT < 180) return;
    let used = false;
    if (Math.hypot(s.lx, s.ly) < .06) { lx = ly = 0; }
    else if (Math.hypot(s.lx, s.ly) >= .16 && Math.hypot(s.lx - lx, s.ly - ly) >= .12) { lx = s.lx; ly = s.ly; used = true; }
    if (Math.hypot(s.rx, s.ry) < .06) { rx = ry = 0; }
    else if (Math.hypot(s.rx, s.ry) >= .16 && Math.hypot(s.rx - rx, s.ry - ry) >= .12) { rx = s.rx; ry = s.ry; used = true; }
    if (used) { lastStickT = now; opts.onActivity?.(); }
  }

  function uiFrame(s, p, now, dt) {
    const root = topLayer() || document.getElementById('title') || document.body;
    if(root.id==='soc-panel'&&[BTN.B,BTN.Y,BTN.START].some(b=>s.b[b]&&!p.b[b])){
      root._closePadRoster?.();
      document.querySelector('#isle-map > canvas')?.focus({preventScroll:true});
      return;
    }
    if(root.matches?.('#first-voyage-journal[data-campaign-pad="1"]')&&[BTN.B,BTN.START].some(b=>s.b[b]&&!p.b[b])){
      // Back is not a spatial click; it always works on a short journal.
      root.querySelector('[data-journal-focus="campaign-close"]')?.click();
      return;
    }
    let list = null; // the focus list only when it is needed (big shop grids: elementFromPoint per card)
    const L = () => { if (!list) { list = focusables(root); if (!list.length && root !== document.body && !campaignScroll(root)) list = focusables(document.body); } return list; };
    if (ring && !ring.isConnected && ringPos && root !== document.body) { const near = nearestTo(L(), ringPos); if (near) setRing(near); } // [pad-shore] the panel re-rendered (select / equip / tab): keep the cursor where it was
    if (!ring || !ring.isConnected || !root.contains(ring) || ring.disabled || emptyBrowseSlot(ring) || !(scrollBox(ring, root) ? styleShown(ring) : shown(ring))) setRing(startFocus(L()));
    if (ring?.isConnected) { const rr = ring.getBoundingClientRect(); ringPos = { x: rr.left + rr.width / 2, y: rr.top + rr.height / 2 }; }
    hintBar(root);
    const wheel = root.id === 'emote-wheel', sk = wheel ? 0 : 1; // [pad-parity] the quick-chat wheel is picked by stick ANGLE, not by spatial steps
    if (wheel && Math.hypot(s.lx, s.ly) > 0.6) { const opts = [...root.querySelectorAll('.ew-opt')], n = opts.length; if (n) { const a = Math.atan2(s.ly, s.lx) + Math.PI / 2, i = ((Math.round(a / (2 * Math.PI) * n) % n) + n) % n; if (opts[i]) setRing(opts[i]); } }
    const dir = [['up', s.b[BTN.UP] || (sk && s.ly < -PAD.dig)], ['down', s.b[BTN.DOWN] || (sk && s.ly > PAD.dig)], ['left', s.b[BTN.LEFT] || (sk && s.lx < -PAD.dig)], ['right', s.b[BTN.RIGHT] || (sk && s.lx > PAD.dig)]];
    for (const [d, on] of dir) if (rep('nav-' + d, on, now)) {
      if ((ring?.matches('select[data-pad-language]') || root.id==='ship-crew-roster'&&ring?.matches('select')) && (d === 'left' || d === 'right')) {
        const i=clamp(ring.selectedIndex+(d==='left'?-1:1),0,ring.options.length-1);
        if(i!==ring.selectedIndex){ring.selectedIndex=i;ring.dispatchEvent(new Event('change',{bubbles:true}));}
        continue;
      }
      if (ring?.tagName === 'INPUT' && ring.type === 'range' && (d === 'left' || d === 'right')) {
        const fine = root.id === 'pause' && s.b[d === 'left' ? BTN.LEFT : BTN.RIGHT];
        if (!fine) nudgeRange(ring, d === 'left' ? -1 : 1);
        else {
          const previous = ring.value;
          if (d === 'left') ring.stepDown(); else ring.stepUp();
          if (ring.value !== previous) {
            ring.dispatchEvent(new Event('input', { bubbles: true }));
            ring.dispatchEvent(new Event('change', { bubbles: true }));
          }
        }
        continue;
      }
      const cur = ring && L().includes(ring) ? ring : null; if (!cur) { setRing(startFocus(L())); continue; }
      if (cur.matches(GRID)) { // [pad-shore] item grids: move by visual row / column, held direction auto-repeats (rep above), never by DOM order
        const cells = L().filter(e => e.matches(GRID)), at = cells.indexOf(cur), rects = cells.map(e => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; }), n = at >= 0 ? gridNav(rects, at, d) : -1;
        if (n >= 0) { setRing(cells[n]); continue; } }
      const others = L().filter(e => e !== cur), i = spatialPick(cur.getBoundingClientRect(), others.map(e => e.getBoundingClientRect()), d);
      if (i >= 0) setRing(others[i]); else if (d === 'down' || d === 'up') scrollLayer(root, d === 'down' ? 80 : -80);
    }
    const treasureCanvas = root.id === 'tm-map' && ring?.matches('.tm-chart > canvas');
    if(treasureCanvas){
      if(Math.hypot(s.rx,s.ry)>.1)ring.dispatchEvent(new CustomEvent('pfp-chart-pan',{detail:{x:s.rx*400*dt,y:s.ry*400*dt}}));
    }else if (Math.abs(s.ry) > 0.1) scrollLayer(root, s.ry * 22);
    if (root.id === 'casino-ui' && Math.abs(s.rx) > 0.1) { const board = root.querySelector('.cas-board-wrap'); if (board) board.scrollLeft += s.rx * 22; }
    const pr = (b) => s.b[b] && !p.b[b];
    if(wheel&&pr(BTN.Y)&&root.querySelector('[data-crew-tab]')){root.querySelector('[data-crew-tab]').click();setRing(root.querySelector('.ew-opt'));return;}
    if (padKbIsLayer(root)) { // [pad-keyboard] face + shoulder buttons type; A still clicks a key
      if (pr(BTN.B)) { padKbConsume('B'); rumble(0.1, 0, 25); }
      else if (pr(BTN.X)) { padKbConsume('X'); rumble(0.1, 0, 25); }
      else if (pr(BTN.Y) || pr(BTN.START)) { padKbConsume('DONE'); rumble(0.12, 0, 30); }
      else if (pr(BTN.LB)) { padKbConsume('LB'); }
      else if (pr(BTN.RB)) { padKbConsume('RB'); }
      else if (pr(BTN.VIEW)) { padKbConsume('VIEW'); }
      else if (pr(BTN.A)) { activate(ring); rumble(0.12, 0, 30); }
    } else {
    if (pr(BTN.A)) { if (active && isPadKbField(ring)) { openPadKeyboard(ring); rumble(0.12, 0, 30); } else { activate(ring); rumble(0.12, 0, 30); } }
    if (pr(BTN.B) || pr(BTN.START)) {
      if(root.classList.contains('iv-menu')){
        root.dispatchEvent(new Event('pfp-dismiss-item-menu'));
        if(!root.isConnected)setRing(document.activeElement);
      }
      else if(root.matches('#island-shop[data-vendor="pets"]')&&root.querySelector('.av-cta [data-cancel]:not(:disabled)')){
        activate(root.querySelector('.av-cta [data-cancel]'));
        setRing(document.activeElement);
      }
      else if(root.id==='ship-crew-roster'){
        root.querySelector('[data-crew-done]')?.click();
      }
      else if(localizedCampaignOffer(root)&&root.querySelector('[data-journal-control="close"]')){
        root.querySelector('[data-journal-control="close"]').click();
      }
      else if(root.matches('#first-voyage-journal[data-puzzle-pad="1"]')){
        // Short journals can put the close button below the viewport.
        // Back exits only the active controls, without a spatial hit test.
        root.querySelector('[data-journal-focus="puzzle-close"]')?.click();
      }
      // Controls owns Escape: first cancel rebind, then close the overlay.
      else if(root.id==='ctl-ov')tap('Escape');
      else if(root.id==='mm-modal'&&root.querySelector('.rc-shop')){
        // Rum review uses Escape to edit the order, not dismiss the whole shop.
        // Scope Back to the active counter and skip the generic delayed close fallback.
        root.querySelector('.rc-shop').dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',code:'Escape',bubbles:true,cancelable:true}));
      }
      else { if (ring?.tagName === 'INPUT' && document.activeElement === ring && ring.type !== 'range') ring.blur(); tap('Escape'); closeFallback(root); }
    }
    if (root.id === 'casino-ui') { // [pad-parity] casino: X = the table's main button (DEAL / SPIN / ROLL / PULL), LB / RB = bet chip down / up
      if (pr(BTN.X)) { const b = root.querySelector('.cas-btn.primary:not(:disabled):not([hidden])') || root.querySelector('.cas-felt .cas-btn:not(:disabled):not([hidden])'); if (b) { activate(b); rumble(0.12, 0, 30); } }
      const chips = [...root.querySelectorAll('.cas-chip')].filter(shown); if (chips.length && (pr(BTN.LB) || pr(BTN.RB))) { const cur = Math.max(0, chips.findIndex(c => c.classList.contains('on'))), n = chips[clamp(cur + (pr(BTN.RB) ? 1 : -1), 0, chips.length - 1)]; if (n) activate(n); }
    } else {
      if (pr(BTN.Y) && ring?.matches?.('.iv-slot[data-k]')) { const r = ring.getBoundingClientRect(); ring.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 })); if(document.activeElement?.closest('.iv-menu'))setRing(document.activeElement); rumble(0.1, 0, 25); } // [pad-shore] Y = the item's action menu (equip, split, give, drop...)
      if (pr(BTN.Y) && ring?.classList?.contains('hs-slot')) { ring.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true })); rumble(0.12, 0, 30); } // [pad-parity] cottage / ship storage: Y = move the whole stack (double-tap)
      if (pr(BTN.LB)) tabStep(root, -1); if (pr(BTN.RB)) tabStep(root, 1);
    }
    } // [pad-keyboard] end of non-keyboard button handling
  }
  // [pad-parity] one hint bar at the bottom while a pad drives a menu: the buttons that work on THIS screen
  let hintEl = null, hintTxt = '';
  function hintBar(root) {
    if (!hintEl) { hintEl = document.createElement('div'); hintEl.id = 'pad-hint'; document.body.appendChild(hintEl); }
    const g = padGlyph; let t = `${g('A')} SELECT · ${g('B')} BACK`;
    if (ring?.matches('select[data-pad-language]')) t = `← / → ${tr('LANGUAGE')} · ${g('B')} BACK`;
    else if (root?.id === 'ship-crew-roster' && ring?.matches('select')) t = `← / → CHANGE CHOICE · ${g('B')} BACK`;
    else if(campaignScroll(root)){
      t = `${g('A')} ${campaignTr('SELECT')} · ${g('B')} ${campaignTr('BACK')}`;
      if(root.scrollHeight>root.clientHeight+2)t+=' · '+campaignTr('R STICK')+' ↕';
    }
    else if (root?.id === 'tm-map' && ring?.matches('.tm-chart > canvas')) t += ` · ${tr('right stick pan')}`;
    else if (root?.id === 'pad-kb') t = padKbHint(g);
    else if (root?.id === 'casino-ui') t += ` · ${g('X')} DEAL / SPIN · ${g('LB')} ${g('RB')} BET`;
    else if (root?.id === 'emote-wheel') t = `STICK PICK · ${g('A')} SELECT · ${g('B')} CLOSE`+(root.querySelector('[data-crew-tab]')?` · ${g('Y')} CREW/CHAT`:'');
    else { if (root?.id === 'inv-panel') t += ` · ${g('Y')} ACTIONS`; if (root?.querySelectorAll?.('[role=tab]').length > 1) t += ` · ${g('LB')} ${g('RB')} TABS`; if (root?.id === 'hs-panel') t += ` · ${g('Y')} MOVE ALL`; }
    if (t !== hintTxt) { hintTxt = t; hintEl.textContent = t; } hintEl.classList.add('on');
  }
  const hintOff = () => { hintEl?.classList.remove('on'); }
  // B on a menu that ignores Esc: its own ✕ / CLOSE / BACK button
  function closeFallback(root) {
    setTimeout(() => { if (topLayer() !== root || !shown(root)) return; // [v350 t1840u] cancel move / confirm BACK / give-picker ✕ before closing the layer under it
    const x = root.querySelector('[data-a="cancelmove"], [data-ok="no"], [data-b="back"], .gp-x, [data-x], .faq-x, .iv-x, [aria-label^="Close"], .ew-back, button.ok, [role=button].ok, #pvp-menu-close, #btn-resume, .close, [data-c="no"], [data-a="x"], [data-a="close"], [data-sp-cancel], .hs-x, .ds-close, .po-no'); if (x && shown(x)) { activate(x); return; }
    // [pad-parity] last resort: any visible button that reads like CLOSE / BACK / CANCEL / DONE / ✕ (not on screens that can't be dismissed)
    if (/^(title|pvp-entry|gameover|pvp-dead|pause)$/.test(root.id)) return;
    const re = /^\s*(✕|✖|×|x|close|back|cancel|done|exit|no|ok|got it|leave|never ?mind|dismiss)\b/i;
    const y = [...root.querySelectorAll('button, [role=button], .ghost, a')].reverse().find(b => shown(b) && !b.disabled && (re.test(b.textContent || '') || re.test(b.getAttribute('aria-label') || '') || re.test(b.title || '')));
    if (y) activate(y); }, 60); }

  let scopeNeedsNeutral=false, noclipMoveNeedsNeutral=false,campaignPadNeedsNeutral=false,campaignPadEntering=false,campaignPadWasOpen=false;
  function gameFrame(m, s, p, dt, now) {
    const scope=padHooks.dock;
    const landScoped=m==='foot'&&scope?.landScope?.();
    const deckScoped=m==='foot'&&!landScoped&&scope?.deckScope?.();
    if(landScoped||deckScoped){
      if((deckScoped&&!scopeNeedsNeutral)||btnHeld.size||held.size||sprint)leaveGame();
      scopeNeedsNeutral=true;
      const pr=i=>s.b[i]&&!p.b[i];
      const leave=pr(BTN.A)||pr(BTN.B)||pr(BTN.START),zoom=Number(pr(BTN.Y))-Number(pr(BTN.X));
      const x=curve(s.rx)*PAD.look[0]*dt,y=curve(s.ry)*PAD.look[1]*dt;
      if(landScoped)scope.landScopeInput?.({leave,zoom,x,y});
      else scope.deckScopeInput?.({leave,zoom,x,y});
      if(leave||zoom||x||y)opts.onActivity?.();
      return;
    }
    if(scopeNeedsNeutral){
      if(m==='foot'&&(Math.hypot(s.lx,s.ly,s.rx,s.ry)>.16||s.b.some(Boolean)))return;
      scopeNeedsNeutral=false;
    }
    // A moored wheel owns Triangle/Y in either perspective. Keep the
    // existing first-person wheel release and shore/canoe fallback at sea.
    if(m==='sea'&&s.b[BTN.Y]&&!p.b[BTN.Y]&&(scope?.exitMooredHelm?.()||scope?.exitSeaHelm?.()||opts.leaveHelm?.())){
      leaveGame();opts.onActivity?.();return;
    }
    if(m==='sea'&&scope?.mooredHelm?.()&&s.b[BTN.A]&&!p.b[BTN.A]){
      scope.setSailMoored?.();leaveGame();opts.onActivity?.();return;
    }
    const ctx = context(), gameplay = m === 'foot' || m === 'sea';
    // Give the deliberate standalone journal entry priority over same-frame
    // jump/attack/movement; existing NPC and side-quest LB paths stay in place.
    let campaignLB=false;
    if(m==='foot'&&s.b[BTN.LB]&&!p.b[BTN.LB]&&resolve(padAction(m,BTN.LB,s,ctx),ctx)==='questLog'&&scope?.campaignPadReady?.()){
      campaignLB=true;doAction('questLog',true,m,true);
      if(document.getElementById('first-voyage-journal')?.dataset?.campaignPad==='1'){
        leaveGame();campaignPadNeedsNeutral=campaignPadEntering=true;lastMode='ui';modeT=now;opts.onActivity?.();return;
      }
    }
    if (gameplay && opts.onActivity) stickActivity(s, now);
    // A held flight direction must not move the pirate as solid footing returns.
    // Keep the right stick live and let the next deliberate ground input through.
    const waitForWalkNeutral=m==='foot'&&noclipMoveNeedsNeutral;
    if(waitForWalkNeutral&&Math.hypot(s.lx,s.ly)<=.12&&!s.b[BTN.UP]&&!s.b[BTN.DOWN])noclipMoveNeedsNeutral=false;
    const verticalDpad=waitForWalkNeutral?null:manualLadderDpad(m,s.b,padHooks.dock?.manualLadderPad),onLadderPad=verticalDpad!==null;
    for (let i = 0; i < Math.max(18, s.b.length); i++) {
      if(campaignLB&&i===BTN.LB)continue;
      if (onLadderPad&&(i===BTN.UP||i===BTN.DOWN))continue;
      const a = padAction(m, +i, s, ctx); if (!a) continue;
      if (s.b[i] && !p.b[i]) { const r = resolve(a, ctx); if (r) {
        if (gameplay) opts.onActivity?.();
        doAction(r, true, m); if (r.startsWith('+')) btnHeld.set(i, r);
      } }
      else if (!s.b[i] && p.b[i]) { const r = btnHeld.get(i); if (r) { btnHeld.delete(i); doAction(r, false, m); } }
    }
    const D = padHooks.dock;
    if (m === 'sea') {
      // steering: the stick = the steer keys (digital helm, same turn rate as A / D); the D-pad is a held key above
      const hy = steer ? 0.22 : 0.35, want = s.lx < -hy ? -1 : s.lx > hy ? 1 : 0; // [pad-parity] hysteresis: a stick resting near the threshold no longer flutters the helm
      if (want !== steer) { if (steer) key(keyFor(steer < 0 ? 'left' : 'right', opts.binds), false); if (want) key(keyFor(want < 0 ? 'left' : 'right', opts.binds), true); steer = want; }
      if (rep('sail-up', s.ly < -0.7, now)) tap(keyFor('sailUp', opts.binds), true);
      if (rep('sail-dn', s.ly > 0.7, now)) tap(keyFor('sailDown', opts.binds), true);
      if ((s.rx || s.ry) && !opts.viewLook?.(curve(s.rx)*PAD.orbit[0]*dt, curve(s.ry)*PAD.orbit[1]*dt)) orbit(curve(s.rx) * PAD.orbit[0] * dt, curve(s.ry) * PAD.orbit[1] * dt);
    } else if (m === 'foot') {
      let mx=waitForWalkNeutral||onLadderPad?0:s.lx,my=waitForWalkNeutral?0:onLadderPad?-verticalDpad:s.ly;const mg=Math.hypot(mx,my); if (sprint && mg > 0.2) { mx /= mg; my /= mg; }
      D?.move?.(mx, my, mg > 0);
      if ((s.rx || s.ry) && !opts.viewLook?.(curve(s.rx)*PAD.look[0]*dt, curve(s.ry)*PAD.look[1]*dt)) D?.look?.(curve(s.rx), curve(s.ry), dt);
    } else if (m === 'spec') {
      for (const [k, on] of [['KeyW', s.ly < -0.4], ['KeyS', s.ly > 0.4], ['KeyA', s.lx < -0.4], ['KeyD', s.lx > 0.4]]) { const was = held.get('pan' + k); if (on && !was) { held.set('pan' + k, k); key(k, true); } else if (!on && was) { held.delete('pan' + k); key(k, false); } }
      if (s.rx || s.ry) orbit(s.rx * PAD.orbit[0] * dt, s.ry * PAD.orbit[1] * dt);
    } else if (m === 'map') { // [map-zoom] continuous stick pan + trigger/right-stick zoom; edge buttons handled above via MAP.map
      const pr = (b) => s.b[b] && !p.b[b];
      if(pr(BTN.Y)&&document.getElementById('soc-panel')?._openPadRoster?.())return;
      D?.islandMap?.padTick?.({
        lx: s.lx, ly: s.ly, rx: s.rx, ry: s.ry, lt: s.lt, rt: s.rt,
        recenter: pr(BTN.A), close: pr(BTN.B) || pr(BTN.START),
      });
    }
  }
  function leaveGame() { if (steer) { key(keyFor(steer < 0 ? 'left' : 'right', opts.binds), false); steer = 0; } releaseAll(); sprint = false; }
  const _o = { x: 0, y: 0, z: 0 };
  function orbit(da, dp) { const c = opts.controls, cam = opts.camera; if (!c || !cam || c.enabled === false) return; const t = c.target;
    _o.x = cam.position.x - t.x; _o.y = cam.position.y - t.y; _o.z = cam.position.z - t.z; const r = Math.hypot(_o.x, _o.y, _o.z) || 1;
    let th = Math.atan2(_o.x, _o.z), ph = Math.acos(clamp(_o.y / r, -1, 1)); th -= da; ph = clamp(ph - dp, Math.max(0.05, c.minPolarAngle ?? 0), Math.min(Math.PI - 0.05, c.maxPolarAngle ?? Math.PI));
    cam.position.set(t.x + r * Math.sin(ph) * Math.sin(th), t.y + r * Math.cos(ph), t.z + r * Math.sin(ph) * Math.cos(th)); }

  function tick(dt = 1 / 60) {
    if (opts.suspended?.()) { if(lastMode==='noclip'){leaveGame();lastMode='';}return; }
    if (!hasApi || (!connected && !prev)) { if (!connected && hasApi && ++tick.n % 60 === 0) recount(); return; } // some browsers only list a pad after its first press: re-check now and then
    const gp = pickPad(pads(), lastIdx); if (!gp) { if (prev) { leaveGame(); prev = null; } return; }
    const s = readPad(gp), now = performance.now(), p = prev && prev.index === s.index ? prev : { b: [], lx: 0, ly: 0, rx: 0, ry: 0 };
    // Pairing/reconnecting with an already-held or drifting stick is not input.
    if (!prev || prev.index !== s.index || prev.id !== s.id) { lx = s.lx; ly = s.ly; rx = s.rx; ry = s.ry; }
    if (s.b.some((v, i) => v !== !!p.b[i])) lastPadT = now;
    let woke = false; if (anyInput(s)) { if (!active || brand !== s.brand) { woke = !active; setActive(true, s.brand); } lastIdx = s.index; }
    if (woke && (s.b[BTN.A] || s.b[BTN.B] || s.b[BTN.X] || s.b[BTN.Y])) { prev = s; return; } // [pad-shore] the press that wakes the pad is only a wake-up: it used to click the focused ✕ of an open menu, and at sea it would have anchored + entered the hull
    if (!active) { if (lastMode) { leaveGame(); clearFocusRing(); lastMode = ''; } prev = s; return; } // a key / click / touch took over: let go of everything
    // Story minigames poll these buttons directly. Do not click their DOM
    // controls a second time or let a held exit/submit move the pirate.
    const mini = (doc.classList.contains('mg-on') && document.getElementById('pfp-mini')) || doc.dataset?.krakenSports === '1';
    if (mini || (lastMode === 'mini' && anyInput(s))) {
      if (lastMode !== 'mini') { leaveGame(); clearFocusRing(); hintOff(); lastMode = 'mini'; }
      prev = s;
      return;
    }
    // which mode: re-read the page every 120 ms (getComputedStyle / rects), at once on any button change
    const campaignOpen=document.getElementById('first-voyage-journal')?.dataset?.campaignPad==='1';
    // Re-read the layer immediately when the journal opens/closes, even on
    // a frame with no new button edge. Releasing all pad input is required
    // before controls resume after the standalone journal.
    const campaignChanged=campaignOpen!==campaignPadWasOpen;campaignPadWasOpen=campaignOpen;
    let m = lastMode; if (campaignChanged||!m || m==='noclip' || padHooks.dock?.noclipActive?.() || lastPadT === now || now - modeT > 120) { m = mode(); modeT = now; }
    if (m !== lastMode) { if (lastMode && lastMode !== 'ui' && lastMode !== 'mini') leaveGame(); if (m !== 'ui') { clearFocusRing(); if (document.activeElement?.tagName === 'BUTTON') document.activeElement.blur(); } lastMode = m; }
    if(campaignOpen){
      campaignPadNeedsNeutral=true;
      if(campaignPadEntering){if(anyInput(s)){prev=s;return;}campaignPadEntering=false;}
    }else if(campaignPadNeedsNeutral){
      hintOff();
      if(anyInput(s)){prev=s;return;}
      campaignPadNeedsNeutral=campaignPadEntering=false;
    }
    if (m === 'ui') uiFrame(s, p, now, dt);
    else if(m==='noclip'){
      noclipMoveNeedsNeutral=true;
      hintOff();stickActivity(s,now);
      if(s.b[BTN.START]&&!p.b[BTN.START]){doAction('pause',true,m);padHooks.dock?.noclipPad?.();}
      else padHooks.dock?.noclipPad?.(s.lx,s.ly,curve(s.rx),curve(s.ry),deadTrigger(s.rt)-deadTrigger(s.lt),s.b[BTN.RB],dt);
    }else { hintOff(); gameFrame(m, s, p, dt, now); }
    prev = s;
  }
  tick.n = 0; recount();
  // ⚙ SETTINGS: RUMBLE on / off (shown while a pad is plugged in; localStorage pfp_pad_rumble)
  { const box = document.querySelector('#pause .vol-box'); if (box) { const lab = document.createElement('label'); lab.id = 'pad-rumble'; lab.innerHTML = '<span class="label">RUMBLE</span><input type="checkbox" aria-label="Controller rumble">';
    box.appendChild(lab); const inp = lab.querySelector('input'); inp.checked = prefRumble(); inp.addEventListener('change', () => { try { localStorage.setItem('pfp_pad_rumble', inp.checked ? '1' : '0'); } catch {} if (inp.checked) rumble(0.4, 0.2, 120); }); } }
  addEventListener('blur', () => { leaveGame(); });
  return { tick, release:leaveGame, on: true, get mode() { return lastMode; }, rumble };
}

const CSS = `
html.pfp-pad .pad-focus{outline:3px solid #ffcd77 !important;outline-offset:3px !important;box-shadow:0 0 0 6px rgba(22,22,22,.8),0 0 18px 4px rgba(255,205,119,.75) !important}html.pfp-pad .pad-focus:not([data-padpos]){position:relative;z-index:1}
#pad-hint{position:fixed;left:50%;bottom:calc(10px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:100003;display:none;pointer-events:none;padding:6px 14px;border-radius:999px;background:rgba(14,10,6,.92);border:2px solid #ffcd77;color:#ffe9b8;font:700 15px system-ui,sans-serif;letter-spacing:.03em;white-space:nowrap;max-width:96vw;overflow:hidden;text-overflow:ellipsis}html.pfp-pad #pad-hint.on{display:block}html.pfp-console #pad-hint{font-size:20px}
html.pfp-pad #inv-panel .iv-slot.pad-focus,html.pfp-pad #inv-panel .iv-act button.pad-focus,html.pfp-pad #iv-pick .gp-row.pad-focus,html.pfp-pad #iv-pick-ok .gp-btns button.pad-focus{outline-offset:2px !important}
html.pfp-pad canvas,html.pfp-pad.tps-on.tps-pc canvas{cursor:none}
html.pfp-pad #dk-acts kbd{display:inline-block !important;min-width:1.1em;text-align:center;border-radius:50%}
html.pfp-pad.pfp-pad-ps #dk-acts kbd{font-family:system-ui,sans-serif}
html.pfp-pad.dk-touch #dk-joy,html.pfp-pad.dk-touch #dk-jump,html.pfp-pad.dk-touch.tps-on #tps-ads,html.pfp-pad.dk-touch.tps-on #tps-sw,html.pfp-pad #bt-atk{display:none !important}
html.pfp-pad.dk-touch.pfp-onfoot #dk-acts{left:50%;right:auto;transform:translateX(-50%) !important;flex-direction:row;align-items:center}
html.pfp-console{font-size:112%}
html.pfp-console button,html.pfp-console .ghost{min-height:44px}
html.pfp-console #hud{zoom:1.15}
html.pfp-console #dk-acts button{font-size:22px;padding:5px 13px 4px}html.pfp-console #dk-acts kbd{font-size:14px}html.pfp-console #dk-toast{font-size:130%}html.pfp-console .pad-focus{outline-width:4px !important}
@media (min-width:1800px){html.pfp-console #hud{zoom:1.35}}
html.pfp-console #dk-joy,html.pfp-console #dk-jump,html.pfp-console #tps-ads,html.pfp-console #tps-sw,html.pfp-console #rotate{display:none !important}
#pad-rumble{display:none}html.pfp-padc #pad-rumble{display:flex;align-items:center;gap:10px}#pad-rumble input{width:24px;height:24px}
#pad-help{margin-top:12px}#pad-help table{width:100%;border-collapse:collapse;font-size:19px}#pad-help td{padding:2px 6px;border-bottom:1px solid rgba(255,205,119,.18)}#pad-help td:first-child{color:#ffcd77;white-space:nowrap}#pad-help h4{margin:10px 0 2px;color:#ffcd77}
`;
