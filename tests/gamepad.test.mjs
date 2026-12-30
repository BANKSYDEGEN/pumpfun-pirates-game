// [Emerly gamepad] js/gamepad.js: dead zones, console + pad detection, the button map, key choice, focus moves, and the driver
// against a mocked navigator.getGamepads (sea: steer / fire / sails, on foot: walk / look / prompt, hot-plug, back to keyboard)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { PAD, BTN, MAP, padAction, padOn, consoleKind, deadzone, padBrand, glyphFor, readPad, pickPad, anyInput, resolve, keyFor, spatialPick, repeater, padHelpHtml, padLine } from '../js/gamepad.js';
import { binds } from '../js/keybinds.js';

const src = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) < e, `${a} != ${b}`);
const UA = {
  xboxS: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; Xbox; Xbox Series X) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0',
  xboxOne: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; Xbox; Xbox One) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 Edg/120.0.0.0',
  ps5: 'Mozilla/5.0 (PlayStation; PlayStation 5/10.20) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15',
  ps4: 'Mozilla/5.0 (PlayStation 4 11.00) AppleWebKit/605.1.15 (KHTML, like Gecko)',
  chrome: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  iphone: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
};
// a Gamepad-shaped object: buttons as { pressed, value }, axes [lx, ly, rx, ry]
const mkPad = ({ index = 0, id = 'Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)', press = [], axes = [0, 0, 0, 0], lt = 0, rt = 0 } = {}) => ({
  index, id, connected: true, mapping: 'standard', axes,
  buttons: Array.from({ length: 17 }, (_, i) => i === 6 ? { pressed: lt > 0.1, value: lt } : i === 7 ? { pressed: rt > 0.1, value: rt } : { pressed: press.includes(i), value: press.includes(i) ? 1 : 0 }) });

