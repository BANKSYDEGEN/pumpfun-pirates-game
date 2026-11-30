// Crew Room Shirt tab: every owned player shirt/top (Tank, T-Shirt, Pirate Shirt, Coat, Suit, Singlet) plus free SHIRTLESS.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CREW_ITEMS, GEAR_ITEMS } from '../js/shopCatalog.js';
import { CREW_SLOTS, CREW_DEFAULT, CREW_PLAYER_ID, crewWearAllowed, crewVisualId, crewGear, crewToWire, crewFromWire, normalizeGearOwned, playerWornOwned, crewDressOwned } from '../js/crewLoadout.js';
import { ownedCrewChoices, crewChoiceLabel } from '../js/crewWardrobe.js';
import { VILLAGE_DEFAULT } from '../js/island/village.js';
import { pillyEnabledFor } from '../js/features.js';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

const PLAYER_SHIRTS = GEAR_ITEMS.filter((g) => g.slot === 'outfit' && g.id !== 'shirtless');
const crewIdOf = (pid) => (pid === 'tank' ? 'tanktop' : pid);

test('Clothes Shop tank grant is outfit:tank; Crew Room maps it to tanktop, not shirtless', () => {
  const shopItem = GEAR_ITEMS.find((g) => g.slot === 'outfit' && g.id === 'tank');
  assert.equal(shopItem?.label, 'TANK');
  assert.equal(shopItem?.price, 150);
  const buy = read('js/pvp.js');
  assert.match(buy, /shopBuy\(kind === 'skin' \? `skin:\${key}` : `gear:\${key}`/);
  assert.match(read('supabase/functions/pvp/lib.ts'), /"gear:outfit:tank": \{ price: 150 \}/);
  assert.equal(CREW_PLAYER_ID.tanktop, 'tank');
  assert.equal(crewVisualId('crewoutfit', 'tank'), 'shirtless');
  assert.equal(crewVisualId('crewoutfit', 'tanktop'), 'tank');
  assert.equal(crewGear({ crewoutfit: 'tank' }).outfit, 'shirtless');
  assert.equal(crewGear({ crewoutfit: 'tanktop' }).outfit, 'tank');
  const tank = CREW_ITEMS.find((i) => i.slot === 'crewoutfit' && i.id === 'tanktop');
  const free = CREW_ITEMS.find((i) => i.slot === 'crewoutfit' && i.id === 'tank');
  assert.equal(tank.label, 'TANK');
  assert.equal(tank.view, 'tank');
  assert.equal(free.label, 'SHIRTLESS');
});

test('every player shirt/top is a Crew Room Shirt option; new ids would append, none needed', () => {
  const shirts = CREW_ITEMS.filter((i) => i.slot === 'crewoutfit');
  assert.equal(shirts[0].id, 'tank');
  assert.equal(shirts[0].label, 'SHIRTLESS');
  for (const g of PLAYER_SHIRTS) {
    const cid = crewIdOf(g.id);
    const it = shirts.find((i) => i.id === cid);
    assert.ok(it, `missing crew option for owned player shirt ${g.slot}:${g.id}`);
    assert.equal(it.base, 'outfit');
    assert.equal(it.label, g.label);
    assert.ok(CREW_SLOTS.crewoutfit.includes(cid), `${cid} must already be in CREW_SLOTS (append-only)`);
  }
  // Wire indices stay put: singlet still 5, tanktop still last (6). No new crewoutfit ids.
  assert.deepEqual(CREW_SLOTS.crewoutfit, ['tank', 'tshirt', 'coat', 'shirt', 'suit', 'singlet', 'tanktop']);
  assert.equal(crewToWire({ crewoutfit: 'tanktop' }), '06');
  assert.equal(crewFromWire('06').crewoutfit, 'tanktop');
  assert.equal(crewToWire(CREW_DEFAULT), '');
  assert.match(read('supabase/functions/pvp/lib.ts'), /crewoutfit: \["tank", "tshirt", "coat", "shirt", "suit", "singlet", "tanktop"\]/);
});

test('bought tank shows for crew whether the owned key is outfit:tank, gear:outfit:tank, or the pirate is wearing it', () => {
  assert.deepEqual(normalizeGearOwned(['gear:outfit:tank', 'outfit:tshirt', 'gear:outfit:tank']), ['outfit:tank', 'outfit:tshirt']);
  assert.equal(crewWearAllowed(['gear:outfit:tank'], 'crewoutfit', 'tanktop'), true);
  assert.equal(crewWearAllowed(['outfit:tank'], 'crewoutfit', 'tanktop'), true);
  assert.deepEqual(ownedCrewChoices({ owned: { gear: ['outfit:tank'] } }, 'crewoutfit'), ['tank', 'tanktop']);
  assert.deepEqual(ownedCrewChoices({ owned: { gear: ['gear:outfit:tank'] } }, 'crewoutfit'), ['tank', 'tanktop']);
  assert.deepEqual(ownedCrewChoices({ owned: { gear: [] }, equipped: { gear: { outfit: 'tank' } } }, 'crewoutfit'), ['tank', 'tanktop']);
  assert.deepEqual(playerWornOwned({ outfit: 'tank', pants: 'classic_pants', hat: 'none' }), ['outfit:tank', 'pants:classic_pants']);
  const many = ownedCrewChoices({ owned: { gear: ['outfit:tank', 'outfit:tshirt', 'outfit:shirt', 'outfit:singlet'] } }, 'crewoutfit');
  assert.deepEqual(many, ['tank', 'tshirt', 'shirt', 'singlet', 'tanktop']);
  assert.equal(crewChoiceLabel('crewoutfit', 'tanktop'), 'Tank');
  assert.equal(crewDressOwned({ owned: { gear: ['gear:outfit:coat'] }, equipped: { gear: { outfit: 'tank' } } }).sort().join(), 'outfit:coat,outfit:tank');
});

test('village stays on, player Pilly stays off, sw.js is not bumped', () => {
  assert.equal(VILLAGE_DEFAULT, true);
  assert.equal(pillyEnabledFor(), false);
  assert.match(read('js/features.js'), /export const pillyEnabledFor = \(_env = globalThis\) => false/);
  assert.match(read('sw.js'), /^const VERSION = 'pfp-v609';/m);
});
