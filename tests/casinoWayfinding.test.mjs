import test from 'node:test';
import assert from 'node:assert/strict';
import {casinoWayfindingLayout} from '../js/island/casino.js';
import {CASINO_HALL,CASINO_TABLES,CASINO_WING_TABLES} from '../js/island/casinoData.js';

test('casino inlays point toward the right table at all 16 existing interaction spots',()=>{
 const all=[...CASINO_TABLES,...CASINO_WING_TABLES], list=casinoWayfindingLayout(true);
 assert.equal(list.length,16);
 assert.deepEqual(casinoWayfindingLayout(false),list.slice(0,CASINO_TABLES.length));
 for(const [i,t] of all.entries()){
  const p=list[i];
  assert.equal(p.id,t.id);
  assert.equal(p.game,t.game);
  assert.ok(Math.abs(p.x+CASINO_HALL.lz-t.e.lz)<1e-6);
  assert.ok(Math.abs(CASINO_HALL.lx-p.z-t.e.lx)<1e-6);
  assert.equal(p.tableSide,Math.sign(t.at.lz-t.e.lz));
  assert.ok(Math.hypot(p.width,p.depth)/2<=t.r, 'inlay is wholly inside the interaction range');
  if(p.game==='slots')assert.ok(p.width<1.3,'shared slot rows leave space between signs');
  assert.ok(Math.abs(p.x)-p.depth/2>2.2,'central path stays visually clear');
 }
});