test('kill switch: &pad=0 / ?pad=0 only', () => {
  assert.equal(padOn(''), true); assert.equal(padOn('?x=1'), true); assert.equal(padOn('?pad=0'), false); assert.equal(padOn('?a=1&pad=0'), false); assert.equal(padOn('?pad=0&b=2'), false);
  assert.equal(padOn('?pad=01'), true); assert.equal(padOn('?ipad=0'), true);
});
test('console user agents: Xbox Edge, PlayStation; desktop + phones are not consoles', () => {
  assert.equal(consoleKind(UA.xboxS), 'xbox'); assert.equal(consoleKind(UA.xboxOne), 'xbox'); assert.equal(consoleKind(UA.ps5), 'ps'); assert.equal(consoleKind(UA.ps4), 'ps');
  assert.equal(consoleKind(UA.chrome), ''); assert.equal(consoleKind(UA.iphone), ''); assert.equal(consoleKind(''), '');
});
test('dead zone: radial, rescaled from 0 at the edge to 1 at full tilt', () => {
  assert.deepEqual(deadzone(0.1, 0.1), [0, 0]); assert.deepEqual(deadzone(PAD.dead, 0), [0, 0]);
  const [x] = deadzone(1, 0); near(x, 1); const [h] = deadzone((1 + PAD.dead) / 2, 0); near(h, 0.5);
  const [dx, dy] = deadzone(0.6, 0.6); near(dx, dy); assert.ok(Math.hypot(dx, dy) <= 1 + 1e-9, 'diagonals never exceed 1');
  assert.deepEqual(deadzone(NaN, 0), [0, 0]);
});
test('pad brand + glyphs: Xbox letters, PlayStation shapes, Nintendo positional', () => {
  assert.equal(padBrand('Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)'), 'xbox');
  assert.equal(padBrand('DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)'), 'ps');
  assert.equal(padBrand('054c-05c4-Wireless Controller'), 'ps');
  assert.equal(padBrand('Pro Controller (STANDARD GAMEPAD Vendor: 057e Product: 2009)'), 'nintendo');
  assert.equal(padBrand('Generic USB Joystick'), 'xbox');
  assert.equal(glyphFor('xbox', 'A'), 'A'); assert.equal(glyphFor('ps', 'A'), '✕'); assert.equal(glyphFor('ps', 'B'), '○'); assert.equal(glyphFor('ps', 'RT'), 'R2'); assert.equal(glyphFor('nintendo', 'A'), 'B');
  assert.ok(padHelpHtml('ps').includes('R2') && !padHelpHtml('ps').includes('>RT'), 'the help table follows the brand');
});
test('readPad: buttons, analog triggers past the threshold, sticks through the dead zone', () => {
  const s = readPad(mkPad({ press: [BTN.A, BTN.UP], axes: [0.1, -0.05, 0.9, 0], lt: 0.2, rt: 0.8 }));
  assert.equal(s.b[BTN.A], true); assert.equal(s.b[BTN.UP], true); assert.equal(s.b[BTN.B], false);
  assert.equal(s.b[BTN.LT], false, 'a light trigger touch is not a press'); assert.equal(s.b[BTN.RT], true); near(s.rt, 0.8);
  assert.equal(s.lx, 0); assert.equal(s.ly, 0); assert.ok(s.rx > 0.8);
  assert.equal(anyInput(s), true); assert.equal(anyInput(readPad(mkPad())), false);
  const raw = readPad({ index: 1, buttons: [1, 0], axes: [] }); assert.equal(raw.b[0], true, 'old numeric buttons work too'); assert.equal(raw.lx, 0);
});
test('pickPad: the pad last used, else the first connected one; null slots skipped', () => {
  const a = mkPad({ index: 0 }), b = mkPad({ index: 2 }); assert.equal(pickPad([null, a, null, b], 2), b); assert.equal(pickPad([null, a], 5), a); assert.equal(pickPad([null, null]), null);
  assert.equal(pickPad([{ ...a, connected: false }]), null);
});
test('the map: every mode has the standard layout BANKSY asked for', () => {
  assert.equal(MAP.sea[BTN.RT], 'fireStar'); assert.equal(MAP.sea[BTN.LT], 'firePort'); assert.equal(MAP.sea[BTN.A], 'enterHull|promptA'); assert.equal(MAP.sea[BTN.START], 'pause');
  assert.equal(MAP.foot[BTN.RT], 'attack'); assert.equal(MAP.foot[BTN.LT], '+ads'); assert.equal(MAP.foot[BTN.A], 'jump');
  assert.equal(MAP.foot[BTN.X], 'weapon', 'Square / X selects weapon');
  assert.equal(MAP.ui[BTN.A], 'click'); assert.equal(MAP.ui[BTN.B], 'back'); assert.equal(MAP.ui[BTN.LB], 'tabPrev'); assert.equal(MAP.ui[BTN.RB], 'tabNext');
  assert.equal(MAP.spec[BTN.LB], 'specPrev'); assert.equal(MAP.spec[BTN.RB], 'specNext');
  const special = new Set(['menu', 'questLog', 'promptA', 'promptB', 'ads', 'swap', 'camBehind', 'inventory', 'sprint', 'jump', 'invite', 'hideHud', 'weapon', 'enterHull', 'goAshore', 'leaveHullDoor', 'promptC', 'zipTurn', 'viewPreset', 'setSailMoored', 'crouch', 'cover']); // [t1734u] weapon → dock.cycleWeapon // [gold-hud] HOME → toggleHudHidden // [invite-discreet] VIEW → openInvites // [v349] Y → enterHull when moored/anchored // [v350 t1838u] Y → leaveHullDoor at cabin door
  for (const m of ['sea', 'foot', 'spec']) for (const a of Object.values(MAP[m])) for (const n of a.split('|').map(x => x.replace(/^\+/, '')))
    assert.ok(special.has(n) || keyFor(n, binds), `${m}: ${n} sends nothing`);
});
test('resolve: the prompt wins only when one is up; area / musket / harbor actions only where they apply', () => {
  assert.equal(resolve('promptA|jump', { prompt: [true, false] }), 'promptA'); assert.equal(resolve('promptA|jump', { prompt: [false, false] }), 'jump');
  assert.equal(resolve('promptB|anchor', { prompt: [true, true] }), 'promptB'); assert.equal(resolve('promptB|anchor', {}), 'anchor');
  assert.equal(resolve('attack', { area: false }), null); assert.equal(resolve('attack', { area: true }), 'attack');
  assert.equal(resolve('attack', { area: false, armed: true }), 'attack', 't1734u: RT fires with a drawn weapon outside pit/range');
  assert.equal(resolve('promptB|weapon', { prompt: [false, false] }), 'weapon');
  assert.equal(resolve('promptB|weapon', { prompt: [true, true] }), 'promptB');
  assert.equal(resolve('+ads', { tps: true }), '+ads'); assert.equal(resolve('+ads', {}), null);
  assert.equal(resolve('swap|camBehind', { tps: false }), 'camBehind'); assert.equal(resolve('map', { harbor: false }), null); assert.equal(resolve('inventory', { harbor: true }), 'inventory');
  // [invite-discreet] VIEW = invite when a pill is pending, else the BR menu — never while a shop/menu has focus (ui mode skips the map)
  assert.equal(MAP.sea[BTN.VIEW], 'invite|menu'); assert.equal(MAP.foot[BTN.VIEW], 'invite|menu');
  assert.equal(resolve('invite|menu', { invites: true }), 'invite'); assert.equal(resolve('invite|menu', { invites: false }), 'menu'); assert.equal(resolve('invite|menu', {}), 'menu');
});

