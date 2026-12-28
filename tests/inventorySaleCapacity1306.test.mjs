import fs from 'node:fs';import test from 'node:test';import assert from 'node:assert/strict';
const source=p=>fs.readFileSync(new URL(p,import.meta.url),'utf8');
const save=source('../js/pvpSave.js'),pvp=source('../js/pvp.js'),ui=source('../js/inventory/ui.js');
const extract=(s,a,b)=>s.slice(s.indexOf(a),b?s.indexOf(b,s.indexOf(a)):undefined);
const invApiCore=extract(save,'export async function invApi(').replace('export async function','async function');
const invCore=extract(pvp,'  const inv = { async call','  ensurePulse(');
const uiCore=extract(ui,'  const WHY =','  // [inv-arrange] drag: mouse');
function fixture(receipt){
 const metrics={saves:0,updates:0,coins:0,commits:0,resets:0,refreshes:0,toasts:[]},game={gold:9999990};let serverGold=[];
 const api=async(action,body)=>{assert.equal(body.mirror,true);if(receipt.status!==200)throw Object.assign(Error(receipt.body.error),{status:receipt.status,body:receipt.body});return structuredClone(receipt.body)};
 const invApi=Function('PVP_FN_URL','captureInventoryOwner','ownerReady','session','acct','deviceKey','api',invApiCore+';return invApi;')('local',()=>()=>true,Promise.resolve(),()=>null,()=>({owner:false}),()=> 'fixture',api);
 const inv=Function('captureInventoryOwner','invApi','shopCache','game','save','K','sfx','serverGold',invCore+'return inv;')(()=>()=>true,invApi,()=>({}),game,()=>metrics.saves++,{updateHud:()=>metrics.updates++},{coin:()=>metrics.coins++},(...a)=>serverGold.push(a));
 const run=Function('MARKET','formatGoldAmount','canAct','receiptIsCurrent','showStatus','pvp','toast','refresh','trade','resetAction','treasure','let busy=false;'+uiCore+'return run;')({minPrice:10,maxPrice:1000000,maxActive:6},String,()=>true,()=>()=>true,()=>{},()=>({inv}),(t)=>metrics.toasts.push(t),async()=>metrics.refreshes++,{committed:()=>metrics.commits++},()=>metrics.resets++,null);
 return {run,inv,metrics,game,serverGold};
}
test('actual invApi, game inventory and patched rendered UI logic show precise cap refusal, no item success or local debit',async()=>{
 const f=fixture({status:409,body:{error:'balance cap'}});
 assert.equal(await f.run('inv_sell',{item:'val:gold_bar',qty:1,shop:'antiques'},'SOLD'),false);
 assert.deepEqual(f.metrics,{saves:0,updates:0,coins:0,commits:0,resets:0,refreshes:0,toasts:['BOOTY LIMIT · ITEM KEPT']});
 assert.equal(f.game.gold,9999990);assert.deepEqual(f.serverGold,[]);
});
test('missing save refusal is visible; existing zero pot response makes no local claim or false payout',async()=>{
 const missing=fixture({status:409,body:{error:'save unavailable'}});assert.equal(await missing.run('inv_sell',{},'SOLD'),false);assert.deepEqual(missing.metrics.toasts,['SAVE UNAVAILABLE · ITEM KEPT']);
 const pot=fixture({status:200,body:{ok:true,gold:0}});assert.equal((await pot.inv.call('inv_pot')).gold_landed,0);assert.equal(pot.game.gold,9999990);assert.equal(pot.metrics.saves,0);assert.equal(pot.metrics.coins,0);
});
test('partial pot actual amount and normal sale original success still land exactly once',async()=>{
 const p=fixture({status:200,body:{ok:true,gold:10}});assert.equal((await p.inv.call('inv_pot')).gold_landed,10);assert.equal(p.game.gold,10000000);assert.equal(p.metrics.saves,1);
 const q=fixture({status:200,body:{ok:true,owner:false,gold:900,balance:10000000,rev:4}});assert.equal(await q.run('inv_sell',{},'SOLD'),true);assert.equal(q.metrics.commits,1);assert.equal(q.metrics.resets,1);assert.deepEqual(q.metrics.toasts,['SOLD']);assert.deepEqual(q.serverGold,[[10000000,{rev:4,owner:false}]]);
});
