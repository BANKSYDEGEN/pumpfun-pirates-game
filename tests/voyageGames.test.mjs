import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makePilotChart, makeSignals } from '../js/dock/voyageGames.js';
import { GAMES, playMiniGame } from '../js/dock/miniGames.js';

const press = (game, key) => game.step(0.05, { [key]: true });
function play(game, keys, expected) {
  for (const key of keys.slice(0, -1)) assert.equal(press(game, key), null);
  assert.equal(press(game, keys.at(-1)), expected);
}

test('both voyage games register, and unsupported games cannot complete a step', async () => {
  assert.equal(GAMES.chart.action, 'Undo');
  assert.equal(GAMES.signals.action, 'Replay');
  assert.equal(await playMiniGame('unknown'), 'quit');
});

for (const d of [1, 2, 3]) {
  test('chart ' + d + ' can be solved in both orientations, including after exhausting moves', () => {
    const route = ['uurrrurrr', 'rrluuluurrrdrrdrruu', 'rruulluurrrrddrrddrruuuu'][d - 1];
    const moves = [13, 21, 24][d - 1];
    for (const flipped of [false, true]) {
      const game = makePilotChart(d, () => flipped ? 0.25 : 0.75);
      assert.match(game.status(), new RegExp(moves + ' moves'));
      play(game, 'rl'.repeat(12).slice(0, moves), 'fail');
      assert.match(game.status(), /out of moves/i);
      game.retry();
      const course = flipped ? route.replace(/[ud]/g, k => k === 'u' ? 'd' : 'u') : route;
      play(game, course, 'win');
    }
  });

  test('lanterns ' + d + ' allow replay, ignore early input, indicate errors and keep the sequence on retry', () => {
    const game = makeSignals(d, () => 0);
    const seq = ['lul','lulu','lululu'][d - 1];
    assert.match(game.status(), /Watch/);
    assert.equal(press(game, 'r'), null);
    game.step(0.7, {});
    assert.match(game.status(), /LEFT/);
    game.step(8, {});
    assert.match(game.status(), /Your turn/);
    assert.equal(press(game, 'l'), null);
    assert.equal(press(game, 'a'), null);
    assert.match(game.status(), /Watch/);
    game.step(8, {});
    assert.equal(press(game, 'r'), 'fail');
    assert.match(game.status(), /Expected left/);
    game.retry();
    game.step(8, {});
    play(game, seq, 'win');
  });
}

test('rocks and edges do not use moves, and undo rolls back a visited buoy', () => {
  const game = makePilotChart(1, () => 0.75);
  play(game,'ldrrr',null);
  assert.match(game.status(), /Reef/);
  game.step(2, {});
  assert.match(game.status(), /11 moves/);
  play(game,'aauur',null);
  assert.match(game.status(), /Next buoy 2/);
  press(game,'a');
  assert.match(game.status(), /Next buoy 1.*11 moves/);
  play(game,'rrrurrr','win');
});

test('the lighthouse alone cannot finish the chart', () => {
  const game = makePilotChart(1, () => 0.75);
  play(game, 'rruururrr', null);
  assert.match(game.status(), /Visit buoy 1/);
});

test('board and lantern touches use canvas coordinates and ignore distant taps', () => {
  const game = makePilotChart(1, () => 0.75);
  assert.equal(game.tap(60, 221), 'u');
  assert.equal(game.tap(550, 50), undefined);
  const lights = makeSignals(1);
  assert.deepEqual([107, 249, 391, 533].map(x => lights.tap(x, 160)), ['l','u','d','r']);
  assert.equal(lights.tap(55, 12), null);
});
