// Display order for the SHIP SKINS store: DEFAULT, paid skins by price, prestige P1..P7 at the bottom.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { SKIN_ITEMS, sortByPrice, sortShipSkins, prestigeLevel } from '../js/shopCatalog.js';
import { VILLAGE_DEFAULT } from '../js/island/village.js';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const NAMES = [
  'DEFAULT',
  'CRIMSON SAILS', 'SEA GREEN', 'BLACK PEARL', 'ADMIRAL WHITE', 'CORAL REEF',
  'STORM RIDER', 'KRAKEN INK', 'COMMODORE', 'GHOST SHIP', 'FLAMING SHIP',
  'GOLDEN GALLEON', 'DIAMOND SHIP', 'OPAL EMPEROR', 'LEVIATHAN',
  'CELESTIAL GALLEON', 'SUN KING', "POSEIDON'S THRONE",
];

test('SHIP SKINS display order: DEFAULT, paid by price, then prestige 1 through 7', () => {
  assert.deepEqual(sortShipSkins(SKIN_ITEMS).map((s) => s.name), NAMES);
  assert.deepEqual(sortShipSkins(SKIN_ITEMS).filter((s) => s.grant === 'prestige').map((s) => [s.name, prestigeLevel(s)]), [
    ['GOLDEN GALLEON', 1], ['DIAMOND SHIP', 2], ['OPAL EMPEROR', 3], ['LEVIATHAN', 4],
    ['CELESTIAL GALLEON', 5], ['SUN KING', 6], ["POSEIDON'S THRONE", 7],
  ]);
});

test('paid block keeps the current price order; catalog prices and grants are untouched', () => {
  const paid = SKIN_ITEMS.filter((s) => s.grant !== 'prestige' && s.id !== 'classic');
  assert.deepEqual(sortShipSkins(SKIN_ITEMS).filter((s) => s.grant !== 'prestige' && s.id !== 'classic').map((s) => s.id),
    sortByPrice(paid, (s) => s.price, (s) => s.name).map((s) => s.id));
  const raw = read('js/shopCatalog.js');
  assert.match(raw, /id: 'golden',\s+name: 'GOLDEN GALLEON',\s+price: 0, grant: 'prestige'/);
  assert.match(raw, /id: 'commodore', name: 'COMMODORE',\s+price: 50000/);
});

test('island shop and hull picker use sortShipSkins; Waves shop.js and server SHOP_ITEMS stay as they were', () => {
  assert.match(read('js/islandShop.js'), /sortShipSkins\(SKIN_ITEMS\)/);
  assert.equal((read('js/islandShop.js').match(/sortShipSkins\(SKIN_ITEMS\)/g) || []).length, 2, 'itemsFor + previewCards');
  assert.match(read('js/dock/skinPicker.js'), /sortShipSkins/);
  assert.doesNotMatch(read('js/shop.js'), /sortShipSkins/);
  assert.doesNotMatch(read('supabase/functions/pvp/lib.ts'), /sortShipSkins/);
  assert.equal(VILLAGE_DEFAULT, true);
  assert.match(read('sw.js'), /const VERSION = 'pfp-v607'/);
});
