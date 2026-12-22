// [casino2] blackjack on the 3D table: real dealing order, the hole card turns over on stand, the dealer draws one at a time, chips in the
// panel's colours, the balance + result wait for the table to be at rest, the bystander feed uses the server clock.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CHIPS, TABLE_CHIP_COLORS } from '../js/casino/engine.js';
import { readFileSync } from 'node:fs';
const src = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
let M = null; try { M = await import('../js/island/table3d.js'); } catch { M = null; }

test('a fresh deal goes player, dealer, player, dealer (hole card face down)', { skip: !M }, () => {
  const plan = M.bjPlan(null, { player: ['10H', '6S'], dealer: ['KD', null] });
  assert.deepEqual(plan.map(s => s.who + s.i), ['p0', 'd0', 'p1', 'd1']);
});
test('a hit adds one player card; stand turns the hole card then the dealer draws in order', { skip: !M }, () => {
  assert.deepEqual(M.bjPlan({ player: ['10H', '6S'], dealer: ['KD', null] }, { player: ['10H', '6S', '4C'], dealer: ['KD', null] }), [{ who: 'p', i: 2 }]);
  const st = M.bjPlan({ player: ['10H', '6S', '4C'], dealer: ['KD', null] }, { player: ['10H', '6S', '4C'], dealer: ['KD', '3H', '2C', '5S'] });
  assert.deepEqual(st.map(s => s.who + s.i + (s.flip ? 'f' : '')), ['d1f', 'd2', 'd3']);
});
test('chips: biggest first, the same colours as the panel, the stack adds up', { skip: !M }, () => {
  assert.deepEqual(M.chipBreakdown(785), [500, 250, 25, 10]);
  assert.equal(M.chipBreakdown(1000).reduce((a, b) => a + b, 0), 1000);
  assert.ok(M.chipBreakdown(10 ** 7).length <= M.CHIP.max);
  assert.equal(M.CHIP_COLORS, TABLE_CHIP_COLORS);
  assert.deepEqual(M.chipBreakdown(31110), [25000, 5000, 1000, 100, 10]);
  for (const c of CHIPS) assert.match(TABLE_CHIP_COLORS[c], /^#[0-9a-f]{6}$/);
  assert.match(src('js/casino/ui.js'), /--c:\$\{TABLE_CHIP_COLORS\[c\]\}/);
});
test('the balance and the result wait for the table to be at rest; a refused bet is put back', () => {
  const ui = src('js/casino/ui.js');
  assert.match(ui, /setGold: holdSet/); assert.match(ui, /play\('card'\); await settled\(\)/); assert.match(ui, /chipsBack\(T\); release\(\)/);
  const b = ui.slice(ui.indexOf('async function bjAct'), ui.indexOf('// ---- BUCCANEER ROULETTE'));
  assert.ok(b.indexOf('await settled()') < b.indexOf('bjView(res)') && b.indexOf('await settled()') < b.indexOf('result(t, k)'), 'nothing shown before the cards land');
});
test('feed: polled only near a drawn table, server clock, a deal is not shown as a result', () => {
  const t = src('js/island/table3d.js');
  assert.match(t, /FEED\.skew = r\.now - Date\.now\(\)/); assert.match(t, /finished: p\.outcome !== 'deal'/); assert.match(t, /distanceTo\(cam\.position\) < 16\) feedSeen\(\)/);
});
