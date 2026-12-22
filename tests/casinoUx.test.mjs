import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseStakeAmount } from '../js/casino/ui.js';
import { MIN_BET, MAX_BET } from '../js/casino/engine.js';

test('exact amount accepts legal Booty integers only, with no automatic rounding or clamping', () => {
  assert.equal(parseStakeAmount('23,005', 24000), 23005);
  assert.equal(parseStakeAmount('  10  ', 12), MIN_BET);
  assert.equal(parseStakeAmount(String(MAX_BET), MAX_BET * 2), MAX_BET);
  for (const bad of ['NaN', 'Infinity', '9', '10.5', '1e5', '-12', '+50', '12,50', '12 500', '10,000,001']) {
    assert.equal(parseStakeAmount(bad, MAX_BET * 2), null, bad);
  }
  assert.equal(parseStakeAmount('200', 199), null);
});

test('3D casino canvas does not wire a wager callback', () => {
  const ui = readFileSync(new URL('../js/casino/ui.js', import.meta.url), 'utf8');
  assert.match(ui, /enterTable3dView\(\{ id, tableView: \{ \.\.\.tableView, worldEye: S\.worldEye, panel: game==='blackjack'[^}]+\}, insetBottom: 0\.5 \}\)/);
  assert.match(ui, /input\.dispatchEvent\(new Event\('change'\)\)/);
  const dock = readFileSync(new URL('../js/dock/index.js', import.meta.url), 'utf8');
  assert.match(dock, /casinoUi\.onKey\(e\); e\.stopImmediatePropagation\(\); if \(used !== false\) e\.preventDefault\(\)/);
});
