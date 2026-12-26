import test from 'node:test';
import assert from 'node:assert/strict';
import {pvpBootyUpgradeCost,pvpTierCost,harborGold,harborGoldRange,PVP_BASE_HP,PVP_HULL_MUL} from '../js/config.js';
import {UPGRADES,newRun,modeStats} from '../js/upgrades.js';
import {shipProgression} from '../js/shipProgression.js';
import {recipe} from '../js/shipPartsCatalog.js';
import {upgradeAction} from '../js/shipWorkshopUpgrades.js';
const index=new Map(UPGRADES.flatMap(u=>u.tiers.map((t,i)=>[t,i])));
const plan=(gold,run=newRun())=>shipProgression(run,gold,{pvp:true,statsOf:r=>modeStats(r,{base:PVP_BASE_HP,mul:PVP_HULL_MUL,boost:true}),costOf:t=>pvpBootyUpgradeCost(index.get(t))});
test('temporary Booty curve more than triples first tier and raises later tiers 50%, old value and material costs unchanged',()=>{
 assert.deepEqual(Array.from({length:8},(_,i)=>pvpBootyUpgradeCost(i)),[350,810,1400,2250,3540,5630,9050,12920]);
 assert.deepEqual(Array.from({length:8},(_,i)=>pvpTierCost(i)),[75,540,930,1500,2360,3750,6030,8610]);
 assert.equal(pvpBootyUpgradeCost(0)/harborGold(0),7);
 assert.ok(pvpBootyUpgradeCost(0)>harborGoldRange(0)[1]*3);
 for(const u of UPGRADES)for(let i=0;i<u.tiers.length;i++)assert.equal(recipe(u.id,i+1).reduce((sum,r)=>sum+r.price*r.qty,0),pvpTierCost(i));
});
test('all seven berth tracks show the new cost and correct affordability, with existing progression unchanged',()=>{
 for(const t of plan(349).tracks){assert.equal(t.cost,350);assert.equal(t.short,1);assert.equal(upgradeAction(t).disabled,true)}
 for(const t of plan(350).tracks){assert.equal(t.cost,350);assert.equal(upgradeAction(t).disabled,false);assert.match(upgradeAction(t).label,/350/)}
 const run=newRun();run.levels.hull=1;const q=plan(810,run);assert.equal(q.byId.hull.cost,810);assert.equal(q.byId.hull.level,1);assert.equal(q.byId.hull.short,0);assert.equal(q.byId.armor.level,0);
});
