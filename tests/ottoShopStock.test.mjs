import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {SKIN_ITEMS,VENDORS,ottoSkinStock} from '../js/shopCatalog.js';
const base={owner:false,gold:100,owned:{skins:['classic']},equipped:{skin:'classic'},stats:{kills:0,bossKills:0,prestige:0}};
const stock=s=>ottoSkinStock(s).map(i=>i.id);
test('new captain sees seven paid unowned skins, even when currently short of Booty',()=>{
 assert.deepEqual(stock(base),['blood','seagreen','midnight','admiral','coral','storm','kraken']);
});
test('earned prestige skins never appear for sale and already-owned skins vanish',()=>{
 const s={...base,stats:{kills:200,bossKills:100,prestige:7},owned:{skins:['classic','blood','golden','diamond','ghost']},equipped:{skin:'seagreen'}};
 assert.deepEqual(stock(s),['midnight','admiral','coral','storm','kraken','commodore','flaming']);
 assert.equal(SKIN_ITEMS.filter(i=>i.grant==='prestige').length,7);
});
test('kill-gated paid skins appear only once qualified; owner inventory is all accessible in workshop not Otto',()=>{
 assert.deepEqual(stock({...base,stats:{kills:99,bossKills:99}}),stock(base));
 assert.deepEqual(stock({...base,stats:{kills:100,bossKills:100}}).slice(-2),['commodore','ghost']);
 assert.deepEqual(stock({...base,owner:true}),[]);
 assert.deepEqual(ottoSkinStock(null),[]);assert.deepEqual(ottoSkinStock({owned:{}}),[]);
});
test('Otto has only the skins tab and the existing workshop list uses entitlement',()=>{
 assert.deepEqual(VENDORS.shipwright.tabs,['skins']);assert.equal(VENDORS.shipwright.upgrades,undefined);
 const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
 const island=read('js/islandShop.js');assert.match(island,/ottoSkins\(\)\?ottoSkinStock\(state\)/);
 assert.match(island,/previewCards\(grid, items\.map/);
 assert.match(island,/owned and earned skins are in your berth workshop/i);
 assert.match(read('js/dock/skinPicker.js'),/filter\(s => canUse\(s.id\)\)/);
 assert.match(read('js/pvp.js'),/profile\.skins\.owned = \[\.\.\.new Set\(\[\.\.\.profile\.skins\.owned, key\]\)\]/);
});
