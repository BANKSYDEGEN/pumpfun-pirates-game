
// node --test tests/padShoreLoop.test.mjs
// [shore-pad] BANKSY 3:00-3:04 AM: the whole sail -> shore -> hull loop, driven ONLY by simulated pad input.
// The mock dock below mirrors js/dock/index.js (prompts, hooks, labels); static pins at the end keep the two in step.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BTN } from '../js/gamepad.js';
import { ANCHOR_DECEL_S, decelSpeed, shorePadPlan } from '../js/dock/shorePad.js';

const src = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');

test('walk the whole loop on a pad (anchor & canoe, canoe, shore, back, hull stations, door)', async () => {
  const win = new EventTarget(), body = new EventTarget(), cls = new Set(), sent = [];
  const el = () => ({ classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, style: {}, appendChild() {}, querySelector: () => null, querySelectorAll: () => [], set textContent(v) {}, set innerHTML(v) {}, set id(v) {} });
  body.tagName = 'BODY'; body.closest = () => null;
  const document = { documentElement: { classList: { add: (...c) => c.forEach(x => cls.add(x)), remove: (...c) => c.forEach(x => cls.delete(x)), toggle: (c, v) => { v = v === undefined ? !cls.has(c) : !!v; v ? cls.add(c) : cls.delete(c); return v; }, contains: (c) => cls.has(c) } },
    head: el(), body, createElement: el, querySelector: () => null, querySelectorAll: () => [], getElementById: () => null, get activeElement() { return body; } };
  class KE extends Event { constructor(t, o = {}) { super(t, o); this.code = o.code; this.key = o.key; } }
  body.addEventListener('keydown', (e) => sent.push('+' + e.code)); body.addEventListener('keyup', (e) => sent.push('-' + e.code));
  const pads = [null, null, null, null];
  const keep = {};
  const set = (k, v) => { keep[k] = Object.getOwnPropertyDescriptor(globalThis, k); Object.defineProperty(globalThis, k, { value: v, configurable: true, writable: true }); };
  set('window', win); set('document', document); set('navigator', { userAgent: 'Mozilla/5.0', getGamepads: () => pads }); set('location', { search: '' });
  set('addEventListener', win.addEventListener.bind(win)); set('KeyboardEvent', KE); set('getComputedStyle', () => ({})); set('innerWidth', 1280); set('innerHeight', 720);
  try {
    const GP = await import('../js/gamepad.js?loop=' + Math.random());
    const { binds } = await import('../js/keybinds.js');
    const log = [];
    // ---- mock world: state -> the three prompt slots exactly like dock/index.js setActs(a, b, c) ----
    const W = { st: 'underway', speed: 8, anchor: false, nearBerth: false, shore: false, ship: false, station: null, hullLog: [] };
    const acts = () => {
      switch (W.st) {
        case 'moored': return [{ label: 'GO ASHORE', pad: 'Y', fn: () => { W.st = 'ashore'; log.push('goAshore'); } }, { label: 'SET SAIL', fn: () => { W.st = 'underway'; W.anchor = false; log.push('setSail'); } }, { label: 'ENTER HULL', pad: 'A', fn: () => W.enterHull() }];
        case 'underway': return [W.nearBerth ? { label: 'DOCK', fn: () => { W.st = 'moored'; log.push('dock'); } } : { label: 'ANCHOR & HULL', pad: 'A', fn: () => { W.anchorDrop(); W.enterHull(); log.push('anchorHull'); } },
          { label: 'ANCHOR & CANOE', pad: 'R3', tag: 'anchorCanoe', fn: () => { W.anchorDrop(); W.st = 'canoe'; W.shore = true; log.push('anchorCanoe'); } }, null];
        case 'anchored': return [{ label: 'ENTER HULL', pad: 'A', fn: () => W.enterHull() }, { label: 'LAUNCH CANOE', pad: 'R3', tag: 'launchCanoe', fn: () => { W.st = 'canoe'; W.shore = true; log.push('launchCanoe'); } }, { label: 'WEIGH ANCHOR', pad: 'X', fn: () => { W.anchor = false; W.st = 'underway'; log.push('weigh'); } }];
        case 'canoe': return [W.shore ? { label: 'GO TO ISLAND', fn: () => { W.st = 'ashore'; W.beached = true; W.ship = true; log.push('land'); } } : (W.ship ? { label: 'RETURN TO SHIP', fn: () => { W.st = 'anchored'; log.push('boardShip'); } } : null), W.shore && W.ship ? { label: 'RETURN TO SHIP', fn: () => { W.st = 'anchored'; log.push('boardShip'); } } : null, null];
        case 'ashore': return [W.beached ? { label: 'BOARD CANOE', fn: () => { W.st = 'canoe'; W.shore = false; W.ship = true; log.push('boardCanoe'); } } : null, null, null];
        case 'hull': return [W.station === 'exit' ? { label: 'LEAVE HULL', pad: 'Y', tag: 'leave', fn: () => { W.st = 'anchored'; log.push('leave'); } } : W.station ? { label: 'OPEN ' + W.station, fn: () => { W.hullLog.push('open:' + W.station); log.push('open:' + W.station); } } : null, null, null];
      }
      return [null, null, null];
    };
    W.anchorDrop = () => { W.anchor = true; W.speed = decelSpeed(W.speed, ANCHOR_DECEL_S, ANCHOR_DECEL_S); };
    W.enterHull = () => { W.st = 'hull'; W.station = null; log.push('enterHull'); };
    const slot = (i) => { const a = acts()[i]; return a && !a.disabled ? a : null; };
    GP.registerPadDock({
      on: () => true, onFoot: () => W.st === 'ashore' || W.st === 'canoe' || W.st === 'hull', alternateFoot:()=>W.st==='canoe', mooredHelm:()=>W.st==='moored', setSailMoored:()=>{W.st='underway';log.push('setSail');}, exitMooredHelm:()=>{if(W.st!=='moored')return false;W.st='ashore';log.push('exitHelm');return true;},
      prompts: () => [!!slot(0), !!(slot(1) && !['Y','R3'].includes(slot(1).pad)), !!slot(2)], press: (i) => slot(i)?.fn(),
      canEnterHull: () => W.st === 'moored' || W.st === 'anchored',
      canGoAshore: () => !!((slot(0)?.label === 'GO ASHORE') || (slot(1)?.tag === 'launchCanoe' || slot(1)?.tag === 'anchorCanoe')),
      goAshore: () => { if (slot(0)?.label === 'GO ASHORE') slot(0).fn(); else if (slot(1)?.tag === 'launchCanoe' || slot(1)?.tag === 'anchorCanoe') slot(1).fn(); },
      enterHull: () => W.enterHull(),
      canLeaveHullDoor: () => W.st === 'hull' && slot(0)?.tag === 'leave', leaveHullDoor: () => { if (slot(0)?.tag === 'leave') slot(0).fn(); },
      cycleWeapon:()=>{}, zone: () => false, armed: () => false, tps: () => null, riding: () => false, jump: () => log.push('JUMP'), move: () => {}, look: () => {}, ads: () => {},
    });
    const drv = GP.initGamepad({ game: () => ({ state: 'playing', mode: 'pvp' }), binds, controls: null, camera: null, spectating: () => false });
    const mk = ({ press = [], axes = [0, 0, 0, 0] } = {}) => ({ index: 0, id: 'Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)', connected: true, mapping: 'standard', axes,
      buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: press.includes(i), value: press.includes(i) ? 1 : 0 })) });
    const plug = (p) => { const fresh = !pads[p.index]; pads[p.index] = p; if (fresh) win.dispatchEvent(Object.assign(new Event('gamepadconnected'), { gamepad: p })); };
    const tap = (btn, frames = 2) => { log.length = 0; for (let i = 0; i < frames; i++) { plug(mk({ press: [btn] })); drv.tick(0.016); } plug(mk()); drv.tick(0.016); drv.tick(0.016); return [...log]; };
    plug(mk({ press: [BTN.A] })); drv.tick(0.016); plug(mk()); drv.tick(0.016); // wake
    assert.equal(GP.padActive(), true);
    const prompt = () => acts().map((a) => a && a.label);

    // 1. SLOW the ship: stick down = sails down (a sail key), X = drop anchor key (no prompt-B at sea)
    sent.length = 0; plug(mk({ axes: [0, 0.9, 0, 0] })); drv.tick(0.016); plug(mk()); drv.tick(0.016);
    
    assert.ok(sent.includes('+' + binds('sailDown')[0]) || sent.includes('+' + binds('sailDown')[1]), 'left stick down taps the sails-down key');
    sent.length = 0; tap(BTN.X);
    assert.ok(sent.includes('+' + binds('anchor')[0]) || sent.includes('+' + binds('anchor')[1]), 'X underway = the anchor key (cannons are on the triggers/bumpers)');

    // 2. Y at sea, any speed = ANCHOR & CANOE (one press); the A prompt says ANCHOR & HULL
    assert.deepEqual(prompt(), ['ANCHOR & HULL', 'ANCHOR & CANOE', null]);
    assert.deepEqual(tap(BTN.R3, 6), ['anchorCanoe'], 'a held R3 fires once');
    assert.equal(W.anchor, true); assert.equal(W.st, 'canoe');
    // 3. row to land: A = GO TO ISLAND
    W.ship = false; assert.deepEqual(tap(BTN.A), ['land']); assert.equal(W.st, 'ashore');
    // 4. beach: A = BOARD CANOE; near shore AND ship: A = GO TO ISLAND, X = RETURN TO SHIP
    assert.deepEqual(prompt(), ['BOARD CANOE', null, null]); assert.deepEqual(tap(BTN.Y), ['boardCanoe']);
    W.shore = true; W.ship = true; assert.deepEqual(prompt().slice(0, 2), ['GO TO ISLAND', 'RETURN TO SHIP']);
    assert.deepEqual(tap(BTN.Y), ['boardShip'], 'Triangle boards the ship even with the island prompt up'); assert.equal(W.st, 'anchored');
    // 5. anchored: A enters hull, Y launches canoe, X weighs anchor - three different buttons
    assert.deepEqual(prompt(), ['ENTER HULL', 'LAUNCH CANOE', 'WEIGH ANCHOR']);
    assert.deepEqual(tap(BTN.R3), ['launchCanoe']); W.st = 'anchored';
    sent.length = 0; assert.deepEqual(tap(BTN.A), ['enterHull'], 'A = enter hull, never the canoe'); assert.equal(W.st, 'hull');
    // 6. hull stations: A opens each, door leaves with A or Y
    for (const st of ['chest', 'crew_0', 'parrot_cage', 'pilly_companion', 'wardrobe', 'bed', 'desk']) { W.station = st; assert.deepEqual(tap(BTN.Y), ['open:' + st]); }
    W.station = 'exit'; assert.deepEqual(tap(BTN.Y), ['leave']); assert.equal(W.st, 'anchored');
    W.st = 'hull'; W.station = 'exit'; assert.deepEqual(tap(BTN.Y), ['leave'], 'door: Y also leaves');
    W.st = 'hull'; W.station = null; assert.deepEqual(tap(BTN.Y), [], 'Y mid-room does nothing (door-only leave)');
    // 7. weigh anchor (X), sail on; A at sea = ANCHOR & HULL
    W.st = 'anchored'; sent.length = 0; assert.deepEqual(tap(BTN.X), [], 'X is not a prompt press here'); assert.ok(sent.includes('+' + binds('anchor')[0]) || sent.includes('+' + binds('anchor')[1]), 'X anchored = the anchor key (weigh anchor)'); W.st = 'underway'; W.anchor = false;
    assert.deepEqual(tap(BTN.A), ['enterHull', 'anchorHull'], 'A at sea = anchor then hull'); assert.equal(W.st, 'hull');
    // 8. near a berth the dock prompt keeps A; Y still anchors for the canoe; moored: Y ashore, A hull, X set sail
    W.st = 'underway'; W.anchor = false; W.nearBerth = true; assert.deepEqual(tap(BTN.A), ['dock']); assert.equal(W.st, 'moored');
    assert.deepEqual(prompt(), ['GO ASHORE', 'SET SAIL', 'ENTER HULL']);
    assert.deepEqual(tap(BTN.A), ['setSail']); W.st = 'moored'; assert.deepEqual(tap(BTN.Y), ['exitHelm']);
  } finally { for (const [k, d] of Object.entries(keep)) { if (d) Object.defineProperty(globalThis, k, d); else delete globalThis[k]; } }
});

