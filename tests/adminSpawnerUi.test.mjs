import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {giveCatalog,spawnCatalog,maxKeyOf,mapExclusive,spawnQuantity,filterSpawnCatalog} from '../js/adminSpawn.js';
const catalog=spawnCatalog();
test('catalog has unique validated items and exact named relic weapon exclusions',()=>{
 assert.equal(new Set(catalog.map(c=>c.key)).size,catalog.length);
 const locked=catalog.filter(c=>c.locked);
 assert.equal(locked.length,24);
 for(const c of locked){assert.ok(mapExclusive(c.key));assert.equal(maxKeyOf(c.key),null);}
 assert.equal(giveCatalog().filter(c=>c.locked).length,8);
 assert.equal(mapExclusive('wpn:musket:navy:legendary:20'),false);
 assert.equal(mapExclusive('wpn:musket:relic_navy:legendary:20'),true);
 assert.equal(maxKeyOf('wpn:musket:relic_navy:legendary'),null);
 assert.equal(maxKeyOf('wpn:sword:bone:rare'),'wpn:sword:bone:epic');
 assert.equal(maxKeyOf('wpn:sword:cutlass:epic'),null);
 assert.equal(maxKeyOf('wpn:musket:navy:common'),'wpn:musket:navy:legendary:20');
});
test('filter supports multi-token display names and exact rarity/group criteria',()=>{
 assert.deepEqual(filterSpawnCatalog(catalog,{query:' Navy LV 20 '}).map(c=>c.key),['wpn:musket:navy:legendary:20','wpn:musket:relic_navy:legendary:20']);
 assert.equal(filterSpawnCatalog(catalog,{group:'Swords',rarity:'legendary'}).length,4);
 assert.equal(filterSpawnCatalog(catalog,{query:'map exclusive'}).length,24);
 assert.equal(filterSpawnCatalog(catalog,{query:'gold bar',group:'Fish'}).length,0);
 assert.equal(filterSpawnCatalog(catalog,{query:'gold bar'}).length,1);
 assert.equal(filterSpawnCatalog(catalog,{query:'  '}).length,catalog.length);
});
test('quantity bounds: weapons one; stackable item one to 99',()=>{
 for(const n of [0,-1,'',NaN,undefined])assert.equal(spawnQuantity('val:gold_bar',n),1);
 assert.equal(spawnQuantity('val:gold_bar',10.8),10);
 assert.equal(spawnQuantity('val:gold_bar',9999),99);
 assert.equal(spawnQuantity('wpn:musket:navy:common',99),1);
});
test('self and target grants reject map-exclusive swords before the owner API call',()=>{
 const src=readFileSync(new URL('../js/adminMenu.js',import.meta.url),'utf8');
 for(const fn of ['spawnMe','give']){
  const body=src.slice(src.indexOf('async function '+fn+'('));
  assert.ok(body.indexOf('mapExclusive(item)') < body.indexOf("call('admin_pocket_give'"));
 }
 assert.match(src,/st\.spawnBusy=true;paintSpawn\(\)/);
 assert.match(src,/itemIconHtml\(itemInfo\(o\.key\)\|\|o,'❔',o\.key\)/);
});
