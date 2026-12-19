import test from 'node:test';
import assert from 'node:assert/strict';
import { MISSIONS, advance, currentStep, stepOk } from '../js/dock/chapters.js';
import { journalClues } from '../js/dock/storyJournal.js';
import { questShardSpot } from '../js/dock/storyMissions.js';

const mission = MISSIONS.find(m => m.id === 'ch7_m4');
test('Ghost Armada routes preserve their step indices and reward while the tower becomes a landing checkpoint', () => {
  for (const [route,index] of [['tide',0],['trail',1]]) {
    const p={cur:mission.id,s:index,flags:{armada_route:route}};
    assert.equal(advance(p).p.s,2);
    const q=advance(p).p;
    assert.equal(currentStep(q).s.at,'poi:lighthouse');
    assert.equal(currentStep(q).s.gallery,true);
    assert.equal(advance(q).p.s,3);
    assert.equal(currentStep(advance(q).p).s.to,'redcoat');
    assert.equal(advance(advance(q).p).mission.id, 'ch7_m4');
    assert.equal(questShardSpot(mission.id), 'qst_ch7_m4');
  }
});
test('the wreck finding is not granted to pre-patch completions or merely seeing the clue', () => {
  const logs = p => journalClues(MISSIONS,p,stepOk).filter(n => n.title === 'THE RED WRECK MARKER');
  assert.deepEqual(logs({cur:mission.id,s:2,flags:{}}),[]);
  assert.deepEqual(logs({done:[mission.id],flags:{}}),[]);
  assert.match(logs({cur:mission.id,s:3,flags:{armada_wreck_note:'gallery'}})[0].text,/signal table/);
  assert.match(logs({cur:mission.id,s:3,flags:{armada_wreck_note:'shore'}})[0].text,/tide copy/);
});
