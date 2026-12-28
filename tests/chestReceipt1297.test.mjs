import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fakeDom} from './helpers/fakeDom.mjs';
fakeDom();
const {receiptItems,receiptHasReward,rewardNames,chestRewardMarkup}=await import('../js/dock/chestReveal.js');
const {createRuinClaims,default:jungle}=await import('../js/island/areas/jungle.js');

test('item-only chest reveals the quantities on confirmed receipt, never zero Booty',()=>{
 const r={ok:true,gold:0,holder:true,tier:'rare',items:[{item:'val:gold_bar',qty:2},{item:'val:ruby',qty:1}],loot:{item:'hat:bicorne',dup:false}};
 assert.equal(receiptHasReward(r),true);
 assert.deepEqual(rewardNames(r),['Gold Bar × 2','Ruby']);
 assert.match(chestRewardMarkup(r),/Gold Bar × 2 · Ruby/);
 assert.match(chestRewardMarkup(r),/Added to inventory/);
 assert.doesNotMatch(chestRewardMarkup(r),/\+0 Booty/);
 assert.match(chestRewardMarkup({...r,gold:600,items:[]}),/\+600 Booty/);
});
test('empty/malformed receipt never opens or advertises invented contents; cosmetic-only legacy grants remain compatible',()=>{
 const r={ok:true,gold:0,items:[{item:'val:ruby',qty:0},{item:'val:diamond',qty:-2},{item:'val:silver_ring',qty:'1'},{qty:2}]};
 assert.deepEqual(receiptItems(r),[]);
 assert.equal(receiptHasReward(r),false);
 assert.equal(receiptHasReward({...r,loot:{item:'hat:bicorne',dup:true}}),false);
 assert.equal(receiptHasReward({...r,loot:{item:'hat:bicorne',dup:false}}),true);
 assert.equal(receiptHasReward({ok:false,items:[{item:'val:ruby',qty:1}]}),false);
 assert.match(chestRewardMarkup({ok:true,items:[{item:'<img onerror=alert(1)>',qty:1}]}),/&lt;img/);
});

test('ruin receipt refuses retries while pending; offline refusal does not consume chest',()=>{
 let day='2026-12-28',captain='A';const c=createRuinClaims(()=>day);
 const q=c.request('j_moss');const owner=captain;q.start(()=>captain===owner);
 assert.equal(c.status('j_moss'),'pending');assert.equal(c.request('j_moss'),null);
 assert.equal(q.finish(null),null);assert.equal(c.status('j_moss'),null);
 const q2=c.request('j_moss');q2.start(()=>captain===owner);
 assert.equal(q2.finish({ok:true,item:'val:ruby'}),'collected');assert.equal(c.status('j_moss'),'collected');
 assert.equal(c.request('j_moss'),null);
 day='2026-12-29';assert.equal(c.status('j_moss'),null);
});
test('invalid item and stale account cannot mark daily chest, found-today is not an empty chest',()=>{
 let cap='A';const c=createRuinClaims(()=> '2026-12-28');
 const a=c.request('j_ledge');a.start(()=>cap==='A');cap='B';
 const b=c.request('j_ledge');b.start(()=>cap==='B');
 assert.equal(a.finish({ok:true,item:'val:ruby'}),null);assert.equal(c.status('j_ledge'),'pending');
 assert.equal(b.finish({ok:true,item:'unknown'}),null);assert.equal(c.status('j_ledge'),null);
 const again=c.request('j_ledge');again.start(()=>cap==='B');assert.equal(again.finish({ok:false,why:'found today'}),'recovered');
 assert.equal(c.status('j_ledge'),'recovered');cap='C';assert.equal(c.status('j_ledge'),null);
});
test('no inventory listener leaves chest retryable, legacy global pre-mark never boxes out another captain',()=>{
 const q={id:'j_idol'};
 globalThis.window={dispatchEvent(){}};
 assert.match(jungle.activate(q,3,null,null),/UNAVAILABLE/);
 assert.equal(jungle.label(q),null);
 let req,cap='A';globalThis.window={dispatchEvent(e){req=e.detail;req.start(()=>cap==='A');}};
 assert.equal(jungle.activate(q,3,null,null),'CHECKING TREASURE…');
 assert.match(jungle.label(q),/RECOVERING/);
 assert.equal(req.done({ok:true,item:'val:gold_bar'}),'collected');
 assert.match(jungle.label(q),/RECOVERED TODAY/);
 cap='B';
 assert.equal(jungle.label(q),null);
});
test('actual inventory event handler only shows loot from verified captain and returned receipt',async()=>{
 const src=readFileSync(new URL('../js/inventory/ui.js',import.meta.url),'utf8');
 const block=src.slice(src.indexOf("  window.addEventListener('pfp-ruin'"),src.indexOf("  window.addEventListener('pfp-idol'"));
 let handler,finish,owner='A',refreshes=0,notes=[],loot=[];
 const init=Function('window','receiptIsCurrent','pvp','refresh','lootOf','toast',block);
 init({addEventListener(n,f){handler=f}},()=>{const c=owner;return ()=>owner===c;},()=>({inv:{call:()=>new Promise(r=>finish=r)}}),()=>refreshes++,k=>loot.push(k),m=>notes.push(m));
 const claims=createRuinClaims(()=> '2026-12-28');
 const request=()=>({detail:{spot:'j_moss',...(()=>{const q=claims.request('j_moss');return {start:q.start,done:q.finish}})()}});
 const p=handler(request());owner='B';finish({ok:true,item:'val:ruby'});await p;
 assert.equal(refreshes,0);assert.deepEqual(loot,[]);assert.equal(claims.status('j_moss'),null);
 const pending=handler(request());finish({ok:false,why:'refused'});await pending;
 assert.equal(claims.status('j_moss'),null);assert.match(notes.at(-1),/NOT RECOVERED/);
 const success=handler(request());finish({ok:true,item:'val:ruby'});await success;
 assert.equal(refreshes,1);assert.deepEqual(loot,['val:ruby']);
 assert.equal(claims.status('j_moss'),'collected');
});
