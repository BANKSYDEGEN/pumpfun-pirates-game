import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
const source=path=>readFileSync(new URL('../js/'+path,import.meta.url),'utf8');
const save=source('pvpSave.js'),pvp=source('pvp.js'),ui=source('inventory/ui.js');
const until=(s,a,b)=>s.slice(s.indexOf(a),s.indexOf(b,s.indexOf(a)));
const unpack=until(pvp,'  const inv = { async call','  ensurePulse(');
test('inventory owner sale keeps both receipt and settlement on the original session',async()=>{
 let owner='A',invPot,updates=0,saves=0,rounded=[],calls=[];
 const game={gold:500};
 const captureInventoryOwner=()=>{const before=owner;return ()=>before===owner;};
 const invApi=async(action)=>{
  calls.push([owner,action]);
  if(action==='inv_pot')return new Promise(r=>{invPot=r;});
  return {ok:true,owner:true,gold:12,balance:517,rev:4};
 };
 const inv=Function('captureInventoryOwner','invApi','shopCache','game','save','K','sfx','serverGold',
  unpack+'return inv;')(captureInventoryOwner,invApi,()=>({}),game,()=>saves++,{updateHud:()=>updates++},{coin:()=>{}},(...a)=>rounded.push(a));
 const result=inv.call('inv_sell',{});
 await Promise.resolve();await Promise.resolve();
 owner='B';invPot({ok:true,gold:17});
 assert.deepEqual(await result,{ok:false,error:'identity_changed'});
 assert.equal(game.gold,500);assert.equal(saves,0);assert.equal(updates,0);assert.deepEqual(rounded,[]);
 assert.deepEqual(calls,[['A','inv_sell'],['A','inv_pot']]);
 const retained=inv.call('inv_sell',{});
 await Promise.resolve();await Promise.resolve();invPot({ok:true,gold:17});
 assert.equal((await retained).gold_landed,17);
 assert.equal(game.gold,517);assert.equal(saves,1);assert.equal(updates,1);
});
test('stale requests are checked after admission and before auto prestige or quest echoes',()=>{
 assert.match(save,/await ownerReady;\s*if\(!same\(\)\)return stale;\s*const s = session/);
 const generic=until(save,'async function api(action','// [join-queue]');
 assert.ok(generic.indexOf('opts.receiptCurrent()')<generic.indexOf('notePrestige(j.prestige)'));
 assert.match(save,/\{receiptCurrent:same\}/);
 assert.match(ui,/call\('parrot_treat'[^]*?if\(!same\(\)\)return;[^]*?serverGold/);
 assert.match(ui,/call\('inv_find'[^]*?if\(!same\(\)\)return;[^]*?pfp-find-done/);
 assert.match(ui,/call\('inv_idol_forge'[^]*?if\(!same\(\)\)return;[^]*?pfp-idol-done/);
});
