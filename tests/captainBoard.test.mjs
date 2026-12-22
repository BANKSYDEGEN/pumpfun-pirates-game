import test from 'node:test';
import assert from 'node:assert/strict';
import { captainBoard } from '../js/captainBoard.js';
const response = (...board) => ({ok:true, enabled:true, board});
test('lifetime XP ranks preserve server order while level and combat remain separate', () => {
  assert.deepEqual(captainBoard(response(
    {rank:1,name:'Reef',level:21,prestige:1,lifetimeXp:140000,kills:12,deaths:5,kd:2.4},
    {rank:2,name:'Morrow',level:44,lifetimeXp:80000,kills:400,deaths:80,kd:5},
  )), [
    {rank:1,name:'Reef',level:'Lvl 21 · P1',xp:'140,000 XP',kills:'12 kills',kd:'K/D 2.40',deaths:'5'},
    {rank:2,name:'Morrow',level:'Lvl 44',xp:'80,000 XP',kills:'400 kills',kd:'K/D 5.00',deaths:'80'},
  ]);
});
test('missing stats never present as zeros, and empty data is different from offline', () => {
  assert.equal(captainBoard(null), null);
  assert.equal(captainBoard({ok:true,enabled:false,board:[]}), null);
  assert.deepEqual(captainBoard(response()), []);
  assert.deepEqual(captainBoard(response({rank:1,name:'--',lifetimeXp:1000})), [
    {rank:1,name:'--',level:'Lvl —',xp:'1,000 XP',kills:'— kills',kd:'K/D —',deaths:null},
  ]);
  assert.equal(captainBoard(response({rank:0,name:'Bad',lifetimeXp:1},{rank:1,name:'A',lifetimeXp:3},{rank:2,name:'B',lifetimeXp:2}),1).length,1);
});
