import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {shipProgression} from '../js/shipProgression.js';
import {UPGRADES,modeStats,newRun,maxRun} from '../js/upgrades.js';
import {pvpTierCost,PVP_BASE_HP,PVP_HULL_MUL} from '../js/config.js';
const HULL={base:PVP_BASE_HP,mul:PVP_HULL_MUL,boost:true};
const make=(run,gold,pvp=true)=>shipProgression(run,gold,{
 pvp,statsOf:r=>modeStats(r,pvp?HULL:null),costOf:t=>pvp?pvpTierCost(UPGRADES.find(u=>u.tiers.includes(t)).tiers.indexOf(t)):t.cost
});
test('exact current Harbor prices, sequential requirements and distinct early power gains; no state writes',()=>{
 const run=newRun(),before=structuredClone(run);const p=make(run,74);
 assert.deepEqual(run,before);
 assert.equal(p.cap,44);assert.equal(p.installed,0);assert.equal(p.affordable,0);
 const hull=p.byId.hull;assert.equal(hull.owned,'Stock');assert.equal(hull.nextLabel,'I');assert.equal(hull.cost,75);assert.equal(hull.short,1);
 assert.deepEqual(hull.base.map(x=>x.value),['380 HP','20 s','5%','Sloop','3','Cabin sea chest']);
 assert.deepEqual(hull.next.map(x=>x.value),['560 HP','15.5 s','5.7%','Cutter','4','Cabin sea chest']);
 assert.equal(p.byId.cannons.base[0].value,'95 dmg');assert.equal(p.byId.cannons.next[0].value,'167 dmg');
 assert.equal(p.byId.armor.next[0].value,'31.3%');assert.equal(p.byId.sails.next[0].value,'21.8 kn');
 run.levels.hull=1;const q=make(run,500);
 assert.equal(q.byId.hull.nextLabel,'II');assert.equal(q.byId.hull.cost,540);assert.equal(q.byId.hull.short,40);assert.equal(q.affordable,6);
 assert.deepEqual(q.byId.cannons.steps.map(x=>x.cost),[75,540,930,1500,2360,3750,6030,8610]);
});
test('mixed purchased tiers and full cap preserve their existing owned levels',()=>{
 const run=maxRun();const p=make(run,999999);
 assert.equal(p.installed,44);assert.equal(p.affordable,0);
 for(const t of p.tracks){assert.equal(t.cost,null);assert.equal(t.next,null);assert.equal(t.short,null);assert.equal(t.remaining,0);}
 assert.equal(p.byId.hull.level,6);assert.equal(p.byId.cannons.level,8);
});
test('Storm Hunt retains original separate progression economy and base stats',()=>{
 const p=make(newRun(),25,false);
 assert.equal(p.byId.hull.base[0].value,'100 HP');
 assert.equal(p.byId.hull.base.length,3);assert.equal(p.byId.hull.label,'Survival');assert.equal(p.byId.cannons.base[1].name,'Cannons per side');assert.equal(p.byId.range.base.length,1);
 assert.equal(p.byId.hull.next[0].value,'180 HP');
 assert.equal(p.byId.hull.cost,20);assert.equal(p.byId.cannons.cost,30);assert.equal(p.byId.cannons.short,5);
 assert.deepEqual(p.byId.hull.steps.map(x=>x.cost),[20,25,70,120,180,250]);
});
test('planner consumes the existing pricing/stat functions and shop routes; no change to save/backend implementation',()=>{
 const shop=readFileSync(new URL('../js/shop.js',import.meta.url),'utf8');
 assert.match(shop,/progression=shipProgression\(run,game.gold,\{pvp:PVP\(\),statsOf:shipStats,costOf,storm:!PVP\(\)\}\)/);
 assert.match(shop,/\$\('shop-install'\).onclick=\(\)=>buy\(selectedTrack\)/);
 assert.match(shop,/ctx.game.gold -= cost/);
 assert.match(shop,/if \(PVP\(\) && !opts.island\)/);
 assert.doesNotMatch(shop,/\.rpc\(|\.fetch\(|localStorage\./);
});