test('invite-discreet: VIEW binding, layers, dock hooks, no clash with A/B/Start', () => {
  const g = src('js/gamepad.js'), d = src('js/dock/index.js'), h = src('js/dock/squadHall.js');
  assert.match(g, /\[BTN\.VIEW\]: 'invite\|menu'/);
  assert.match(g, /n === 'invite' && !ctx\.invites/);
  assert.match(g, /n === 'invite'.*openInvites/);
  assert.match(g, /#sq-note\.open/);
  assert.match(g, /#sq-hall/);
  assert.match(d, /hasInvites:.*squadHall/);
  assert.match(d, /openInvites:.*squadHall/);
  assert.match(h, /id = 'sq-note'|#sq-note\b/);
  assert.match(h, /openInvites/);
  assert.match(h, /hasInvites/);
  assert.match(h, /data-gly/);
  assert.match(h, /pfp-padc/);
  // A / B stay click / back in ui (accept / decline via focus); VIEW unused in ui so shops block the shortcut
  assert.equal(MAP.ui[BTN.A], 'click'); assert.equal(MAP.ui[BTN.B], 'back'); assert.equal(MAP.ui[BTN.VIEW], undefined);
});

test('keyFor: the live binds; broadsides never use E (the dock prompt key), sails never a mouse button', () => {
  assert.equal(keyFor('fireStar', binds), 'MouseR', 'default E / MOUSE R -> MOUSE R'); assert.equal(keyFor('firePort', binds), 'KeyQ');
  assert.equal(keyFor('left', binds), 'KeyA'); assert.equal(keyFor('sailUp', binds), 'KeyW'); assert.equal(keyFor('anchor', binds), 'Space'); assert.equal(keyFor('pause', binds), 'Escape');
  assert.equal(keyFor('fireStar', () => ['KeyE', '']), 'KeyE', 'only E bound: E'); assert.equal(keyFor('sailUp', () => ['MouseR', 'KeyI']), 'KeyI');
  assert.equal(keyFor('attack'), 'KeyR'); assert.equal(keyFor('team'), 'KeyG'); assert.equal(keyFor('emote'), 'KeyT'); assert.equal(keyFor('weapon'), 'KeyQ'); // [v339] assert.equal(keyFor('nope'), '');
});
test('spatialPick: a 3x2 grid (inventory / shop cards)', () => {
  const R = (x, y) => ({ left: x * 100, top: y * 100, right: x * 100 + 80, bottom: y * 100 + 80, width: 80, height: 80 });
  const grid = [R(0, 0), R(1, 0), R(2, 0), R(0, 1), R(1, 1), R(2, 1)], from = grid[1], rest = grid.filter(r => r !== from);
  assert.equal(rest[spatialPick(from, rest, 'right')], grid[2]); assert.equal(rest[spatialPick(from, rest, 'left')], grid[0]);
  assert.equal(rest[spatialPick(from, rest, 'down')], grid[4], 'straight down, not the diagonal'); assert.equal(spatialPick(from, rest, 'up'), -1);
  const off = [R(0, 0), { left: 400, top: 140, right: 480, bottom: 220, width: 80, height: 80 }, R(3, 0)];
  assert.equal(off[spatialPick(R(2, 0), off, 'right')], off[2], 'in-line beats closer-but-diagonal');
});
test('repeater: press, then the first delay, then the fast repeat; release resets', () => {
  const r = repeater(); assert.equal(r('d', true, 0), true); assert.equal(r('d', true, 100), false); assert.equal(r('d', true, PAD.repeat[0] + 1), true);
  assert.equal(r('d', true, PAD.repeat[0] + 2), false); assert.equal(r('d', true, PAD.repeat[0] + PAD.repeat[1] + 2), true); assert.equal(r('d', false, 9999), false); assert.equal(r('d', true, 10000), true);
});

// ---------- the driver, against a mocked navigator.getGamepads + a tiny DOM ----------
function fakeDom() {
  const win = new EventTarget(), body = new EventTarget(), cls = new Set(), sent = [];
  const el = () => ({ classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, style: {}, appendChild() {}, querySelector: () => null, querySelectorAll: () => [], set textContent(v) {}, set innerHTML(v) {}, set id(v) {} });
  body.tagName = 'BODY'; body.querySelectorAll = () => []; body.appendChild = () => {}; body.closest = () => null; body.matches = () => false;
  const document = { documentElement: { classList: { add: (...c) => c.forEach(x => cls.add(x)), remove: (...c) => c.forEach(x => cls.delete(x)), toggle: (c, v) => { v = v === undefined ? !cls.has(c) : v; v ? cls.add(c) : cls.delete(c); return v; }, contains: (c) => cls.has(c) } },
    head: el(), body, createElement: el, querySelector: () => null, querySelectorAll: () => [], getElementById: () => null, get activeElement() { return body; } };
  class KE extends Event { constructor(t, o = {}) { super(t, o); this.code = o.code; this.key = o.key; } }
  body.addEventListener('keydown', (e) => sent.push('+' + e.code)); body.addEventListener('keyup', (e) => sent.push('-' + e.code));
  return { win, body, cls, sent, document, KE };
}
async function withDriver(fn, opts = {}) {
  const D = fakeDom(), pads = [null, null, null, null], keep = {};
  const set = (k, v) => { keep[k] = Object.getOwnPropertyDescriptor(globalThis, k); Object.defineProperty(globalThis, k, { value: v, configurable: true, writable: true }); };
  set('window', D.win); set('document', D.document); set('navigator', { userAgent: UA.chrome, getGamepads: () => pads }); set('location', { search: '' });
  set('addEventListener', D.win.addEventListener.bind(D.win)); set('KeyboardEvent', D.KE); set('getComputedStyle', () => ({})); set('innerWidth', 1280); set('innerHeight', 720);
  try {
    const G = await import('../js/gamepad.js?driver=' + Math.random());
    const calls = []; const game = { state: 'playing', mode: 'pvp' };
    const drv = G.initGamepad({ game: () => game, binds, controls: null, camera: null, spectating: () => false, ...opts });
    await fn({ G, D, pads, drv, game, calls, mk: mkPad, plug: (p) => { const fresh = !pads[p.index]; pads[p.index] = p; if (fresh) D.win.dispatchEvent(Object.assign(new Event('gamepadconnected'), { gamepad: p })); }, unplug: (i) => { pads[i] = null; D.win.dispatchEvent(new Event('gamepaddisconnected')); } });
  } finally { for (const k in keep) { if (keep[k]) Object.defineProperty(globalThis, k, keep[k]); else delete globalThis[k]; } }
}
test('driver at sea: hot-plug, RT fires starboard (MOUSE R), stick steers (A key held, released), stick up raises sail, unplug lets go', async () => {
  await withDriver(async ({ G, D, drv, plug, unplug, mk }) => {
    drv.tick(0.016); assert.equal(D.sent.length, 0, 'no pad: nothing');
    plug(mk()); drv.tick(0.016); assert.equal(G.padActive(), false, 'plugged in but untouched: keyboard prompts stay');
    plug(mk({ rt: 1 })); drv.tick(0.016); assert.equal(G.padActive(), true); assert.ok(D.cls.has('pfp-pad'));
    assert.deepEqual(D.sent.splice(0), ['+MouseR', '-MouseR']); drv.tick(0.016); assert.deepEqual(D.sent.splice(0), [], 'held trigger = one shot');
    plug(mk({ axes: [-0.9, 0, 0, 0] })); drv.tick(0.016); assert.deepEqual(D.sent.splice(0), ['+KeyA']);
    plug(mk({ axes: [0, -0.95, 0, 0] })); drv.tick(0.016); assert.deepEqual(D.sent.splice(0), ['-KeyA', '+KeyW', '-KeyW']);
    plug(mk({ press: [BTN.LEFT] })); drv.tick(0.016); assert.deepEqual(D.sent.splice(0), ['+KeyA'], 'D-pad left = held steer key');
    unplug(0); drv.tick(0.016); assert.ok(D.sent.includes('-KeyA'), 'unplugging releases held keys'); assert.equal(G.padActive(), false);
  });
});
test('driver at sea: disconnect releases each held analog steering direction immediately, including rebound keys', async () => {
  for(const [axis,code] of [[-1,'KeyY'],[1,'KeyO']]){
    const liveBinds=id=>id==='left'?['KeyY']:id==='right'?['KeyO']:binds(id);
    await withDriver(async ({G,D,drv,plug,unplug,mk})=>{
      plug(mk({axes:[axis,0,0,0]}));drv.tick(.016);
      assert.deepEqual(D.sent.splice(0),['+'+code]);
      unplug(0);assert.deepEqual(D.sent.splice(0),['-'+code],'disconnect must release before the next poll');
      for(let i=0;i<90;i++)drv.tick(.016);
      assert.deepEqual(D.sent.splice(0),[]);assert.equal(G.padActive(),false);
      plug(mk());drv.tick(.016);
      plug(mk({axes:[axis,0,0,0]}));drv.tick(.016);
      plug(mk());drv.tick(.016);
      assert.deepEqual(D.sent.splice(0),['+'+code,'-'+code],'reconnect preserves intentional steering');
    },{binds:liveBinds});
  }
});
test('driver at sea: unplugging selected analog controller with another pad connected releases old input', async ()=>{
  await withDriver(async ({D,drv,plug,unplug,mk})=>{
    plug(mk({index:1}));drv.tick(.016);
    plug(mk({index:0,axes:[-1,0,0,0]}));drv.tick(.016);
    assert.deepEqual(D.sent.splice(0),['+KeyA']);
    unplug(0);assert.deepEqual(D.sent.splice(0),['-KeyA']);
    drv.tick(.016);assert.deepEqual(D.sent.splice(0),[]);
    plug(mk({index:1,axes:[1,0,0,0]}));drv.tick(.016);
    plug(mk({index:1}));drv.tick(.016);
    assert.deepEqual(D.sent.splice(0),['+KeyD','-KeyD']);
  });
});
test('driver at sea: polling-only loss still releases analog steering', async ()=>{
  await withDriver(async ({D,drv,plug,pads,mk})=>{
    plug(mk({axes:[1,0,0,0]}));drv.tick(.016);
    assert.deepEqual(D.sent.splice(0),['+KeyD']);
    pads[0]=null;drv.tick(.016);
    assert.deepEqual(D.sent.splice(0),['-KeyD']);
    for(let i=0;i<90;i++)drv.tick(.016);
    assert.deepEqual(D.sent.splice(0),[]);
  });
});
test('driver on foot: stick walk/look, Cross jumps, Triangle interacts, Square cycles weapon, RT attacks when armed or in area', async () => {
  await withDriver(async ({ G, D, drv, plug, mk }) => {
    const log = []; let prompt = [false, false], area = false, armed = false;
    G.registerPadDock({ on: () => true, onFoot: () => true, prompts: () => prompt, press: (i) => log.push('press' + i), zone: () => area, armed: () => armed, tps: () => null, harbor: true,
      cycleWeapon: () => log.push('weapon'),
      move: (x, y, a) => log.push(['move', +x.toFixed(2), +y.toFixed(2), a]), look: (rx, ry) => log.push(['look', +rx.toFixed(2), +ry.toFixed(2)]), jump: () => log.push('jump'), ads: () => {} });
    plug(mk({ axes: [0, -1, 0.5, 0] })); drv.tick(0.016);
    assert.deepEqual(log.find(e => e[0] === 'move'), ['move', 0, -1, true]); assert.ok(log.find(e => e[0] === 'look')[1] > 0);
    log.length = 0; plug(mk({ press: [BTN.A] })); drv.tick(0.016); assert.ok(log.includes('jump') && !log.includes('press0'), 'no prompt: A jumps');
    plug(mk()); drv.tick(0.016); prompt = [true, false]; log.length = 0; plug(mk({ press: [BTN.A] })); drv.tick(0.016); assert.ok(log.includes('jump') && !log.includes('press0'), 'prompt up: Cross still jumps');
    plug(mk());drv.tick(.016);log.length=0;plug(mk({press:[BTN.Y]}));drv.tick(.016);assert.ok(log.includes('press0')&&!log.includes('jump'));
    assert.equal(G.promptKey('E', 0), 'A'); assert.equal(G.promptKey('W', 1), 'X');
    // [t1734u] Square / X = cycle weapon (not jump)
    log.length = 0; plug(mk()); drv.tick(0.016); plug(mk({ press: [BTN.X] })); drv.tick(0.016);
    assert.ok(log.includes('weapon') && !log.includes('jump'), 'Square cycles Unarmed → Musket → Sword');
    D.sent.length = 0; plug(mk({ rt: 1 })); drv.tick(0.016); assert.deepEqual(D.sent.splice(0), [], 'RT unarmed outside area: nothing');
    plug(mk()); drv.tick(0.016); armed = true; plug(mk({ rt: 1 })); drv.tick(0.016); assert.deepEqual(D.sent.splice(0), ['+KeyR', '-KeyR'], 'armed open-world: RT = R');
    plug(mk()); drv.tick(0.016); armed = false; area = true; plug(mk({ rt: 1 })); drv.tick(0.016); assert.deepEqual(D.sent.splice(0), ['+KeyR', '-KeyR'], 'in an area: RT = R (swing / fire)');
    plug(mk()); drv.tick(0.016); assert.deepEqual(log.filter(e => e[0] === 'move').pop(), ['move', 0, 0, false], 'stick back to centre lets the joystick go');
  });
});
test('driver: a real key press switches prompts back to the keyboard; our own synthetic keys do not', async () => {
  await withDriver(async ({ G, D, drv, plug, mk }) => {
    plug(mk({ press: [BTN.X] })); drv.tick(0.016); assert.equal(G.padActive(), true);
    D.win.dispatchEvent(new Event('keydown')); assert.equal(G.padActive(), true, 'untrusted (synthetic) key: still the pad');
    // node / deno cannot make a trusted event; the rule lives in human(): e.isTrusted && 250 ms after the last pad button
    assert.ok(src('js/gamepad.js').includes("const human = (e) => { if (!e.isTrusted || !active) return; if (performance.now() - lastPadT < 250) return; setActive(false); };"));
  });
});
test('Square weapon cycle + armed RT: MAP_HELP, resolve, dock hooks, battle badge', () => {
  const g = src('js/gamepad.js'), d = src('js/dock/index.js'), b = src('js/onfoot/battle.js');
  assert.match(g, /\[BTN\.X\]: 'weapon'/);
  assert.match(g, /hold aim to swap shoulder/);
  assert.match(g, /n === 'attack' && !\(ctx\.area \|\| ctx\.armed\)/);
  assert.match(g, /n === 'weapon'/);
  assert.match(d, /armed: \(\) => \(battle\?\.stance \|\| 0\) > 0/);
  assert.match(d, /cycleWeapon: \(\) => dockWeaponStanceAllowed\(on, onFoot, walker.active, inCanoe\(\)\) && battle\?\.cycleStance/);
  assert.match(b, /cycleStance/);
  assert.match(b, /padGlyph\('X'\)/);
});

test('wiring: main.js polls in frame(), consoles are never phones, touch sticks off on consoles, sw precaches + bumps, crew untouched', () => {
  const main = src('js/main.js'), dock = src('js/dock/index.js'), sw = src('sw.js'), tps = src('js/onfoot/tps.js'), crew = src('js/crewV4.js');
  const begin=main.indexOf('function frame() {'), stop=main.indexOf('playerView.begin(',begin);
  assert.ok(begin>=0&&stop>begin);
  const body=main.slice(begin,stop)+'}';
  for(const film of [false,true]) {
    const calls=[],dock={voyageFilm:film},frame=runInNewContext(body+'; frame',{
      dock,pad:{tick:dt=>calls.push(dt)},clock:{getDelta:()=>.08},game:{state:'playing'},localPerf:null,console
    });
    frame();
    assert.deepEqual(calls,film?[]:[.05], 'gamepad ticks before the frame can be skipped except in a playing film');
  }
  assert.ok(main.includes("const isMobile = !CONSOLE && ("));
  assert.ok(dock.includes("const touch = !CONSOLE && ("));
  assert.ok(dock.includes('registerPadDock({') && dock.includes('promptKey('));
  assert.ok(/\.\/js\/gamepad\.js/.test(sw)); assert.ok(/const VERSION = 'pfp-v\d+'/.test(sw));
  assert.ok(tps.includes('pcAim()') && tps.includes('padLook'), 'musket: pad aims like the phone');
  assert.ok(crew.includes('export const CREW_EXTRA_SLOTS = [], CREW_EXTRA_LOW = [];'));
});

test('padLine: the hint line names the pad buttons for each brand', () => {
  const x = padLine(false, 'xbox'), p = padLine(true, 'ps');
  assert.ok(x.includes('RT') && x.includes('A') && x.includes('left stick')); assert.ok(p.includes('R2') && p.includes('○') === false && p.includes('□'));
});


test('[pad-parity] zipline: TURN BACK has its own button (Y), X stays the weapon switch; additional prompt routes stay reachable', () => {
  assert.equal(MAP.foot[BTN.Y], 'zipTurn|leaveHullDoor|promptA|promptB|promptC'); assert.equal(MAP.foot[BTN.LEFT], 'promptC'); assert.equal(MAP.sea[BTN.Y], 'goAshore|promptC');
  const rid = { prompt: [true, true, false], riding: true };
  assert.equal(resolve(padAction('foot',BTN.X,{}, {...rid,alternateFoot:true}), rid), 'weapon', 'riding: X never turns the rider round');
  assert.equal(resolve(MAP.foot[BTN.RIGHT], rid), null);
  assert.equal(resolve(MAP.foot[BTN.Y], rid), 'zipTurn');
  assert.equal(resolve(padAction('foot',BTN.Y,{}, {prompt:[false,true,false]}),{prompt:[false,true,false]}), 'promptB', 'Triangle takes first available prompt');
  assert.equal(resolve(MAP.foot[BTN.Y], { prompt: [false, false, true] }), 'promptC');
  assert.equal(resolve(MAP.foot[BTN.Y], { prompt: [false, false, false] }), null);
  assert.equal(resolve('zipTurn', {}), null);
});
test('[pad-parity] source wiring: more overlays are focus layers, zipline hooks, in-page confirm, hysteresis', () => {
  const g = src('js/gamepad.js'), d = src('js/dock/index.js');
  for (const id of ['#hs-panel', '#srv-modal', '#pet-panel', '#mm-modal', '#pfp-dom-confirm', '#waves-entry', '#pfp-admin.on', '[role=dialog]']) assert.ok(g.includes(`'${id}'`), id);
  assert.match(d, /zipTurn:/); assert.match(d, /riding: \(\) => !!\(zip\?\.riding \|\| \(deckWalk\?\.cancelLadder && walker\.w\.ride\)\)/); assert.match(d, /pad: 'Y', fn: \(\) => zip\.reverse/);
  assert.ok(!/globalThis\.confirm\(/.test(src('js/inventory/ui.js')));
  assert.match(g, /const hy = steer \? 0\.22/);
});

test('[pad-parity2] cover on LB, journal in pause, zipline S key (V reserved for camera), casino/storage/wheel pad extras, focus ring keeps absolute controls', () => {
  assert.equal(MAP.foot[BTN.LB], 'cover');
  assert.equal(resolve(MAP.foot[BTN.LB], { area: false, quests: true, canCover:true }), 'cover'); assert.equal(resolve(MAP.foot[BTN.LB], { area: true, quests: true, canCover:true }), 'cover');
  assert.equal(resolve(MAP.foot[BTN.LB], { area: false, quests: false }), null);
  const g = src('js/gamepad.js'), d = src('js/dock/index.js'), z = src('js/dock/zipline.js'), sm = src('js/dock/storyMissions.js');
  assert.match(g, /root\.id === 'casino-ui'/); assert.match(g, /dispatchEvent\(new MouseEvent\('dblclick'/); assert.match(g, /root\.id === 'emote-wheel'/); assert.match(g, /data-padpos/); assert.match(g, /id = 'pad-hint'/);
  assert.doesNotMatch(d, /KeyV/); assert.match(d, /key: 'S', pad: 'Y'/);
  const hooks=d.match(/questLog: (.*?), quests: (.*?),\n/);
  assert.ok(hooks,'dock still registers a quest tracker and an active-quests gate');
  const calls=[],story={active:()=>true,padTracker:()=>calls.push('main')};
  let sideActive=false;
  const sideStory={active:()=>sideActive,padTracker:()=>calls.push('side')};
  const routes=runInNewContext('({questLog:'+hooks[1]+',quests:'+hooks[2]+'})',{story,sideStory});
  assert.equal(routes.quests(),true);routes.questLog();
  sideActive=true;routes.questLog();
  assert.deepEqual(calls,['main','side']);
  assert.ok(!/W\.keys\.KeyQ/.test(z), 'Q no longer turns the zipline rider round'); assert.match(sm, /btn-quest-log/); assert.match(sm, /menu: \(\) => missionMenu\(\)/);
});

test('self-driven story minigames release movement and consume held exit input', async () => {
  await withDriver(async ({ G, D, drv, plug, mk }) => {
    const movement = [], prompts = [];
    let mini = false;
    D.document.getElementById = (id) => mini && id === 'pfp-mini' ? { id } : null;
    G.registerPadDock({
      onFoot: () => true,
      prompts: () => [false, false, true],
      move: (...v) => movement.push(v),
      press: (i) => prompts.push(i),
    });
    const frame = (press=[], axes=[0,0,0,0]) => { plug(mk({press, axes})); drv.tick(); };
    frame([], [1,0,0,0]);
    assert.deepEqual(movement.at(-1), [1,0,true]);

    mini = true; D.cls.add('mg-on');
    frame([BTN.A], [1,0,0,0]);
    assert.equal(drv.mode, 'mini');
    assert.deepEqual(movement.at(-1), [0,0,false]);
    D.sent.length = 0; movement.length = 0;
    frame([BTN.B, BTN.Y]);
    assert.deepEqual(prompts, []);
    assert.deepEqual(D.sent, []);
    assert.deepEqual(movement, []);

    mini = false; D.cls.delete('mg-on');
    frame([BTN.Y], [1,0,0,0]);
    assert.equal(drv.mode, 'mini', 'held input cannot act on the underlying harbor');
    assert.deepEqual(prompts, []);
    frame();
    assert.equal(drv.mode, 'foot');
    frame([BTN.Y], [-1,0,0,0]);
    assert.deepEqual(prompts, [2]);
    assert.deepEqual(movement.at(-1), [-1,0,true]);
  });
});

test('R3 edges crouch on foot, Square switches weapon; R1 swaps shoulder while aiming; riding never changes view', async () => {
  await withDriver(async ({ G, drv, plug, mk }) => {
    const log = [];
    let riding = false, aiming = false;
    G.registerPadDock({
      on: () => true, onFoot: () => true, canCrouch: () => !riding, riding: () => riding,
      crouch: () => log.push('low'), cycleWeapon: () => log.push('weapon'), camBehind: () => log.push('behind'),
      tps: () => ({ on: aiming, swap: () => log.push('swap') }),
    });
    const tick = (...press) => { plug(mk({press})); drv.tick(.016); };
    tick(BTN.R3); tick(BTN.R3); tick();
    tick(BTN.X); tick();
    aiming = true;
    tick(BTN.R3); tick(); plug(mk({press:[BTN.RB],lt:1}));drv.tick(.016);tick();
    riding = true;
    tick(BTN.R3); tick();
    aiming = false;
    tick(BTN.R3);
    assert.deepEqual(log, ['low', 'weapon', 'low', 'swap']);
    assert.equal(MAP.sea[BTN.L3], 'viewPreset');
    assert.equal(MAP.ui[BTN.RB], 'tabNext');
    assert.match(padHelpHtml('ps'), /slide while sprinting/);
  });
});

test('L3 cycles once at helm and foot; R3 is independently crouch', async () => {
  let count=0,foot=false,crouch=0;
  await withDriver(async ({G,drv,plug,mk,game})=>{
    G.registerPadDock({onFoot:()=>foot,on:()=>true,canCrouch:()=>foot,crouch:()=>crouch++});
    const set=(press)=>{plug(mk({press}));drv.tick(.016);};
    set([]);set([BTN.L3]);assert.equal(count,1);set([BTN.L3]);assert.equal(count,1);set([]);
    foot=true;set([BTN.L3,BTN.R3]);assert.equal(count,2);assert.equal(crouch,1);set([]);
    set([BTN.L3]);assert.equal(count,3);set([BTN.L3]);assert.equal(count,3);set([]);
    game.state='paused';set([BTN.L3]);assert.equal(count,3);
  },{toggleView:()=>count++});
});

test('authorized noclip routes stick/trigger flight, suppresses game actions, then clears pad state',async()=>{
  let allowed=false,flight=null,actions=0;
  await withDriver(async ({G,D,drv,game,plug,unplug,mk})=>{
    G.registerPadDock({
      onFoot:()=>true,noclipActive:()=>allowed,
      noclipPad:(...args)=>{flight=args.length?args:null;},
      move:(x,y,on)=>{if(on)actions++;},look:()=>actions++,ads:v=>{if(v)actions++;},
      cycleWeapon:()=>actions++,jump:()=>actions++,zone:()=>true,
    });
    const step=(v={})=>{plug(mk(v));drv.tick(.016);};
    step();allowed=true;
    step({axes:[.45,-.78,.5,.2],rt:.8,press:[BTN.RB]});
    assert.equal(drv.mode,'noclip');assert.equal(actions,0);
    assert.ok(flight[0]>.25&&flight[1]<-.55&&flight[2]>0&&flight[3]>0);
    near(flight[4],(.8-.12)/.88);assert.equal(flight[5],true);
    step({lt:1,press:[BTN.A,BTN.X]});
    assert.equal(actions,0);near(flight[4],-1);assert.equal(flight[5],false);
    assert.ok(!D.sent.some(x=>/Space|Tab|MouseR|KeyR/.test(x)));
    step({rt:.8,lt:.8});near(flight[4],0);
    step({rt:.09});assert.equal(flight[4],0,'light trigger noise deadzone');
    step({rt:1,press:[BTN.START]});assert.equal(flight,null);
    assert.ok(D.sent.includes('+Escape'));
    game.state='paused';step({rt:1});assert.equal(flight,null);
    game.state='playing';step();step({rt:1});assert.ok(flight[4]>.99);
    allowed=false;step({rt:1});assert.equal(flight,null);
    assert.ok(!D.sent.some(x=>/MouseR|KeyR/.test(x)),'exit must not convert held throttle into attack');
    allowed=true;step({lt:1});assert.ok(flight[4]<-.99);
    unplug(0);assert.equal(flight,null);drv.tick(.016);assert.equal(flight,null);
  });
});

test('Triangle/Y commits a valid first-person wheel leave once, otherwise keeps shore and hatch actions',async()=>{
  let armed=false,leaves=0,ashore=0,hatch=0,flights=0,flight=false,wheel=true;
  await withDriver(async ({G,D,drv,plug,mk})=>{
    G.registerPadDock({
      onFoot:()=>!wheel, canGoAshore:()=>wheel, goAshore:()=>ashore++,
      canLeaveHullDoor:()=>!wheel, leaveHullDoor:()=>hatch++,
      noclipActive:()=>flight,noclipPad:(...args)=>{if(args.length)flights++;},
    });
    const step=v=>{plug(mk(v));drv.tick(.016);};
    step({axes:[-.9,0,0,0]});assert.ok(D.sent.includes('+KeyA'));
    step({press:[BTN.Y]});assert.equal(ashore,1);assert.equal(leaves,0);
    step({axes:[-.9,0,0,0]});armed=true;
    step({axes:[-.9,0,0,0],press:[BTN.Y]});assert.equal(leaves,1);assert.equal(ashore,1);
    assert.equal(D.sent.at(-1),'-KeyA','leaving the wheel releases held steering immediately');
    step({press:[BTN.Y]});assert.equal(leaves,1);assert.equal(hatch,0,'held Triangle does not activate next mode');
    step({});step({press:[BTN.Y]});assert.equal(hatch,1);
    wheel=true;flight=true;step({});step({press:[BTN.Y]});assert.ok(flights>0);
    assert.equal(leaves,1,'admin control does not fall through into the wheel action');
  },{leaveHelm:()=>{if(!armed)return false;leaves++;wheel=false;return true;}});
});
