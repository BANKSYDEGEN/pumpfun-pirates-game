// [coliseum-pilly] BANKSY Dec 7 2026 3:35 PM "Change the skeleton horde fights in coliseum to pilly too": the Coliseum horde's gladiators
// (and the Cursed Captains) wear the same Pilly raider body as the cove / story raiders; horde UI says "Pilly Horde"; waves / payouts unchanged.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import './helpers/threeRegister.mjs';
import * as THREE from 'three';
const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('horde kinds are dressed as Pilly: raider + captain + gladiator, lazy import, ?pillyraiders=0 = bones, stalkers untouched', () => {
  const E = read('js/island/moneyMakers/enemies.js');
  assert.match(E, /\(kind === 'raider' \|\| kind === 'captain' \|\| kind === 'gladiator'\) && PILLY_RAIDERS/);
  assert.match(E, /import\('\.\.\/\.\.\/crewAiPilly\.js'\)/); assert.ok(!/^import[^\n]*crewAiPilly/m.test(E), 'no static Pilly import');
  assert.ok(!/kind === 'stalker'\) && PILLY_RAIDERS|stalker' \|\|/.test(E.match(/if \(\(kind[^\n]*/)[0]), 'jungle stalkers stay stalkers');
  assert.match(E, /PILLY_RAIDERS = !\(/);
});

test('horde UI text says Pilly Horde, not Skeleton Horde; waves and payouts unchanged', async () => {
  for (const f of ['js/island/moneyMakers/index.js', 'js/island/moneyMakers/shopFronts.js', 'js/island/moneyMakers/config.js']) {
    const code = read(f).split('\n').map(l => l.replace(/(^|\s)\/\/.*$/, '')).join('\n');   // drop comments
    assert.ok(!/skeleton horde/i.test(code), f); }
  assert.match(read('js/island/moneyMakers/index.js'), /data-a="t:horde"[^\n]*>PILLY HORDE</);
  const C = await import('../js/island/moneyMakers/config.js');
  assert.deepEqual(C.HORDE.waves.map(w => [w.n, w.cap, w.hp]), [[3, 0, 40], [4, 0, 45], [4, 1, 50], [5, 1, 55], [6, 1, 60]]);
  assert.deepEqual(C.HORDE.gold, [60, 90, 120, 160, 220]); assert.equal(C.HORDE.champion, 300); assert.equal(C.HORDE.captainHp, 140);
});

test('runtime: a gladiator gets the Pilly body (bone rig hidden), dies and is removed; counts unchanged', async () => {
  // minimal DOM: canvas 2d stub for the hp-bar label sprite
  const ctx2d = new Proxy({}, { get: (t, k) => (k === 'canvas' ? {} : () => {}), set: () => true });
  globalThis.document = { baseURI: 'http://localhost/', createElement: () => ({ width: 0, height: 0, getContext: () => ctx2d }) };
  const { createEnemies } = await import('../js/island/moneyMakers/enemies.js');
  const root = new THREE.Group();
  const pve = createEnemies({ root, ground: () => 0, me: () => ({ x: 0, z: 0, alive: true }), hurt: () => {} });
  const g = pve.spawn('gladiator', 3, 0, { tag: 'horde' }), s = pve.spawn('stalker', -3, 0, { tag: 'stalkers' });
  assert.ok(g.pilly, 'gladiator is dressed as Pilly'); assert.equal(s.pilly, undefined, 'stalker is not');
  // let the lazy Pilly import settle (node cannot fetch the GLB over http: the bone body then stays, as the documented fallback)
  for (let i = 0; i < 40 && g.pilly?.pending; i++) await new Promise(r => setTimeout(r, 50));
  const P = g.o.userData.pilly;
  if (P && P.root) {
    let vis = 0, pilly = 0; g.o.traverse(o => { if (!o.isMesh) return; if (o.name.startsWith('pilly-raider')) pilly++; else if (o.visible && o !== g.bar) vis++; });
    assert.ok(pilly >= 1, 'Pilly mesh present'); assert.equal(vis, 0, 'bone body hidden');
  } else console.log('pilly load skipped in node:', g.pilly);
  pve.damage(g, 999, 'sword'); assert.ok(g.dead > 0);
  for (let i = 0; i < 40; i++) pve.tick(0.05, i * 0.05);
  assert.ok(!pve.list.includes(g), 'dead gladiator removed');
  delete globalThis.document;
});