test('anchor decel eases the ship to a stop inside ANCHOR_DECEL_S', () => {
  assert.equal(decelSpeed(9, 0), 9); assert.equal(decelSpeed(9, ANCHOR_DECEL_S), 0); assert.ok(decelSpeed(9, ANCHOR_DECEL_S / 2) < 9 / 2 + 0.01);
  assert.ok(ANCHOR_DECEL_S <= 0.6, 'quick');
  assert.equal(shorePadPlan({ atSea: true }).A, 'ANCHOR & HULL'); assert.equal(shorePadPlan({ atSea: true }).R3, 'ANCHOR & CANOE');
  assert.equal(shorePadPlan({ atSea: true, anchored: true }).X, 'WEIGH ANCHOR');
  assert.equal(shorePadPlan({ docked: true, onFoot: true, nearShip: true }).A, undefined);
  assert.equal(shorePadPlan({ atSea: true, onFoot: true, nearShip: true }).Y, 'RETURN TO SHIP');
});

test('dock/index.js has the real prompts the mock mirrors', () => {
  const D = src('js/dock/index.js');
  assert.match(D, /label: 'ANCHOR & HULL', key: 'E', pad: 'A'/);
  assert.match(D, /label: 'ANCHOR & CANOE', key: 'Q', pad: 'R3', tag: 'anchorCanoe'/);
  assert.match(D, /label: 'WEIGH ANCHOR', key: 'W', pad: 'X'/);
  assert.match(D, /!\['Y','R3'\]\.includes\(actB\.pad\)/, 'canoe-only prompts never answer Square');
  assert.match(D, /decelSpeed\(seaPend\.v0, seaPend\.t\)/);
  assert.match(D, /if \(seaPend\) stepSeaPend\(dt\)/);
  assert.match(D, /actB\?\.tag === 'launchCanoe' \|\| actB\?\.tag === 'anchorCanoe'/);
  assert.match(D, /padActive\(\) && !shipHull\?\.inHull/, 'underway prompts are pad-only (keyboard unchanged)');
  const H = src('js/dock/shipHull.js');
  assert.match(H, /restPrompt\(interior\.userData\.rest, lx, lz\)[\s\S]*rp0\.dist \/ rr < bd/);
});

test('hull stations never swallow each other (ratio-closest wins)', () => {
  // room-local stations (shipHull.js / bedDesk.js / parrotCage.js); the door zone is the biggest
  const S = { chest: [-3.55, -0.55, 2.5], exit: [0, 4.15, 2.5], parrot_cage: [-4.96, 3.3, 1.65], crew_0: [-2.8, -4.15, 1.65], bed: [3.05, 2.65, 1.75], desk: [2.75, -1.9, 2], wardrobe: [4, -3.65, 1.4] };
  const pick = (x, z) => { let b = null, bd = 1; for (const [t, [sx, sz, r]] of Object.entries(S)) { const d = Math.hypot(x - sx, z - sz) / r; if (d < bd) { bd = d; b = t; } } return b; };
  for (const [t, [x, z]] of Object.entries(S)) assert.equal(pick(x, z), t, t + ' is reachable at its own centre');
  assert.equal(pick(2.0, 3.5), 'bed', 'beside the bed the door zone no longer wins (the old absolute-distance rule gave the door)');
});
