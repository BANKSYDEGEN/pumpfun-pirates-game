import test from 'node:test';
import assert from 'node:assert/strict';
import {itemInfo,isMapExclusiveRelic,muskKeyAt} from '../js/inventory/catalog.js';
import {itemGuide} from '../js/inventory/itemGuide.js';
import {itemCard} from '../js/inventory/packPanel.js';
import {MUSKETS} from '../js/legendary/firearms.js';
import {LEGENDS} from '../js/legendary/collection.js';
import {itemImg} from '../js/inventory/itemArt.js';
import {collectionRows} from '../js/inventory/ui.js';
const card=(key,options={})=>itemCard({s:{key,qty:1,tradeable:1,info:itemInfo(key)},n:1,art:'',flags:{musket_levels:true},all:[],...options});
test('all eight treasure-only relics retain exact readable inventory names, art and discovery hints',()=>{
 for(const design of [...LEGENDS,...MUSKETS]){
  const key=design.key, info=itemInfo(key), html=card(key);
  assert.ok(isMapExclusiveRelic(key));
  assert.ok(html.includes(design.name));
  assert.equal(itemImg(key,info),design.art);
  assert.match(itemGuide({key,info}).tip,/legendary chart/);
 }
 for(const {base,name} of MUSKETS){
  const key=muskKeyAt(base,20);
  assert.ok(card(key).includes(name));assert.ok(isMapExclusiveRelic(key));
 }
 assert.equal(isMapExclusiveRelic(muskKeyAt('navy',20)),false);
});
test('per-copy musket comparison names and fittings remain visible as compact metadata',()=>{
 const key=MUSKETS.find(x=>x.base==='relic_navy').key;
 const i=itemInfo(key);
 const html=card(key,{primary:i,worn:{scope:'val:acc_scope'},acc:{horn:'val:acc_horn'}});
 assert.match(html,/Nightwatch/);
 assert.match(html,/Fitted · Powder Horn/);
 assert.match(html,/class="ip-small ip-fittings"/);
 assert.doesNotMatch(html,/vs\. relic_navy/);
});
test('cosmetic duplicate inspector never exposes cosmetic boosts or stats',()=>{
 const html=card('dup:hat:crown:legendary');
 assert.match(html,/Spare Crown/i);
 assert.doesNotMatch(html,/ip-stats|boost|bonus/i);
});
