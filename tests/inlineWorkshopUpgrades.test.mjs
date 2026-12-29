import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {UPGRADES,newRun,maxRun,modeStats} from '../js/upgrades.js';
import {pvpTierCost,PVP_BASE_HP,PVP_HULL_MUL} from '../js/config.js';
import {shipProgression} from '../js/shipProgression.js';
import {recipe,partsOwned,partsState,PARTS} from '../js/shipPartsCatalog.js';
import {upgradeAction} from '../js/shipWorkshopUpgrades.js';

const plan=(run,gold)=>shipProgression(run,gold,{pvp:true,statsOf:r=>modeStats(r,{base:PVP_BASE_HP,mul:PVP_HULL_MUL,boost:true}),costOf:t=>pvpTierCost(UPGRADES.find(u=>u.tiers.includes(t)).tiers.indexOf(t))});
test('exact material recipe and existing Booty price match for all 44 levels',()=>{
 let count=0;
 for(const u of UPGRADES)for(let i=1;i<=u.tiers.length;i++){
   const items=recipe(u.id,i);
   assert.ok(items.length>0&&items.every(p=>Number.isInteger(p.qty)&&p.qty>0&&PARTS.some(x=>x.sku===p.sku)));
   assert.equal(items.reduce((s,r)=>s+r.qty*r.price,0),pvpTierCost(i-1));count++;
 }
 assert.equal(count,44);
 assert.equal(partsOwned(null,'timber:oak'),null);
 assert.equal(partsOwned(partsState({ok:true,enabled:false}),'timber:oak'),null);
 assert.equal(partsOwned(partsState({ok:true,enabled:true,enrolled:true,stock:{'timber:oak':3}}),'timber:oak'),3);
});
test('install readiness shows affordable, insufficient, locked, complete, and pending correctly',()=>{
 let track=plan(newRun(),75).byId.hull;
 assert.equal(upgradeAction(track).disabled,false);
 assert.match(upgradeAction(track).label,/75/);
 assert.equal(upgradeAction(track,true).disabled,true);
 assert.equal(upgradeAction(plan(newRun(),74).byId.hull).disabled,true);
 assert.match(upgradeAction(plan(newRun(),74).byId.hull).ready,/Need 1 more/);
 assert.match(upgradeAction({...track,blocked:'Cutter'}).ready,/Requires Cutter/);
 assert.equal(upgradeAction({...track,blocked:'Cutter'}).disabled,true);
 assert.ok(plan(maxRun(),1e6).tracks.every(t=>upgradeAction(t).disabled&&upgradeAction(t).label==='Fully upgraded'));
});
test('berth tab has one inline Harbor route while Storm Hunt keeps its shop',()=>{
 const src=f=>readFileSync(new URL('../js/'+f,import.meta.url),'utf8');
 assert.doesNotMatch(src('shipPaintDialog.js'),/data-open-upgrades|work\.upgrades\(/);
 assert.match(src('shipPaintDialog.js'),/renderWorkshopUpgrades/);
 assert.match(src('dock/index.js'),/installBerthUpgrade\(id,expectedLevel,canWork\)/);
 assert.match(src('shop.js'),/if \(PVP\(\)\) \{ islandPointer\(\); return false; \}/);
 assert.match(src('shop.js'),/if \(PVP\(\)&&!inline\) return false/);
 assert.match(src('pvp.js'),/window\.PFP_OPEN_UPGRADES = \(\) => \{ if \(active && where === 'harbor'\) islandPointer\(\); return false; \}/);
 assert.doesNotMatch(src('pvp.js'),/openUpgradesPanel\(\{ island: true \}\)/);
 assert.match(src('shop.js'),/return buy\(id,\{inline:true\}\)/);
 assert.match(src('shop.js'),/run\.levels\[id\]!==expectedLevel/);
});
