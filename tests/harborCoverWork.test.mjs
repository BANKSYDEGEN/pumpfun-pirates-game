import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const main = readFileSync(new URL('../js/main.js', import.meta.url), 'utf8');

test('Harbor cover skips only invisible drawing and resumes drawing as soon as it clears', () => {
  const start = main.indexOf('  if (!glLost && dockCover');
  const end = main.indexOf('  harborResumeTick();', start);
  assert.ok(start >= 0 && end > start);
  assert.match(main, /dock\?\.ship\(dt\);[^\n]*\n\s*dockCoverTick\(\)/, 'the cover should use the current frame mooring state');
  let draws = 0, warmups = 0;
  const context = { glLost: false, dockCover: null, dock: null, camera: {}, dt: 0.02,
    underwaterLook: { draw: (_view, _camera, _dt, next) => next(), warm: () => warmups++ }, drawGameFrame: () => draws++,
    graphicsFrameSeen: false, graphicsState: 'ship', performance, graphicsLastFrame: 0 };
  const draw = () => vm.runInNewContext(main.slice(start, end), context);
  draw(); // title and legacy Harbor have no cover
  context.dockCover = { style: { display: 'flex' } }; draw();
  assert.equal(draws, 1);
  context.dockCover.style.display = 'none'; draw();
  context.glLost = true; draw();
  assert.equal(draws, 2);
  assert.equal(warmups, 2);
});

test('new launch builds the base ship only once and keeps profile-specific upgrades and stale-swap cleanup', () => {
  const start = main.slice(main.indexOf('function startGame('), main.indexOf('let pvpModulePromise'));
  assert.equal((start.match(/player = makePlayer\(\)/g) || []).length, 1);
  assert.doesNotMatch(start, /rebuildPlayerShip\(\{\}\)/);
  assert.match(start, /\+\+_swapTok; dropStrayLocalShips\(player\.mesh\);/);
  assert.match(start, /resetShop\(\)[\s\S]+pvp\.applyProfile\(\)/);
});
