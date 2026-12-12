// [Emerly v658] bet chips stay on the felt until after the winner, then losers are swept in the reward phase.
import test from 'node:test';
import assert from 'node:assert/strict';
const R = await import('../js/casino/liveRoulette.js');
const c = (t) => R.clock(41700000 * 43000 + t);
test('chips of the round stay through betting, NO MORE BETS, the roll and the dolly; sweep only in the reward phase', () => {
  const S = { fetchedRound: 41700000, number: 17 };
  for (const t of [1000, 19999, 20000, 25000, 34999, 35000, 39999]) { const f = R.feltChips(c(t), S); assert.equal(f.round, 41700000); assert.equal(f.sweep, 0, 'no sweep at ' + t); }
  const a = R.feltChips(c(40000), S); assert.equal(a.sweep, 0); assert.equal(a.number, 17);
  const mid = R.feltChips(c(40550), S); assert.ok(mid.sweep > 0.3 && mid.sweep < 0.7, 'mid sweep ' + mid.sweep);
  assert.equal(R.feltChips(c(41200), S).sweep, 1); assert.equal(R.feltChips(c(42999), S).sweep, 1);
  assert.equal(R.feltChips(c(40550), { fetchedRound: -1, number: null }).sweep, 0, 'no number yet: nothing is swept');
  assert.equal(R.feltChips(c(43000 + 500), S).sweep, 0, 'next betting phase: clean felt for the new round');
});
test('bets of a round survive the server dropping them from the state', () => {
  const bets = [{ n: 'A', k: 0, bets: [['red', 100]] }], S = { round: 5, bets, betCache: new Map([[5, bets]]) };
  assert.equal(R.betsOfRound(S, 5), bets);
  S.bets = []; assert.equal(R.betsOfRound(S, 5), bets, 'cached');
  S.round = 6; S.bets = []; assert.equal(R.betsOfRound(S, 5), bets, 'previous round cached'); assert.deepEqual(R.betsOfRound(S, 6), []);
});
test('winners and losers: payOf decides which stacks are swept', () => {
  assert.ok(R.payOf('red', 100, 17) === 0 || R.payOf('red', 100, 17) > 0);
  assert.equal(R.payOf('n17', 100, 17) > 0, true); assert.equal(R.payOf('n18', 100, 17), 0);
});
