// Crew Room: pants persist when only pants:id is owned; free shirt is Shirtless; tanktop is a real tank.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CREW_ITEMS } from '../js/shopCatalog.js';
import { CREW_SLOTS, CREW_DEFAULT, CREW_PLAYER_ID, crewWearAllowed, crewVisualId, crewGear, crewToWire, crewFromWire, cleanCrew } from '../js/crewLoadout.js';
import { ownedCrewChoices, crewChoiceLabel } from '../js/crewWardrobe.js';
import { VILLAGE_DEFAULT } from '../js/island/village.js';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

// Mirrors js/pvpSave.js cleanProfile's gear ownership strip (and lib.ts fitEquipped).
const CREW_GEAR_IDS = { ...CREW_SLOTS };
function persistCrew(gear, owned, ownerAll = false) {
  const b = { ...cleanCrew(gear) };
  for (const [sl, ids] of Object.entries(CREW_GEAR_IDS)) {
    if (b[sl] !== ids[0] && !ownerAll && !owned.includes(`${sl}:${b[sl]}`) && !crewWearAllowed(owned, sl, b[sl])) b[sl] = ids[0];
  }
  return b;
}

test('crew pants stay equipped when the player only owns pants:id, and are stripped if they own neither', () => {
  const owned = ['pants:classic_pants', 'outfit:tank'];
  const kept = persistCrew({ crewpants: 'classic_pants', crewoutfit: 'coat' }, owned);
  assert.equal(kept.crewpants, 'classic_pants');
  assert.equal(kept.crewoutfit, CREW_DEFAULT.crewoutfit, 'coat drops without outfit:coat or crewoutfit:coat');
  const hat = persistCrew({ crewhat: 'tricorn', crewpants: 'leather_breeches' }, ['hat:tricorn', 'pants:leather_breeches']);
  assert.equal(hat.crewhat, 'tricorn');
  assert.equal(hat.crewpants, 'leather_breeches');
  const none = persistCrew({ crewpants: 'classic_pants' }, []);
  assert.equal(none.crewpants, 'none');
  const shop = read('js/islandShop.js');
  assert.match(shop, /it\?\.crew && crewWearAllowed\(crewDressOwned\(st\), slot, gid, st\.owner\)/);
  assert.match(read('js/pvpSave.js'), /!crewWearAllowed\(b\.gearOwned, sl, b\.gear\[sl\]\)/);
});

test('free crew shirt is SHIRTLESS; free pants stay NONE · UNDERWEAR; Tank is a real option', () => {
  const shirt = CREW_ITEMS.find((i) => i.slot === 'crewoutfit' && i.id === 'tank');
  const pants = CREW_ITEMS.find((i) => i.slot === 'crewpants' && i.id === 'none');
  const tank = CREW_ITEMS.find((i) => i.slot === 'crewoutfit' && i.id === 'tanktop');
  assert.equal(shirt.label, 'SHIRTLESS');
  assert.equal(shirt.free, true);
  assert.equal(pants.label, 'NONE · UNDERWEAR');
  assert.equal(tank.label, 'TANK');
  assert.equal(tank.view, 'tank');
  assert.equal(tank.base, 'outfit');
  assert.equal(crewChoiceLabel('crewoutfit', 'tank'), 'Shirtless');
  assert.equal(crewChoiceLabel('crewpants', 'none'), 'None · Underwear');
  assert.equal(crewChoiceLabel('crewoutfit', 'tanktop'), 'Tank');
});

test('old crewoutfit tank still renders shirtless; tanktop is the real tank when outfit:tank is owned', () => {
  assert.equal(CREW_DEFAULT.crewoutfit, 'tank');
  assert.equal(CREW_PLAYER_ID.tanktop, 'tank');
  assert.equal(crewVisualId('crewoutfit', 'tank'), 'shirtless');
  assert.equal(crewVisualId('crewoutfit', 'tanktop'), 'tank');
  assert.equal(crewGear({ crewoutfit: 'tank' }).outfit, 'shirtless');
  assert.equal(crewGear({ crewoutfit: 'tanktop' }).outfit, 'tank');
  assert.equal(crewGear({ crewoutfit: 'coat' }).outfit, 'coat');
  assert.equal(crewWearAllowed(['outfit:tank'], 'crewoutfit', 'tanktop'), true);
  assert.equal(crewWearAllowed([], 'crewoutfit', 'tanktop'), false);
  assert.deepEqual(ownedCrewChoices({ owned: { gear: ['outfit:tank'] } }, 'crewoutfit'), ['tank', 'tanktop']);
  const kept = persistCrew({ crewoutfit: 'tanktop' }, ['outfit:tank']);
  assert.equal(kept.crewoutfit, 'tanktop');
  const dropped = persistCrew({ crewoutfit: 'tanktop' }, ['outfit:coat']);
  assert.equal(dropped.crewoutfit, 'tank');
});

test('tanktop is appended so existing crewToWire indices do not shift', () => {
  assert.deepEqual(CREW_SLOTS.crewoutfit, ['tank', 'tshirt', 'coat', 'shirt', 'suit', 'singlet', 'tanktop']);
  assert.equal(CREW_SLOTS.crewoutfit.indexOf('singlet'), 5);
  assert.equal(CREW_SLOTS.crewoutfit.indexOf('tanktop'), 6);
  const l = { ...CREW_DEFAULT, crewhat: 'tricorn', crewoutfit: 'singlet', crewpants: 'canvas_pants' };
  assert.equal(crewToWire(l), '1500002');
  assert.equal(crewFromWire('1500002').crewoutfit, 'singlet');
  assert.equal(crewToWire({ crewoutfit: 'tanktop' }), '06');
  assert.equal(crewFromWire('06').crewoutfit, 'tanktop');
  assert.equal(crewToWire(CREW_DEFAULT), '');
  const save = read('js/pvpSave.js'), lib = read('supabase/functions/pvp/lib.ts');
  assert.match(save, /crewoutfit: \['tank', 'tshirt', 'coat', 'shirt', 'suit', 'singlet', 'tanktop'\]/);
  assert.match(lib, /crewoutfit: \["tank", "tshirt", "coat", "shirt", "suit", "singlet", "tanktop"\]/);
  assert.match(lib, /tanktop: "tank"/);
});

test('village stays on and sw.js is not bumped', () => {
  assert.equal(VILLAGE_DEFAULT, true);
  assert.match(read('js/island/village.js'), /export const VILLAGE_DEFAULT = true/);
  assert.match(read('sw.js'), /const VERSION = 'pfp-v607'/);
});
