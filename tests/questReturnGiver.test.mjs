import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CHAPTERS, MISSIONS, NPCS, nextMission } from '../js/dock/chapters.js';

const story = readFileSync(new URL('../js/dock/storyMissions.js', import.meta.url), 'utf8');
const map = readFileSync(new URL('../js/islandMap.js', import.meta.url), 'utf8');
const dock = readFileSync(new URL('../js/dock/index.js', import.meta.url), 'utf8');

test('after a mission the player must return to the giver (no auto-start)', () => {
  const pass = story.slice(story.indexOf('function missionPassed'), story.indexOf('function readyReturn'));
  assert.ok(!/offerNext\s*\(/.test(pass));
  assert.match(pass, /onOk:\s*\(\)\s*=>\s*readyReturn\(m\)/);
  assert.ok(!/startMission\(nm\)/.test(pass), 'payout card does not start the next mission');
  assert.ok(!/title: E\.title/.test(pass), 'the last mission also returns to close, it does not auto-open the chapter-end card');
  assert.match(story, /st\.ch\.ret\s*=\s*true/);
  assert.match(story, /ret:\s*!!ch\.ret/);
  assert.match(story, /close:\s*CHAPTERS\.some/);
  const save = story.match(/function save\s*\([^)]*\)\s*\{\s*storage\.write\(\{[^}]+\}/)?.[0] ?? '';
  assert.match(save, /ch:\s*st\.ch/, 'return / close persist with the rest of chapter state');
});

test('START QUEST only when talking to the giver, never from the hub menu', () => {
  const hub = story.slice(story.indexOf('function hubCard'), story.indexOf('function questTalk') > 0 ? story.indexOf('function questTick') : story.length);
  // the idle hub branch must not start a mission
  assert.ok(!/ok:\s*'START QUEST',\s*onOk:\s*\(\)\s*=>\s*startMission/.test(hub));
  assert.match(hub, /returnLine\(\)/);
  assert.match(story, /g\.close \? offerClose\(g\) : offerStart\(g\)/);
  assert.match(story, /g && g\.id === c\.id/);
});

test('each chapter has its own reachable start giver, and every close is on the map', () => {
  const start = { 1: 'redcoat', 2: 'goldie', 3: 'mossbeard', 4: 'gill', 5: 'wren', 6: 'redcoat', 7: 'wren', 8: 'wren' };
  const world = new Set(['redcoat', 'ned', 'goldie']);
  const reachable = (id) => world.has(id) || !!(NPCS[id]?.at);
  for (const c of CHAPTERS.filter(c => !c.soon && c.missions)) {
    const g = c.missions[0].giver;
    assert.equal(g, start[c.n], `ch${c.n} starts at ${start[c.n]} (got ${g})`);
    assert.ok(reachable(g), `ch${c.n} start giver ${g} has a map location`);
    assert.ok(c.end?.who && reachable(c.end.who), `ch${c.n} close ${c.end?.who} has a map location`);
  }
  assert.equal(NPCS.wren?.at, 'poi:falls');
  assert.equal(NPCS.wren?.nft, 88);
  // locked chapters stay locked: nextMission after ch1 is still ch2, not ch5
  const after1 = nextMission({ done: CHAPTERS[0].missions.map(m => m.id), cur: null, s: 0 });
  assert.equal(after1?.id, 'ch2_m1');
  assert.equal(after1?.giver, 'goldie');
});

test('Mossbeard remains the pirate contact at the outpost for the jungle chart and the rally', () => {
  const captain=NPCS.mossbeard;
  assert.equal(captain.name,'CAPTAIN MOSSBEARD');
  assert.match(captain.role,/PIRATE/);
  assert.equal(captain.at,'^jungle_mossbeard$');
  const jungle=readFileSync(new URL('../js/island/areas/jungle.js',import.meta.url),'utf8');
  assert.match(jungle,/id: 'jungle_mossbeard', area: 'jungle_ruins'/);
  assert.match(dock,/greetCaptain\?\.\(t\)/);
  const rally=CHAPTERS.find(c=>c.n===6).missions[0];
  assert.ok(rally.steps.some(step=>step.npc===captain.id && step.at===captain.at));
});

test('one bold next-quest minimap icon, drawn on top, clamped to the edge', () => {
  assert.match(dock, /questStart:\s*story\?\.questStart/);
  assert.match(story, /const questStart = \(\) =>/);
  assert.match(map, /function questStartMark/);
  assert.match(map, /function clampMark/);
  // drawn after the player marker so it sits above every other icon
  const markers = map.slice(map.indexOf('markers('), map.indexOf('function draw('));
  const me = markers.lastIndexOf('if (st.me)');
  const qs = markers.lastIndexOf('questStartMark');
  assert.ok(me >= 0 && qs > me, 'quest start icon is drawn after st.me');
  assert.ok(!/if \(st\.contacts\)/.test(markers), 'do not draw a letter for every contact');
  assert.match(markers, /st\.questStart/);
  assert.match(map, /clip/); // radar rim
  assert.match(map, /ctx\.canvas\.width/); // full-map sheet edge
});

test('reward line stays short (no fine print)', () => {
  const line = story.slice(story.indexOf('function rewardLine'), story.indexOf('function rewardLine') + 240);
  assert.ok(line.includes('REWARD') && line.includes('Booty') && line.includes('IDOL SHARD'));
  assert.ok(!/<small>/.test(line) && !/today|daily|sign in|left today/i.test(line));
});
