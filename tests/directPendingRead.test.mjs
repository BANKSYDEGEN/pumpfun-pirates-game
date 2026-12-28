import test from 'node:test';import assert from 'node:assert/strict';import {createMMApi} from '../js/island/moneyMakers/api.js';
test('only active direct pending receipt suppresses unrelated canonical island state read',async()=>{
 let pending=true;const game={gold:500},p={inv:{call:async()=>({ok:true,gold:600,rev:8})},serverGold:g=>{game.gold=g}};
 const api=createMMApi({pvp:()=>p,game,suppressPendingRead:()=>pending});await api.refresh();assert.equal(game.gold,500);
 pending=false;await api.refresh();assert.equal(game.gold,600);
});
