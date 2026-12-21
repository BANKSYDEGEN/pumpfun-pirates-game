import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createAutoScuba,scubaOutfitWanted} from '../js/dock/autoScuba.js';
import {confirmedScubaOwned,confirmedScuba,adoptCollection,COLLECTION_ROWS} from '../js/collectionAuthority.js';
const sync=()=>new Promise(r=>setImmediate(r));
const sample={eligible:true,owned:true,equipped:false};
test('auto equip once for a confirmed owner, never purchases/unequips and backs off retries',async()=>{
 let t=0,calls=0,finish;
 const a=createAutoScuba({equip:()=>{calls++;return new Promise(r=>finish=r)},now:()=>t});
 a.step({...sample,owned:false});a.step({...sample,eligible:false});await sync();assert.equal(calls,0);
 for(let i=0;i<400;i++)a.step(sample);await sync();assert.equal(calls,1);
 t=12000;a.step(sample);assert.equal(calls,1);finish();await sync();
 a.step({...sample,equipped:true});await sync();assert.equal(calls,1);
 a.step(sample);await sync();assert.equal(calls,2);finish();await sync();
 t=12001;a.step(sample);await sync();assert.equal(calls,2);
});
test('only a genuine advertised owned SKU passes; equip is separate from ownership',()=>{
 const c={version:1,equip:true,items:COLLECTION_ROWS.map(r=>({key:r.canonical,price:3500,crew:!!r.crewSlot})),equipped:{outfit:'shirtless',hat:'none',trim:'none',scuba:'none',crewoutfit:'tank',crewhat:'bandana',crewtrim:'none'}};
 adoptCollection(c,[]);assert.equal(confirmedScubaOwned(),false);assert.equal(confirmedScuba(),false);
 adoptCollection(c,['gear:scuba:scuba_kit']);assert.equal(confirmedScubaOwned(),true);assert.equal(confirmedScuba(),false);
 c.equipped.scuba='scuba_kit';adoptCollection(c,['gear:scuba:scuba_kit']);assert.equal(confirmedScuba(),true);
 adoptCollection(null);assert.equal(confirmedScubaOwned(),false);assert.equal(confirmedScuba(),false);
});
test('kit shows in surface, dive, wading and salvage only, never boat/deck/house/dry or without confirmed equipped',()=>{
 const base={eligible:true,onFoot:true,owned:true,equipped:true};
 for(const w of [{free:true},{swim:true},{wade:.24},{salvage:true}])assert(scubaOutfitWanted({...base,...w}));
 for(const w of [{},{wade:.15},{swim:true,aboard:true},{free:true,indoor:true},{free:true,onFoot:false},{swim:true,owned:false},{swim:true,equipped:false},{swim:true,eligible:false}])assert(!scubaOutfitWanted({...base,...w}));
});
test('crew shares a visual outfit without crew ownership slots or altered oxygen authority',()=>{
 const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
 assert.match(read('js/dock/index.js'),/pirate\.setScubaOutfit\(scubaLook\);crewF\?\.setScubaOutfit\(scubaLook\)/);
 assert.match(read('js/onfoot/followers.js'),/for\(const c of crew\)c\.p\.setScubaOutfit\(on\)/);
 assert.match(read('js/onfoot/net.js'),/p.crew\?\.setScubaOutfit\(peerScuba\)/);
 assert.match(read('js/dock/scubaOxygen.js'),/Oxygen is a server receipt/);
 assert.match(read('js/islandShop.js'),/AUTO WORN IN WATER/);
 assert.match(read('js/onfoot/scubaKit.js'),/if\(p.scubaSubmerged\)air.update/);
});
test('swimming shark hits use a local guarded hazard and never the PvP KO/loot path',()=>{
 const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
 const dock=read('js/dock/index.js'), battle=read('js/onfoot/battle.js'), main=read('js/main.js');
 assert.match(dock,/zone\.inside\(x,z\)\|\|insideSafeZoneH\(x,z\)/);
 assert.match(dock,/canoe\?\.mode==='canoe'.*battle.me.down/);
 assert.match(dock,/layout\.FM\.WATER_KIND.k!=='sea'/);
 assert.match(dock,/const sharkHit=\(n\)=>!!getSharkTarget\(\)&&battle.takeSharkHit\(n\)/);
 const method=battle.slice(battle.indexOf('function takeSharkHit('),battle.indexOf('function takeHit('));
 assert.match(method,/ADM\.god.*me.guard>0.*victimOpen/);
 assert.match(method,/applyFootDamage\(n\)/);
 assert.match(method,/respawnOnShip\?\.\(\)/);
 assert.doesNotMatch(method,/lootBags|\bkd\?\.|pfp-foot-ko|pfp-pvp-down/);
 assert.match(main,/wildlifeView.sharkTarget=dock\?\.getSharkTarget/);
});
