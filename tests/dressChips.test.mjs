// [dress-chips] BANKSY 10:47-10:50 PM: standard Hat / Shirt / Pants / Shoes / Accessories chips
// in the Crew Room, clothes/gear shops, and the regular changing room. No CREW prefix on chips.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { ACCESSORY_SUBCHIP_LABELS, CREW_ITEMS, CREW_SLOT_LABELS, DRESS_CHIP_GROUPS, GEAR_SLOTS, VENDORS, dressChipsFor, dressGroupForSlot } from '../js/shopCatalog.js';
import { CREW_SLOTS } from '../js/crewLoadout.js';
import { VILLAGE_DEFAULT } from '../js/island/village.js';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const labels = (slots) => dressChipsFor(slots).map((c) => c.label);
const keys = (slots) => dressChipsFor(slots).map((c) => c.key);

test('standard chip names and order: Hat, Shirt, Pants, Shoes, Accessories', () => {
  assert.deepEqual(DRESS_CHIP_GROUPS.map((g) => g.label), ['Hat', 'Shirt', 'Pants', 'Shoes', 'Accessories']);
  assert.equal(dressGroupForSlot('crewoutfit').label, 'Shirt');
  assert.equal(dressGroupForSlot('outfit').label, 'Shirt');
  assert.equal(dressGroupForSlot('boots').label, 'Shoes');
  assert.equal(dressGroupForSlot('crewboots').label, 'Shoes');
  assert.equal(dressGroupForSlot('eyes').label, 'Accessories');
  assert.equal(dressGroupForSlot('crewcape').label, 'Accessories');
});

test('Crew Room chips drop the CREW prefix and group extras under Accessories', () => {
  assert.deepEqual(labels(VENDORS.crew.slots), ['Hat', 'Shirt', 'Pants', 'Shoes', 'Accessories']);
  const acc = dressChipsFor(VENDORS.crew.slots).find((c) => c.key === 'accessories');
  assert.deepEqual(acc.slots, ['creweyes', 'crewbeard', 'crewface', 'crewcape']);
  assert.deepEqual(acc.slots.map((s) => ACCESSORY_SUBCHIP_LABELS[s]), ['Eyewear', 'Beard', 'Face paint', 'Cape']);
  assert.ok(labels(VENDORS.crew.slots).every((l) => !/^CREW/i.test(l)));
});

test('Clothes Shop chips are Shirt, Pants, Shoes in that order', () => {
  assert.deepEqual(keys(VENDORS.clothes.slots), ['shirt', 'pants', 'shoes']);
  assert.deepEqual(labels(VENDORS.clothes.slots), ['Shirt', 'Pants', 'Shoes']);
});

test('Wardrobe keeps its five personal chips plus the two owned-only ship decoration categories', () => {
  assert.deepEqual(labels(VENDORS.wardrobe.slots), ['Hat', 'Shirt', 'Pants', 'Shoes', 'Accessories','SHIP FLAGS','FIGUREHEADS']);
  assert.deepEqual(VENDORS.wardrobe.tabs,['wardrobe']);
  assert.deepEqual(VENDORS.ships.tabs,['skins']);
  assert.match(read('js/islandShop.js'), /view.tab === 'wardrobe' \? itemsFor\(\).filter\(x => statusOf\(x\).owned\)/);
  const acc = dressChipsFor(VENDORS.wardrobe.slots).find((c) => c.key === 'accessories');
  assert.deepEqual(acc.slots, ['eyes', 'beard', 'face', 'cape', 'ears', 'teeth', 'hook', 'leg']);
});

test('Accessories Store: Hat + Accessories; leftover shop slots stay after the standard five', () => {
  assert.deepEqual(labels(VENDORS.accessories.slots), ['Hat', 'Accessories']);
  assert.deepEqual(keys(VENDORS.shop.slots), ['hat', 'shirt', 'pants', 'shoes', 'accessories', 'parrot', 'flag', 'figure']);
  assert.deepEqual(labels(VENDORS.shop.slots).slice(0, 5), ['Hat', 'Shirt', 'Pants', 'Shoes', 'Accessories']);
  assert.ok(labels(VENDORS.shop.slots).includes('PARROTS'));
  assert.ok(labels(VENDORS.shop.slots).includes('SHIP FLAGS'));
  assert.ok(labels(VENDORS.shop.slots).includes('FIGUREHEADS'));
});

test('PIRATE SHIRT stays a crew outfit; every player shirt including singlet is in the Crew Room catalog', () => {
  const shirt = CREW_ITEMS.find((i) => i.slot === 'crewoutfit' && i.id === 'shirt');
  const singlet = CREW_ITEMS.find((i) => i.slot === 'crewoutfit' && i.id === 'singlet');
  assert.equal(shirt?.label, 'PIRATE SHIRT');
  assert.equal(shirt?.base, 'outfit');
  assert.ok(CREW_SLOTS.crewoutfit.includes('singlet'), 'CREW_SLOTS already lists singlet (do not reorder)');
  assert.equal(singlet?.label, 'WRESTLING SINGLET');
  assert.equal(singlet?.base, 'outfit');
  const shop = read('js/islandShop.js');
  assert.match(shop, /crewWearAllowed\(dressOwned, x\.it\.slot, x\.it\.id, state\.owner\)/);
  assert.match(shop, /dressChipsFor/);
});

test('catalog data labels and non-gear tabs are unchanged; village stays on; no sw bump', () => {
  assert.ok(GEAR_SLOTS.some(([s, l]) => s === 'outfit' && l === 'CLOTHES'));
  assert.ok(GEAR_SLOTS.some(([s, l]) => s === 'boots' && l === 'SHOES'));
  assert.ok(CREW_SLOT_LABELS.some(([s, l]) => s === 'crewoutfit' && l === 'CREW CLOTHES'));
  assert.deepEqual(VENDORS.clothes.tabs, ['gear']);
  assert.deepEqual(VENDORS.ships.tabs, ['skins']);
  assert.deepEqual(VENDORS.pets.tabs, ['gear']);
  assert.deepEqual(VENDORS.swords.tabs, ['swords']);
  assert.equal(VILLAGE_DEFAULT, true);
  assert.match(read('sw.js'), /const VERSION = 'pfp-v608'/);
});
