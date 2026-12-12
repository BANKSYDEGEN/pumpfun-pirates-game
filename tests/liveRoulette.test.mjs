// [Emerly] LIVE ROULETTE: the felt (157 spots, Rob Run style), the payouts, the round clock and the server copy agreeing with the client.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const L = await import('../js/casino/liveRoulette.js');
const src = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('157 spots, every one reachable by tapping the felt, every one has a chip anchor', () => {
  assert.equal(L.SPOTS.size, 157);
  const hit = new Set();
  for (let x = -0.99; x < 13; x += 0.03) for (let y = 0.01; y < L.FELT_H; y += 0.03) { const s = L.hitSpot(x, y); if (s) { assert.ok(L.SPOTS.has(s), s); hit.add(s); } }
  assert.equal(hit.size, 157);
  for (const id of L.SPOTS.keys()) assert.ok(L.anchorOf(id), id);
});
test('standard payouts (total return): 35:1, 17:1, 11:1, 8:1, 5:1, 2:1, 1:1; zero loses outside bets', () => {
  assert.equal(L.payOf('n17', 100, 17), 3600); assert.equal(L.payOf('sp1-2', 100, 2), 1800); assert.equal(L.payOf('st1-2-3', 100, 3), 1200);
  assert.equal(L.payOf('bk0-1-2', 100, 0), 1200); assert.equal(L.payOf('co1-2-4-5', 100, 5), 900); assert.equal(L.payOf('ff0-1-2-3', 100, 0), 900);
  assert.equal(L.payOf('sl1-2-3-4-5-6', 100, 6), 600); assert.equal(L.payOf('d2', 100, 13), 300); assert.equal(L.payOf('c1', 100, 34), 300);
  for (const s of ['red', 'black', 'odd', 'even', 'low', 'high', 'd1', 'c1']) assert.equal(L.payOf(s, 100, 0), 0);
  assert.equal(L.payOf('red', 100, 1), 200); assert.equal(L.payOf('black', 100, 1), 0);
});
test('round clock: bets 20 s, rolling 15, dolly 5, reward 3 = 43 s', () => {
  const r0 = 1000 * L.ROUND_MS;
  assert.equal(L.clock(r0 + 100).phase, 'bets'); assert.equal(L.clock(r0 + 20000).phase, 'rolling'); assert.equal(L.clock(r0 + 35000).phase, 'dolly'); assert.equal(L.clock(r0 + 40000).phase, 'reward'); assert.equal(L.clock(r0 + 43000).round, 1001);
});
test('layout cleaning: merges, refuses unknown spots / tiny chips / over the spot cap', () => {
  assert.deepEqual(L.cleanLayout([['n1', 10], ['n1', 20], ['red', 100]]), [['n1', 30], ['red', 100]]);
  assert.equal(L.cleanLayout([['n37', 10]]), null); assert.equal(L.cleanLayout([['n1', 5]]), null); assert.equal(L.cleanLayout([['n1', 20000], ['n1', 20000]]), null);
});
test('server copy uses the same spots / payouts / caps and the casino gold path; Booty only', () => {
  const s = src('supabase/functions/pvp/roulette.ts');
  assert.match(s, /pvp_casino_debit/); assert.match(s, /pvp_casino_settle/); assert.match(s, /HMAC/); assert.match(s, /BETS_MS = 20000/); assert.match(s, /ROUND_MS = 43000/);
  assert.match(s, /SPOT_CAP = 25000, ROUND_CAP = 100000/); assert.doesNotMatch(s, /\$AHOY|\bSOL\b|token gate/i);
  const t = src('js/casino/liveTable.js'); assert.doesNotMatch(t, /\$AHOY|crypto|\bSOL\b|USDC/i);
});
test('the main hall roulette table opens the live table; ?liveroulette=0 keeps the classic one', async () => {
  const CD = await import('../js/island/casinoData.js');
  assert.equal(CD.casinoInteract({ id: 'casino_roulette', game: 'roulette', live: true }), 'liveroulette');
  assert.equal(CD.casinoInteract({ id: 'casino_roulette_2', game: 'roulette' }), 'roulette');
});
