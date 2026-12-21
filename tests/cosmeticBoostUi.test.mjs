import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { setBoostSource, currentBoosts, activeBoosts, setBoostZone, goldFindBonus } from '../js/boosts.js';
const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('shops and shared wardrobes do not render cosmetic boost cards, totals, details or purchase text', () => {
  const s = read('js/islandShop.js');
  assert.doesNotMatch(s, /boostBar|boostDetail|boostLine|boostChipHtml|boostOf|ishop-bsts|ishop-bstd|SKILL BOOSTS|worn gear gives|bst-meter/i);
  assert.match(s, /Paid from your Battle Royale Booty/);
  assert.match(s, /TAKE OFF/);
  assert.match(s, /[Uu]p to 2 minutes of underwater air/);
  assert.match(s, /Equip to fish from shore/);
  assert.match(s, /VENDORS\.crew\.dress/);
});
test('profile has no cosmetic boost section, but gear calculations and events remain active', () => {
  const s = read('js/boosts.js');
  assert.doesNotMatch(s, /profileBoostsHtml|pf-boosts|pfb-rows|SKILL BOOSTS <span/);
  assert.match(s, /CustomEvent\('pfp-boosts'/);
  setBoostSource({ gear:{hat:'crown_imperial', eyes:'eyepatch', teeth:'grill_gold'}, owned:['hat:crown_imperial','eyes:eyepatch','teeth:grill_gold'], owner:false });
  setBoostZone('harbor');
  assert.equal(currentBoosts().reload, .06);
  assert.equal(currentBoosts().range, .02);
  assert.equal(goldFindBonus(1000), 20);
  setBoostZone('br');
  assert.equal(activeBoosts('pvp').reload,.03);
  setBoostZone('harbor');
});
