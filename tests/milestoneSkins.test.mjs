import test from 'node:test';
import assert from 'node:assert/strict';
import {MILESTONE_SKINS,milestoneSkinView,milestoneEligible} from '../js/milestoneSkins.js';
import {SKIN_ITEMS,ottoSkinStock,goalProgress} from '../js/shopCatalog.js';
import {retailQuote} from '../js/retailRegistry.js';
import {planRetailReceipt} from '../js/retailReceipt.js';
import {retailAction} from '../supabase/functions/retail/retailEdge.mjs';
const base={owner:false,gold:2000000,owned:{skins:['classic']},equipped:{skin:'classic'},stats:{kills:0,bossKills:0,prestige:0}};
const reply=(xp,owned=[])=>({version:1,xp,rows:MILESTONE_SKINS.map(s=>({skin:s.id,level:s.level,xp:s.xp,price:s.price,owned:owned.includes(s.id)}))});
test('seven old ordinary skin prices unchanged; no milestone shown until authoritative capability, all future levels displayed locked',()=>{
 const ids=['blood','seagreen','midnight','admiral','coral','storm','kraken'];
 assert.deepEqual(ids.map(id=>SKIN_ITEMS.find(s=>s.id===id).price),[1000,1600,2400,3000,3600,5000,8000]);
 assert.deepEqual(ottoSkinStock(base).map(s=>s.id),ids);
 const s={...base,milestoneSkins:milestoneSkinView(reply(0)),stats:{...base.stats,accountXp:0}};
 assert.equal(ottoSkinStock(s).length,14);
 for(const m of MILESTONE_SKINS){
   const it=ottoSkinStock(s).find(i=>i.id===m.id);assert.ok(it);assert.equal(goalProgress(it.goal,s.stats).done,false);
   assert.equal(retailQuote('shipwright','skin:'+m.id,1,m.price).unitPrice,m.price);
   assert.equal(milestoneEligible(s,m.id,m.price),false);
 }
 const eligible={...base,milestoneSkins:milestoneSkinView(reply(23475)),stats:{...base.stats,accountXp:23475}};
 assert.equal(milestoneEligible(eligible,'golden',125000),true);assert.equal(milestoneEligible(eligible,'diamond',200000),false);
 const old={...eligible,milestoneSkins:milestoneSkinView(reply(865300,['golden','diamond']))};assert.ok(!ottoSkinStock(old).some(i=>['golden','diamond'].includes(i.id)));
 const bad=reply(865300);bad.rows[0].price=0;assert.equal(milestoneSkinView(bad),null);
});
test('exact positive Booty receipt adds skin only, rejects different price/item/current canonical or retry baseline mismatch',()=>{
 const current={gold:2000000,rev:1,prestige:0,levels:{hull:1},skins:{owned:['classic'],equipped:'classic'}};
 const p={requestId:'10000000-0000-4000-8000-000000000001',op:{op:'skin',skin:'golden',price:125000},before:{gold:current.gold,rev:current.rev,prestige:0,levels:current.levels}};
 const r={ok:true,requestId:p.requestId,op:'skin',skin:'golden',price:125000,gold:1875000,rev:2,currentGold:1875000,currentRev:2,currentLevels:{hull:1},levels:{hull:1},owner:false,retry:false};
 const next=planRetailReceipt(p,r,current);assert.equal(next.gold,1875000);assert.deepEqual(next.skins,{owned:['classic','golden'],equipped:'classic'});
 assert.equal(planRetailReceipt(p,{...r,skin:'diamond'},current),null);assert.equal(planRetailReceipt(p,{...r,price:0},current),null);
 assert.equal(planRetailReceipt(p,{...r,currentGold:1},current),null);assert.equal(planRetailReceipt(p,r,next),null);
});
test('retail edge passes only fixed validated quote, ignores arbitrary level or XP claims',async()=>{
 const pid='dev:'+'a'.repeat(24),calls=[],db={rpc:async(name,args)=>{calls.push([name,args]);return {data:name==='pvp_main'?pid:{ok:true}};}};
 const c={db,sha256:async()=>('a'.repeat(64)),json:(status,data)=>({status,data})};
 const b={action:'order',dk:'x'.repeat(24),requestId:'10000000-0000-4000-8000-000000000001',gold:2000000,rev:1,op:{op:'skin',skin:'golden',price:125000,level:100,xp:99999999}};
 assert.equal((await retailAction(c,b)).status,200);assert.deepEqual(calls.at(-1)[1].p_op,{op:'skin',skin:'golden',price:125000});
 assert.equal((await retailAction(c,{...b,op:{...b.op,skin:'classic'}})).status,400);
});
