import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CHAPTERS, MISSIONS, currentStep, advance, nextMission, firstStep, stepOk, restoreVoyage, stageLabel, missionTravelHint } from '../js/dock/chapters.js';
import { COURSES } from '../js/dock/storyCourse.js';
import { GAMES } from '../js/dock/miniGames.js';
import { makeCipherWheel } from '../js/dock/cipherWheel.js';
import { journalClues } from '../js/dock/storyJournal.js';
import { DIG_SPOTS } from '../js/island/digSpots.js';

const lookup = id => MISSIONS.find(m => m.id === id);
const all = MISSIONS.flatMap(m => m.steps);
const choices = all.filter(s => s.type === 'choice');
test('all 64 campaigns complete and every authored objective is reachable', () => {
  assert.equal(MISSIONS.length, 40);
  assert.equal(choices.length, 6);
  const visited = new Set();
  for (let bits = 0; bits < 2 ** choices.length; ++bits) {
    let p = { done: [], flags: {} }, played = 0, chosen = 0, chapters = 0;
    for (const m of MISSIONS) {
      assert.equal(nextMission(p), m);
      p = { ...p, cur: m.id, s: firstStep(m, p) };
      const route = [];
      while (p.cur) {
        const S = currentStep(p);
        assert.ok(S && stepOk(S.s, p));
        const { s } = S;
        visited.add(s);
        route.push(s);
        assert.ok(stageLabel(S, p).startsWith('STEP ' + route.length), m.id);
        const note = journalClues(MISSIONS, p, stepOk).find(n => n.active);
        assert.equal(note?.title, s.clue.title, m.id);
        assert.ok(route.length <= m.steps.length);
        if (s.type === 'choice') {
          assert.equal(s.options.length, 2);
          p.flags[s.flag] = s.options[(bits >> chosen++) & 1].value;
        }
        const result = advance(p);
        if (result.chapterDone) chapters++;
        if (result.missionDone) assert.equal(result.mission.id, m.id);
        p = result.p;
        played++;
      }
      assert.ok(route.length >= 2, m.id);
      assert.ok(route.some(s => ['game','course','event','sink','fight'].includes(s.type)), m.id);
      assert.deepEqual(route, m.steps.filter(s => stepOk(s, p)), m.id);
    }
    assert.equal(played, 117);
    assert.equal(chosen, choices.length);
    assert.equal(chapters, 8);
    assert.equal(nextMission(p), null);
    assert.equal(new Set(p.done).size, MISSIONS.length);
  }
  assert.equal(visited.size, all.length);
});

test('sailing, trading and puzzle routes use real content and never require a wager', () => {
  assert.ok(!all.some(s => s.type === 'wager'));
  assert.ok(all.filter(s => s.type === 'sell').every(s => !!s.when));
  assert.equal(missionTravelHint('course', true), 'board your ship');
  assert.equal(missionTravelHint('course', false), '');
  const courseIds = all.filter(s => s.type === 'course').map(s => s.course);
  assert.deepEqual(courseIds.sort(), Object.keys(COURSES).sort());
  for (const s of all) {
    if (s.type === 'game') assert.ok(GAMES[s.game], s.game);
    if (s.game === 'cipher') {
      const wheel = makeCipherWheel(s);
      for (const mark of s.answer) assert.equal(wheel.place(mark), true);
      assert.equal(wheel.submit().win, true);
    }
    for (const a of [s.at, ...(s.parts || []).map(p => p.at)].flat().filter(a => typeof a === 'string')) {
      if (a.startsWith('^dig')) assert.ok(DIG_SPOTS.some(d => d.active && new RegExp(a).test(d.id)), a);
    }
  }
  assert.equal(new Set(all.filter(s => s.type === 'game').map(s => s.game)).size, 11);
  assert.equal(CHAPTERS.find(c => c.soon)?.n, 9);
});

test('old deliveries, ship counts, timers, choices, lost cargo and closed chapters survive migration', () => {
  const drop = { x: 14, z: -8 };
  for (const [cur, oldIndex, newIndex, type] of [
    ['ch1_m3',0,1,'deliver'], ['ch1_m5',0,1,'fight'], ['ch1_m6',1,2,'deliver'],
    ['ch2_m1',0,2,'sink'], ['ch2_m2',0,2,'seagold'], ['ch2_m3',0,2,'cask'], ['ch2_m4',0,1,'boss'],
    ['ch2_m5',1,2,'deliver'], ['ch3_m1',1,2,'use'], ['ch3_m4',1,2,'event'], ['ch3_m5',1,2,'talk'],
    ['ch4_m4',1,2,'choice'], ['ch5_m3',1,3,'deliver'], ['ch6_m4',1,2,'fight'], ['ch7_m4',3,3,'deliver'],
  ]) {
    const prev = { cur, s:oldIndex, drop, carry:false, since:125, done:['ch1_m1'], flags:{key:'blade'}, kills:1 };
    const v = restoreVoyage(prev);
    assert.equal(v.s,newIndex,cur);
    assert.equal(currentStep(v).s.type,type);
    assert.deepEqual(v.flags,prev.flags);
    assert.deepEqual(v.done,prev.done);
    assert.deepEqual(v.drop,drop);
    assert.equal(v.carry,false);
    assert.equal(v.since,125);
    if (type === 'sink') assert.equal(v.kills,1);
    if (type === 'fight') assert.equal(v.kills,0);
    assert.deepEqual(restoreVoyage(v),v);
  }
  const closing = restoreVoyage({ done:MISSIONS.slice(0,36).map(m=>m.id), close:'ch7' });
  assert.equal(closing.close,'ch7');
  assert.equal(nextMission(closing).id,'ch8_m1');
  assert.equal(restoreVoyage({cur:'ch1_m2',done:['ch1_m2']}).cur,null);
});

test('route labels omit unseen alternatives and only count actual steps', () => {
  const p = { cur:'ch1_m2', s:0, flags:{} };
  assert.equal(stageLabel(currentStep(p),p),'STEP 1');
  p.flags.ruse='watch';
  const r = advance(p).p;
  assert.equal(stageLabel(currentStep(r), r),'STEP 2/3');
  assert.equal(lookup('ch5_m3').steps.at(-1).retryFrom,2);
  assert.equal(lookup('ch5_m3').steps[2].at,'poi:bridge');
});

test('the dock lets story keys through and the service worker includes the course module', () => {
  const read = file => readFileSync(new URL('../'+file,import.meta.url),'utf8');
  const dock = read('js/dock/index.js').split('const onKeyDown = (e) => {')[1];
  const guard = dock.indexOf("classList.contains('mg-on')");
  assert.ok(guard >= 0 && guard < dock.indexOf("isKey('map'"));
  assert.ok(dock.includes("q.kind === 'story_step'"));
  assert.ok(read('sw.js').includes('./js/dock/storyCourse.js'));
});
