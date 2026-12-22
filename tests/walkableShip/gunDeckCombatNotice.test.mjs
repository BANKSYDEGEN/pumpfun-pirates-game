import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

// Exercise the actual world adapter's entry guard without booting Harbor.
const file=readFileSync(new URL('../../js/dock/index.js',import.meta.url),'utf8');
const source=file.slice(file.indexOf('  let lastCargoCombatNotice=-Infinity;'),file.indexOf('  const shipSwimHull=createShipSwimHull()'))+';return walkWorld;';
function fixture(){
  const game={t:1},notices=[],wall={t:200};
  const W={x:0,z:0,y:2,body:{air:false}};
  let current='deck',target='holdStairs',baseBlocked=false;
  const deck={route:{plan:{hold:{stairs:{x:0,hx:.5,top:2}}}},at(x,z){return {stage:z>0?target:current}}};
  const D={frame:{y:0,scale:1},surface:{local:(x,z)=>[x,z],deck,blocked:()=>baseBlocked}};
  const world=new Function('world','walker','deckWalk','shoreJump','ropeSwimGuard','game','lastHitT','HULL_COMBAT_LOCK_S','toast','performance',source)(
    {},{w:W},D,null,null,game,0,8,msg=>notices.push(msg),{now:()=>wall.t});
  return {game,wall,notices,D,W,blocked:()=>world.blocked(0,.1,0,0),current:c=>current=c,target:c=>target=c,setBase:v=>baseBlocked=v};
}
test('active combat bars only deck entry, with one message per 1.7 seconds',()=>{
 const f=fixture();assert.equal(f.blocked(),true);assert.equal(f.notices.length,1);
 for(let i=0;i<150;i++)assert.equal(f.blocked(),true);
 f.wall.t+=1699;assert.equal(f.blocked(),true);assert.equal(f.notices.length,1);
 f.wall.t++;assert.equal(f.blocked(),true);assert.deepEqual(f.notices,['HATCH LOCKED DURING COMBAT','HATCH LOCKED DURING COMBAT']);
 f.game.t=8;assert.equal(f.blocked(),false);assert.equal(f.notices.length,2);
 f.setBase(true);assert.equal(f.blocked(),true,'ordinary collisions retained');
});
test('no new combat hint for guests, ordinary deck collision, or ascent',()=>{
 const f=fixture();f.D.visit=true;assert.equal(f.blocked(),true);assert.deepEqual(f.notices,[]);
 f.D.visit=false;f.current('holdStairs');assert.equal(f.blocked(),false);assert.deepEqual(f.notices,[]);
 f.current('deck');f.target('deck');assert.equal(f.blocked(),false);assert.deepEqual(f.notices,[]);
});
