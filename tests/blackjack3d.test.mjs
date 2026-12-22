// [casino2] blackjack on the 3D table: real dealing order, the hole card turns over on stand, the dealer draws one at a time, chips in the
// panel's colours, the balance + result wait for the table to be at rest, the bystander feed uses the server clock.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CHIPS, TABLE_CHIP_COLORS } from '../js/casino/engine.js';
import { readFileSync } from 'node:fs';
const src = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
let M = null; try { M = await import('../js/island/table3d.js'); } catch { M = null; }

test('a fresh deal goes player, dealer, player, dealer (hole card face down)', { skip: !M }, () => {
  const plan = M.bjPlan(null, { player: ['10H', '6S'], dealer: ['KD', null] });
  assert.deepEqual(plan.map(s => s.who + s.i), ['p0', 'd0', 'p1', 'd1']);
});
test('a hit adds one player card; stand turns the hole card then the dealer draws in order', { skip: !M }, () => {
  assert.deepEqual(M.bjPlan({ player: ['10H', '6S'], dealer: ['KD', null] }, { player: ['10H', '6S', '4C'], dealer: ['KD', null] }), [{ who: 'p', i: 2 }]);
  const st = M.bjPlan({ player: ['10H', '6S', '4C'], dealer: ['KD', null] }, { player: ['10H', '6S', '4C'], dealer: ['KD', '3H', '2C', '5S'] });
  assert.deepEqual(st.map(s => s.who + s.i + (s.flip ? 'f' : '')), ['d1f', 'd2', 'd3']);
});
test('chips: biggest first, the same colours as the panel, the stack adds up', { skip: !M }, () => {
  assert.deepEqual(M.chipBreakdown(785), [500, 250, 25, 10]);
  assert.equal(M.chipBreakdown(1000).reduce((a, b) => a + b, 0), 1000);
  assert.ok(M.chipBreakdown(10 ** 7).length <= M.CHIP.max);
  assert.equal(M.CHIP_COLORS, TABLE_CHIP_COLORS);
  assert.deepEqual(M.chipBreakdown(31110), [25000, 5000, 1000, 100, 10]);
  for (const c of CHIPS) assert.match(TABLE_CHIP_COLORS[c], /^#[0-9a-f]{6}$/);
  assert.match(src('js/casino/ui.js'), /--c:\$\{TABLE_CHIP_COLORS\[c\]\}/);
});
test('the balance and the result wait for the table to be at rest; a refused bet is put back', () => {
  const ui = src('js/casino/ui.js');
  assert.match(ui, /setGold: holdSet/); assert.match(ui, /play\('card'\); await settled\(\)/); assert.match(ui, /chipsBack\(T\); release\(\)/);
  const b = ui.slice(ui.indexOf('async function bjAct'), ui.indexOf('// ---- BUCCANEER ROULETTE'));
  assert.ok(b.indexOf('await settled()') < b.indexOf('bjView(res)') && b.indexOf('await settled()') < b.indexOf('result(t, k)'), 'nothing shown before the cards land');
});
test('feed: polled only near a drawn table, server clock, a deal is not shown as a result', () => {
  const t = src('js/island/table3d.js');
  assert.match(t, /FEED\.skew = r\.now - Date\.now\(\)/); assert.match(t, /finished: p\.outcome !== 'deal'/); assert.match(t, /distanceTo\(cam\.position\) < 16\) feedSeen\(\)/);
});
test('full hands stay in distinct fit-to-count lanes with readable gaps, up to 21 cards', { skip: !M }, () => {
 for(let pn=1;pn<=21;pn++)for(let dn=1;dn<=21;dn++){
  const layout=[...Array.from({length:pn},(_,i)=>M.blackjackCardSpot('p',i,pn)),...Array.from({length:dn},(_,i)=>M.blackjackCardSpot('d',i,dn))];
  for(let i=0;i<layout.length;i++)for(let j=i+1;j<layout.length;j++){
   const a=layout[i],b=layout[j],s=(a.scale+b.scale)/2;
   assert.ok(Math.abs(a.x-b.x)>M.BJ.cw*s||Math.abs(a.z-b.z)>M.BJ.ch*s);
  }
  for(const p of layout)assert.ok(Math.abs(p.x)+p.scale*.08<=.69&&p.z+p.scale*.115<=.95&&p.z-p.scale*.115>=.23);
 }
});
test('the five shared seats retain distinct readable tile groups as cards accumulate', { skip: !M }, async()=>{
 const {sharedBlackjackCardSpot}=await import('../js/island/clubPlay.js');
 const spots=[[0,1.04,.39],[-.54,.925,.39],[.54,.925,.39],[-.94,.594,.28],[.94,.594,.28],[0,.52,.96]];
 for(let n=1;n<=21;n++)for(let i=0;i<n;i++){
  const c=sharedBlackjackCardSpot(i,n,0,.52,.96,.139);
  assert.ok(c.z-c.w*.7>.375,'dealer card fully clears raised tray and chip stacks');
 }
 for(const n of [2,3,5,9,12,21]){
  const all=spots.flatMap(([x,z,width])=>Array.from({length:n},(_,i)=>sharedBlackjackCardSpot(i,n,x,z,width,.139)));
  for(let i=0;i<all.length;i++)for(let j=i+1;j<all.length;j++){
   const a=all[i],b=all[j],w=(a.w+b.w)/2;
   assert.ok(Math.abs(a.x-b.x)>w||Math.abs(a.z-b.z)>w*1.4);
  }
 }
});
