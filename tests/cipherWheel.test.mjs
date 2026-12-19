import test from 'node:test';
import assert from 'node:assert/strict';
import { makeCipherWheel, readCipherGuess, cipherClueLines } from '../js/dock/cipherWheel.js';
import { CHAPTERS } from '../js/dock/chapters.js';
import { GAMES, MAX_FAILS, playMiniGame } from '../js/dock/miniGames.js';

const config = CHAPTERS.find(c => c.id === 'ch5').missions.find(m => m.id === 'ch5_m2').steps[0];

test('Ned’s configured cipher is preserved and draft guesses do not count as failed tests', () => {
  const wheel = makeCipherWheel(config);
  assert.equal(config.game, 'cipher');
  assert.equal(GAMES.cipher.title, 'THE CIPHER WHEEL');
  assert.equal(MAX_FAILS, 3);
  assert.deepEqual(config.answer, ['☾','⚓','☠']);
  assert.equal(wheel.submit(), null);
  assert.equal(wheel.tries, 0);
  for (const mark of ['⚓','☾','☠']) assert.ok(wheel.place(mark));
  assert.equal(wheel.tries, 0);
  assert.deepEqual(wheel.submit(), { exact:1, misplaced:2, win:false });
  assert.deepEqual(wheel.slots, ['⚓','☾','☠']);
  assert.equal(wheel.tries,1);
});

test('edit any notch, disallow duplicate marks, and solve without resetting the draft', () => {
  const wheel = makeCipherWheel(config);
  assert.equal(wheel.place('☾'), true);
  assert.equal(wheel.place('☾'), false);
  assert.equal(wheel.active,1);
  assert.equal(wheel.place('⚔'), true);
  assert.equal(wheel.place('☠'), true);
  assert.deepEqual(wheel.submit(), {exact:2, misplaced:0, win:false});
  wheel.select(1); wheel.clear();
  assert.equal(wheel.ready,false);
  wheel.place('⚓');
  assert.deepEqual(wheel.submit(), {exact:3, misplaced:0, win:true});
  assert.equal(wheel.tries,1);
});

test('scores reorderings without double-counting and guards against malformed puzzle configurations', () => {
  assert.deepEqual(readCipherGuess(['A','A','C'],['A','B','C']),{exact:2,misplaced:0,win:false});
  assert.throws(() => makeCipherWheel({symbols:['a'],answer:['b']}),/Invalid/);
  assert.throws(() => makeCipherWheel({symbols:['a'],answer:['a','a']}),/Invalid/);
  assert.equal(typeof playMiniGame,'function');
});


test('generic story wheels support four marks and present encoded clues as text', () => {
  const wheel = makeCipherWheel({ symbols:['☀','⚓','▲','☾','✦','♆'], answer:['☀','▲','⚓','☾'] });
  for (const mark of ['☀','▲','⚓','☾']) assert.ok(wheel.place(mark));
  assert.deepEqual(wheel.submit(), {exact:4, misplaced:0, win:true});
  assert.deepEqual(cipherClueLines('<b>Follow the sun.</b><br />Then find the reef.'), ['Follow the sun.','Then find the reef.']);
});
