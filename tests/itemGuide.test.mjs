import test from 'node:test';
import assert from 'node:assert/strict';
import { FISH, FISH_CM, IDOL_SHARDS, GUN_ITEMS, itemInfo, priceRows, musketLevelPriceRows } from '../js/inventory/catalog.js';
import { islPriceRows } from '../js/inventory/islandGoods.js';
import { itemGuide } from '../js/inventory/itemGuide.js';
import {SHIP_SUPPLY_ITEMS,pairs,names} from '../js/shipSupplyItems.js';
import {UPGRADES} from '../js/upgrades.js';
import {FORGE_RECIPES,FORGE_INPUTS} from '../js/inventory/forgeRecipes.js';
import {FOOD_HP,RUM_ARMOR,ARMOR_MAX} from '../js/inventory/foodUse.js';

const slot = (key, qty = 1) => ({ key, qty, info: itemInfo(key) });

test('the item guide covers shop goods, all weapon levels, attachments and unique inventory rows', () => {
  const keys = new Set([...priceRows(), ...musketLevelPriceRows(), ...islPriceRows()].map(([k]) => k));
  for (const id of Object.keys(GUN_ITEMS)) keys.add('val:' + id);
  for (const key of [...keys, 'dup:hat:pirate:rare', 'map:chart', 'par:12345678-1234-1234-1234-123456789abc']) {
    const row = slot(key);
    assert.ok(row.info, key);
    const {effect, tip, tags} = itemGuide(Object.freeze(row));
    assert.ok(effect && tip && tags.length, key);
    for (const line of [effect, tip, ...tags]) {
      assert.equal(typeof line, 'string');
      assert.doesNotMatch(line, /<|>|undefined|NaN/);
    }
  }
});

test('fish sizes describe the species without inventing an individual catch length', () => {
  for (const id of Object.keys(FISH)) {
    const row = slot('fish:' + id);
    assert.deepEqual(itemGuide(row), itemGuide(row.info));
    assert.ok(itemGuide(row).effect.includes(FISH_CM[id].join(' to ')));
    assert.ok(itemGuide(row).tags.includes('Fish Market'));
  }
});

test('the altar tip uses total holdings rather than the visible split', () => {
  const row = { ...slot('val:idol_shard', IDOL_SHARDS - 1), n: 2 };
  assert.match(itemGuide(row).tip, /1 more/);
  for (const qty of [IDOL_SHARDS, IDOL_SHARDS + 3]) {
    assert.match(itemGuide({...row, qty}).tip, /enough/);
  }
  assert.match(itemGuide(row.info).effect, /Skull Cave/);
});

test('parrot unlocks and map tips respond to the selected copy and ignore arbitrary text', () => {
  const bird = {kind: 'parrot', lv: 7, name: '<img>'};
  assert.match(itemGuide(bird).effect, /gold plumage at level 8/);
  assert.match(itemGuide({...bird, lv: 10}).effect, /All plumage/);
  assert.doesNotMatch(JSON.stringify(itemGuide(bird)), /<img>/);
  assert.match(itemGuide({...slot('map:a'), map: { spot: 'cave' }}).effect, /Skull Cave/);
  assert.match(itemGuide(slot('map:b')).tip, /compass/);
  assert.deepEqual(itemGuide(null), {effect: '', tip: '', tags: []});
  assert.deepEqual(itemGuide({kind: 'future'}), itemGuide(null));
});

test('Musket Parts guide includes all active award categories without changing the existing upgrade effect', () => {
  const {effect,tip,tags}=itemGuide(slot('val:musket_parts'));
  assert.equal(effect, 'Spend parts to raise a musket to a new rarity.');
  for (const source of ['Pilly patrols','naval sinks','Horde','Storm Hunt','deep wrecks','story missions','daily contracts','fishing','buried treasure','salvaging spare muskets']) assert.ok(tip.includes(source),source);
  for(const tag of ['pilly','ship','wreck','mission','fishing','contract','horde','storm hunt','treasure','salvage']) assert.ok(tags.includes(tag),tag);
});

test('every ship supply identifies its actual upgrade, paired part and berth instead of Musket Parts',()=>{
  for(const [key,item] of Object.entries(SHIP_SUPPLY_ITEMS)){
    const {effect,tip,tags}=itemGuide(slot(key)),track=UPGRADES.find(x=>x.id===item.track);
    assert.match(effect,/Ship upgrade supply/);
    assert.ok(effect.includes(track.name),key);
    assert.ok(effect.includes('Work on Ship → Supplies'),key);
    assert.ok(tip.includes(names[pairs[item.track].find(k=>k!==item.sku)]),key);
    assert.ok(tags.includes('Ship Shop'));
    assert.doesNotMatch(effect,/musket/i);
    assert.deepEqual(itemGuide(slot(key)),itemGuide(slot(key).info));
  }
});
test('every current forge input advertises exact fixed costs and output quantities from recipes',()=>{
  for(const key of Object.keys(FORGE_INPUTS)){
    const row=slot(key),g=itemGuide(row);
    assert.ok(g.tip.includes('At the Blacksmith:'),key);
    assert.ok(g.tags.includes('forge'),key);
    for(const r of FORGE_RECIPES.filter(r=>r.input===key)){
      assert.ok(g.tip.includes(r.cost+' for '+(r.kind==='stock'&&r.qty>1?r.qty+' × ':'')+r.label),r.id);
    }
    assert.deepEqual(g,itemGuide(row.info),key);
  }
});
test('all consumables advertise exact current health and armor effects',()=>{
  for(const [key,hp] of Object.entries(FOOD_HP)){const g=itemGuide(slot(key));assert.ok((g.effect+' '+g.tip).includes(hp+' HP'),key);}
  for(const [key,n] of Object.entries(RUM_ARMOR)){const g=itemGuide(slot(key));assert.ok(g.tip.includes(n+' captain armor'),key);assert.ok(g.tip.includes('cap '+ARMOR_MAX),key);}
});
test('actual backpack card exposes the correct ship purpose and tavern vendor',async()=>{
  const {itemCard}=await import('../js/inventory/packPanel.js');
  const {shownSlots}=await import('../js/inventory/pack.js');
  const make=key=>({s:{...slot(key),tradeable:1},n:1,pinned:false,locked:false,eq:false,art:'',flags:{},all:[]});
  assert.match(itemCard(make('val:ship_ironplate')),/IRON PLATING/);
  const rum=itemCard(make('isl:reserve_spiced_rum'));
  assert.match(rum,/Gilded Kraken/);assert.doesNotMatch(rum,/undefined/);
  assert.deepEqual(shownSlots([make('val:ruby'),make('val:ship_ironplate')],{query:'forge',guide:itemGuide}).map(x=>x.i),[0,1]);
});
