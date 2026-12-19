import test from 'node:test';
import assert from 'node:assert/strict';
import { journalClues } from '../js/dock/storyJournal.js';
import { stepOk } from '../js/dock/chapters.js';
const clue = (title, when) => ({clue:{title, text:title}, when});
const missions = [
  {id:'old', chapter:'a', title:'Old', steps:[clue('finished before') ]},
  {id:'first', chapter:'b', title:'First', steps:[clue('witness'), clue('sea route','route=sea'), clue('shore route','route=shore')]},
  {id:'current', chapter:'b', title:'Current', steps:[clue('map'), clue('cargo'), clue('future')]},
  {id:'later', chapter:'b', title:'Later', steps:[clue('spoiler')]},
];
test('journal only exposes reached, matching-branch clues in the current chapter', () => {
  const notes=journalClues(missions,{done:['old','first'],cur:'current',s:1,flags:{route:'sea'}},stepOk);
  assert.deepEqual(notes.map(n=>n.title),['cargo','map','sea route','witness']);
  assert.deepEqual(notes.filter(n=>n.active).map(n=>n.title),['cargo']);
});
test('journal keeps the most recent completed chapter when between missions', () => {
  const notes=journalClues(missions,{done:['old','first'],flags:{route:'shore'}},stepOk,1);
  assert.deepEqual(notes.map(n=>n.title),['shore route']);
  assert.deepEqual(journalClues(missions),[]);
});
