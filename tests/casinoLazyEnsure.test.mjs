// [v667] opening a casino table right after walking in must wait for the lazy 3D tables (was: none built yet -> flat 2D panel).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const src = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
test('ensureCasinoTables hands back a promise and builds even when the modules are not loaded yet', () => {
  const L = src('js/island/casinoLazy.js');
  assert.match(L, /export function ensureCasinoTables\(\) \{ try \{ return LAZY\?\.ensure\(\) \|\| Promise\.resolve\(false\)/);
  assert.match(L, /const loadMods = /); assert.match(L, /const drain = /); assert.match(L, /S\.ensure = \(\) => \{ S\.inside = true; if \(S\.mods && !prefetchDecor\)/);
  assert.match(L, /__ensureCasinoTablesAsync/);
});
test('the table UIs wait for the tables before looking one up (blackjack / dice / slots and live roulette)', () => {
  const U = src('js/casino/ui.js');
  assert.match(U, /const tablesReady = /); assert.match(U, /tablesReady\(\)\.then\(\(\) => import\('\.\.\/island\/table3d\.js'\)\)/);
  assert.match(U, /tablesReady\(\)\.then\(\(\) => import\('\.\/liveTable\.js'\)\)/);
});
