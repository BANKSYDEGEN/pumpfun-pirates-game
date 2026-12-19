import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const BA=await import('../js/island/battleAreas.js');
const CO=await import('../js/island/coast.js');
const SZ=await import('../js/island/safeZones.js');
const {openHitOk}=await import('../js/onfoot/stances.js');
const read=name=>readFileSync(new URL('../js/'+name,import.meta.url),'utf8');
const battle=read('onfoot/battle.js');
const ctr=CO.t2w(...BA.ARENA_CENTER), foe=CO.t2w(BA.ARENA_CENTER[0]+5,BA.ARENA_CENTER[1]);
const stands=CO.t2w(82,-136);
const toH=(p)=>{const [x,z]=CO.toHarbor(...p);return {x,z};};

test('casual Coliseum may draw on its authored floor; prize, story and old Sword Pit remain swords-only',()=>{
  const a=battle.indexOf('  const swordOnlyArena ='),b=battle.indexOf('  const arenaHint',a);
  const make=new Function('Z_PIT','BA','toTown','inColiDirt','layout','globalThis','prizeFightActive','me',battle.slice(a,b)+'return swordOnlyArena');
  const inputs=[1,BA,(...p)=>CO.w2t(...CO.fromHarbor(...p)),SZ.inColiDirt,{harborToFoot:CO.fromHarbor}];
  const ordinary=make(...inputs,{},()=>false,{arena:1});
  assert.equal(ordinary(toH(ctr)),false);
  assert.equal(ordinary(toH(stands)),true);
  assert.equal(ordinary(toH(ctr),2),false);
  assert.equal(make(...inputs,{PFP_STORY_PIT:()=>true},()=>false,{arena:1})(toH(ctr)),true);
  assert.equal(make(...inputs,{},()=>true,{arena:1})(toH(ctr)),true);
  assert.equal(make(1,{...BA,COLISEUM_ON:false},...inputs.slice(2),{},()=>false,{arena:1})(toH(ctr)),true);
});

test('existing bidirectional combat and sanctuary rules still govern both weapon types',()=>{
  assert.ok(openHitOk(ctr,foe));
  assert.ok(openHitOk(foe,ctr));
  assert.ok(!openHitOk(ctr,stands));
  assert.ok(!openHitOk(stands,foe));
  assert.ok(!openHitOk(ctr,foe,{state:{_isleSafeOut:1},now:2}));
  assert.ok(!openHitOk(ctr,foe,{inHouse:true}));
  assert.match(battle,/canHitPeer = .*isMate\(id, r\).*me\.pvpOk && victimOpen\(p\)/);
  assert.match(battle,/peerReach\(ba\[0\]\).*victimOpen\(p\)/);
  assert.match(battle,/delta > 0 && ok && !isMate\(m\.i, r\)/);
});

test('prize-fight status is read-only wiring and queuing an attack after a fight goes live is refused',()=>{
  assert.match(read('dock/index.js'),/prizeFightActive: \(\) => mm\?\.prizeFightActive\?\.\(\)/);
  assert.match(read('island/moneyMakers/index.js'),/prizeFightActive: \(\) => !!duel\.id && duel\.status === 'live'/);
  assert.match(battle,/me\.zone === Z_RANGE && swordOnlyArena\(W, zoneAt\(W\.x, W\.z\)\).*return false/);
  assert.match(battle,/me\.stance === Z_RANGE && swordOnlyArena\(W\)/);
});
