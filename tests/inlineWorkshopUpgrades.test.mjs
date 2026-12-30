import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {UPGRADES,newRun,maxRun,modeStats} from '../js/upgrades.js';
import {pvpTierCost,pvpBootyUpgradeCost,PVP_BASE_HP,PVP_HULL_MUL} from '../js/config.js';
import {shipProgression} from '../js/shipProgression.js';
import {recipe,partsOwned,partsState,PARTS,supplyBundle} from '../js/shipPartsCatalog.js';
import {upgradeAction,renderWorkshopUpgrades} from '../js/shipWorkshopUpgrades.js';
import vm from 'node:vm';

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

test('Supplies uses the exact current next-tier upgrade price, never fabricates stored parts',()=>{
 for(const u of UPGRADES)for(let tier=1;tier<=u.tiers.length;tier++){
   const cost=pvpBootyUpgradeCost(tier-1);
   const actual=supplyBundle(u.id,tier,cost);
   assert.ok(actual?.length);
   assert.equal(actual.reduce((n,r)=>n+r.qty*r.price,0),cost);
   assert.equal(supplyBundle(u.id,tier,pvpTierCost(tier-1)),null);
   assert.equal(recipe(u.id,tier).reduce((n,r)=>n+r.qty*r.price,0),pvpTierCost(tier-1));
   assert.equal(supplyBundle(u.id,tier,cost+5),null);
 }
 assert.equal(supplyBundle('hull',99,350),null);
 assert.equal(supplyBundle('fake',1,350),null);
 const t=plan(newRun(),1e6).byId.hull;
 assert.match(upgradeAction(t,false,true).label,/Buy supplies & install/);
 assert.equal(upgradeAction(t,false,true).disabled,false);
 assert.equal(upgradeAction({...t,short:1},false,true).disabled,true);
 assert.equal(upgradeAction(t,true,true).disabled,true);
 const dialog=readFileSync(new URL('../js/shipPaintDialog.js',import.meta.url),'utf8');
 assert.match(dialog,/bundles:true/);
 assert.match(dialog,/do not create loose inventory stock/);
 assert.match(dialog,/work\.installUpgrade\(id,expectedLevel\)/);
});


// Minimal structural DOM; runs the actual stock Workshop renderer with its
// unmodified query selectors, not a reimplementation of its bundle display.
class Node{
 constructor(tag){this.tag=tag;this.children=[];this.dataset={};this.style={};this.hidden=false;this.textContent='';this.className='';this.classList={toggle:(k,v)=>{const a=new Set(this.className.split(/\s+/));v?a.add(k):a.delete(k);this.className=[...a].join(' ');}};}
 append(...x){this.children.push(...x);}replaceChildren(...x){this.children=x;}setAttribute(k,v){(this.attrs??={})[k]=v;}focus(){}
 querySelectorAll(sel){
  const simple=(n,s)=>{if(s.startsWith('.'))return n.className.split(/\s+/).includes(s.slice(1));
   const m=/^\[data-([\w-]+)(?:="([^"]+)")?\]$/.exec(s);if(m){const k=m[1].replace(/-([a-z])/g,(_,a)=>a.toUpperCase());return k in n.dataset&&(m[2]===undefined||n.dataset[k]===m[2]);}
   return n.tag===s;};
  const desc=n=>n.children.flatMap(c=>[c,...desc(c)]);
  if(sel.includes(' ')){const [first,second]=sel.split(' ');return desc(this).filter(n=>simple(n,first)).flatMap(n=>desc(n).filter(c=>simple(c,second)));}
  return desc(this).filter(n=>simple(n,sel));
 }
 querySelector(s){return this.querySelectorAll(s)[0]||null;}
}
test('actual berth preview pricing drives every visible bundle and roadmap, 44 next tiers',()=>{
 const source=readFileSync(new URL('../js/shop.js',import.meta.url),'utf8');
 const cost=source.slice(source.indexOf('const PVP ='),source.indexOf('const PVP_HULL ='));
 const preview=source.slice(source.indexOf('export function berthUpgradePreview()'),source.indexOf('// [Emerly] boosts changed')).replace(/^export /,'');
 const context={UPGRADES,pvpBootyUpgradeCost,shipProgression,shipStats:r=>modeStats(r,{base:PVP_BASE_HP,mul:PVP_HULL_MUL,boost:true}),ctx:{game:{mode:'pvp',gold:1e7}},run:newRun()};
 const fn=vm.runInNewContext(cost+preview+'\nberthUpgradePreview',context);
 const old=globalThis.document;globalThis.document={createElement:t=>new Node(t),activeElement:null};
 try{
  let checked=0;
  for(const u of UPGRADES)for(let lv=0;lv<u.tiers.length;lv++){
   context.run=newRun();context.run.levels[u.id]=lv;
   const plan=fn(),root=new Node('div'),header=new Node('div'),grid=new Node('div');header.className='work-upgrade-summary';grid.className='paint-tracks';root.append(header,grid);
   renderWorkshopUpgrades(root,plan,{bundles:true});
   const card=grid.querySelector('[data-work-track="'+u.id+'"]'),sup=card.querySelector('.work-upgrade-supplies'),button=card.querySelector('[data-install-upgrade]');
   assert.equal(sup.hidden,false,u.id+' '+lv);assert.match(button.textContent,/Buy supplies & install/);
   const total=sup.querySelector('.work-upgrade-supply-total');assert.equal(total.children[1].textContent,pvpBootyUpgradeCost(lv).toLocaleString('en-US')+' Booty');
   assert.equal(card.querySelectorAll('.work-upgrade-tier-supplies').length,u.tiers.length);
   assert.match(sup.children.at(-1).textContent,/no loose inventory stock/);
   checked++;
  }
  assert.equal(checked,44);
 }finally{globalThis.document=old;}
});
