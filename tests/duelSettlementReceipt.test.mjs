import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
const src=readFileSync(new URL('../js/island/moneyMakers/index.js',import.meta.url),'utf8');
const chunk=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)));
const notice=Function('gfmt',chunk('  function duelSettlementNotice(','  async function settleDuel(')+';return duelSettlementNotice')(String);
test('actual settlement toast never invents nominal pot on terminal/zero/different caller receipt',()=>{
 assert.match(notice({status:'done',you_won:true,credited:3,pot:200},'won'),/\+3$/);
 assert.match(notice({status:'done',you_won:true,credited:0,pot:200},'won'),/WALLET FULL$/);
 assert.doesNotMatch(notice({status:'done',you_won:true,settled:true,pot:200},'won'),/\+|200/);
 assert.match(notice({status:'done',you_won:false,settled:true},'won'),/LOST/);
 assert.match(notice({status:'cancelled',credited:0},'cancel'),/WALLET FULL/);
 assert.doesNotMatch(notice({status:'cancelled',settled:true},'cancel'),/\+|REFUNDED/);
});
test('actual physical result retry sticks to exact duel while pending; no false paid notice before own receipt',async()=>{
 let identity=true,notices=[],calls=[],responses=[{ok:false,status:409,error:'settlement payment pending'},{ok:true,status:'done',you_won:true,credited:3,pot:200}];
 const duel={id:'fixture-duel',status:'live',opp:'Blue',t:0},ctx={directOwnerProof:()=>()=>identity},api={call:async(a,b)=>{calls.push([a,b]);return responses.shift()}};
 const f=Function('gfmt','duel','ctx','api','say','esc','pullBoard',chunk('  function duelSettlementNotice(','  let creditSince')+';return settleDuel')(String,duel,ctx,api,m=>notices.push(m),String,()=>{});
 await f('won');assert.equal(duel.id,'fixture-duel');assert.equal(duel.pendingResult,'won');assert.match(notices[0],/PENDING/);assert.doesNotMatch(notices[0],/WON|\+200/);
 await f(duel.pendingResult);assert.deepEqual(calls[0],calls[1]);assert.equal(duel.id,null);assert.match(notices[1],/\+3$/);
 duel.id='another';duel.settleProof=()=>identity;identity=false;await f('won');assert.equal(calls.length,2);
});
test('actual async ordinary reads never rebase, and out-of-order read cannot rewind credit cursor',async()=>{
 const calls=[],notices=[],rebases=[];const duel={id:null},board={duels:[]};
 const queue=[{ok:true,accountSync:true,last_id:5,credits:[]},{ok:true,accountSync:true,last_id:7,credits:[{id:7,kind:'duel_win',delta:3}]},{ok:true,accountSync:true,last_id:6,credits:[{id:6,kind:'duel_win',delta:0}]},{ok:true,accountSync:true,last_id:7,gold:99999,rev:9,credits:[{id:7,kind:'duel_win',delta:3}]}];
 const api={live:true,call:async(a,b)=>{calls.push([a,b]);return queue.shift()}};
 const f=Function('api','duel','board','pullBoard','say','gfmt','ctx',chunk('  let creditSince','  // Direct receipt recovery')+';return pollDuel')(api,duel,board,async()=>{},m=>notices.push(m),String,{pvp:()=>({serverGold:g=>rebases.push(g)})});
 for(let i=0;i<4;i++)await f();assert.deepEqual(calls.map(c=>c[1].since),[0,5,7,7]);assert.equal(notices.length,1);assert.match(notices[0],/\+3.*SYNCING BALANCE/);assert.deepEqual(rebases,[]);
});
