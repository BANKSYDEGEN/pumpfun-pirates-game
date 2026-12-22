import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const main = readFileSync(new URL('../js/main.js', import.meta.url), 'utf8');

test('Harbor cover skips only invisible drawing and resumes drawing as soon as it clears', () => {
  const start = main.indexOf('  if (!glLost && dockCover');
  const end = main.indexOf('  } finally { playerView.restore(); }', start);
  assert.ok(start >= 0 && end > start);
  assert.match(main, /dock\?\.ship\(dt\);[^\n]*\n\s*dockCoverTick\(\)/, 'the cover should use the current frame mooring state');
  let draws = 0, warmups = 0, viewPreparations = 0;
  const revealed = [], loading = [], resume = [];
  const context = {
    game:{state:'title'}, player:{mesh:{userData:{}}}, window:{__pfpLoad:{}},
    document:{documentElement:{classList:{add:key=>revealed.push(key)}}},
    $: id=>({classList:{add:key=>loading.push([id,key])}}),
    sessionStorage:{removeItem(){}}, setTimeout:fn=>resume.push(fn),
    glLost: false, dockCover: null, dock: null, camera: {}, dt: 0.02, underView: null,
    playerView: { beforeDraw() { viewPreparations++; }, presenting: false },
    underwaterLook: { draw: (_view, _camera, _dt, next) => next(), warm: () => warmups++ }, drawGameFrame: () => draws++,
    graphicsFrameSeen: false, graphicsState: 'ship', performance, graphicsLastFrame: 0 };
  const draw = () => vm.runInNewContext(main.slice(start, end), context);
  draw();
  assert.deepEqual(revealed,['pfp-booted']);
  assert.deepEqual(loading,[['loading','hidden']]);
  assert.equal(resume.length,1);
  assert.ok(Number.isFinite(context.window.__pfpLoad.titleShipMs));
  context.game.state='playing';
  context.dockCover = { style: { display: 'flex' } }; draw();
  assert.equal(draws, 1);
  context.dockCover.style.display = 'none'; draw();
  context.glLost = true; draw();
  assert.equal(draws, 2);
  assert.equal(warmups, 2);
  assert.equal(viewPreparations, 2);
  context.glLost = false;
  context.playerView.presenting = true;
  draw();
  assert.equal(draws, 3);
  assert.equal(resume.length,1);
  assert.equal(warmups, 2, 'no flat-screen warm-up while presenting in XR');
});

test('new launch builds the base ship only once and keeps profile-specific upgrades and stale-swap cleanup', () => {
  const start = main.slice(main.indexOf('function startGame('), main.indexOf('let pvpModulePromise'));
  assert.equal((start.match(/player = makePlayer\(\)/g) || []).length, 1);
  assert.doesNotMatch(start, /rebuildPlayerShip\(\{\}\)/);
  assert.match(start, /\+\+_swapTok; dropStrayLocalShips\(player\.mesh\);/);
  assert.match(start, /resetShop\(\)[\s\S]+pvp\.applyProfile\(\)/);
});

test('Harbor import failure keeps the sea hidden and offers one explicit reload', () => {
  const src = main.slice(main.indexOf('let dock = null, dockLoading'), main.indexOf('function harborIslandTick'));
  assert.match(src, /if \(dock \|\| dockLoading \|\| dockFailed\) return/);
  const start = src.indexOf('let dockCover'), end = src.indexOf('const SPAWN_SNAP', start);
  const attached = [];
  const pending = new Set();
  const el = tag => ({ tag, style: {}, children: [], append(...args) { this.children.push(...args); }, setAttribute() {}, focus() { this.focused = true; } });
  let reloaded = 0, cancelled = 0;
  const ctx = {
    DOCK_ON: true, dock: null, dockFailed: false, game: { mode: 'pvp', state: 'playing' }, pvp: { active: true, where: 'harbor' },
    SPAWN_SNAP: true, cancelJoin() { cancelled++; }, location: { reload() { reloaded++; } },
    document: { getElementById: () => null, createElement: el, body: { appendChild: e => attached.push(e) },
      documentElement: { classList: { toggle: (s, on) => on ? pending.add(s) : pending.delete(s) } } },
  };
  vm.createContext(ctx);
  vm.runInContext(src.slice(start,end),ctx);
  ctx.dockCoverTick();
  const cover = attached[0], [status,retry] = cover.children;
  assert.equal(cover.style.display, 'flex');
  assert.equal(retry.hidden, true);
  assert.equal(status.textContent, 'Rowing into the Harbor');
  const step = cover.children.at(-1);
  assert.equal(step.textContent, 'Charting the coastline');
  ctx.dockStage('Preparing the docks');
  ctx.dockCoverTick();
  assert.equal(step.textContent, 'Preparing the docks');
  assert.equal(attached.length, 1);
  ctx.dockFailed = true; ctx.dockCoverTick();
  assert.equal(cover.style.display, 'flex');
  assert.equal(cover.style.pointerEvents, 'auto');
  assert.equal(status.textContent, 'THE HARBOR DID NOT LOAD');
  assert.equal(retry.hidden, false); assert.equal(retry.focused, true);
  assert.ok(pending.has('pfp-spawn-pending'));
  retry.onclick(); retry.onclick();
  assert.equal(reloaded, 1);
  assert.equal(cancelled, 1);
  ctx.dockFailed = false; ctx.dock = { on: true }; ctx.dockCoverTick();
  assert.equal(cover.style.display, 'none'); assert.equal(retry.hidden, true);
  assert.ok(!pending.has('pfp-spawn-pending'));
});

test('context loss recovery keeps the compact mobile rendering budget without writing the graphics preference', () => {
  const getCompact = main.match(/^const compact = (.*);$/m)[1];
  const getBias = main.match(/^gfxFlags.lodBias = (.*);/m)[1];
  for (const isMobile of [true, false]) {
    const ctx = { isMobile, ctxSafe: true, appleAuto: false, phoneLow: false,
      lowMemPhone: false, PHONE_MODE: false, gfxPick: 'low' };
    assert.equal(vm.runInNewContext(getCompact, ctx), isMobile);
    assert.equal(vm.runInNewContext(getBias, ctx), isMobile ? 1.2 : 1);
  }
  const handler = main.slice(main.indexOf('function graphicsRecovery()'), main.indexOf('// Keep numeric-only'));
  assert.doesNotMatch(handler, /localStorage|GFX_KEY/);
});
