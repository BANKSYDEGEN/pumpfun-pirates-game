// node --test tests/aiLootPickup.test.mjs
// [ai-loot] BANKSY t2813u: harbor AI ships pick up floating sea gold; each pickup makes the ship worth more when sunk.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const pvp = readFileSync(new URL('../js/pvp.js', import.meta.url), 'utf8');
const main = readFileSync(new URL('../js/main.js', import.meta.url), 'utf8');

test('AI_LOOT numbers: 80 m seek, 8 s cooldown, +50% (min 10), 1,500 cap', () => {
  assert.match(pvp, /export const AI_LOOT = \{ seek: 80, cd: 8, bonus: 0\.5, bonusMin: 10, cap: 1500 \}/);
  const AI_LOOT = { bonus: 0.5, bonusMin: 10 }; const aiBonus = (v) => Math.max(AI_LOOT.bonusMin, Math.round((v | 0) * AI_LOOT.bonus));
  assert.equal(aiBonus(15), 10); assert.equal(aiBonus(100), 50); assert.equal(aiBonus(500), 250);
});

test('pickup: owner-only, sea piles only (no land / map chest), never past the cap, sink pile = e.gold incl. hoard', () => {
  assert.match(pvp, /function botLoot\(e, dt\) \{\n\s+if \(where !== 'harbor' \|\| e\.remote \|\| !e\.alive \|\| e\.harborBoss/);
  assert.match(pvp, /l\.gy == null && !l\.map && \(l\.local \|\| \(room && isHost\)\)/);
  assert.match(pvp, /l\.value \+ aiBonus\(l\.value\) <= room_/);
  assert.match(pvp, /e\.gold = \(e\.gold \|\| PVP_AI_GOLD\) \+ add; e\.lootCd = AI_LOOT\.cd/);
  assert.match(pvp, /room\?\.send\('got', \{ pid: l\.pid, to: e\.net\.id, v \}\)/, 'shared piles leave the sea for every pirate');
  assert.match(pvp, /spawnPile\(e\.net\.id, px, pz, gold, false, gold\)/, 'shared sink pile still pays e.gold');
  assert.match(pvp, /b\.cannons \| 0, b\.hoard \| 0\]\)/, 'hoard rides the AI row for other pirates');
  assert.match(pvp, /botTarget, botSteer, botLoot, ballStep/);
});

test('main loop: roam-only heading, chasing a pirate still wins', () => {
  assert.match(main, /const lootH = PV \? \(pvp\.botLoot\?\.\(e, dt\) \?\? null\) : null;/);
  assert.match(main, /if \(lootH != null\) desired = lootH;[^\n]*\n\s+if \(dYou < SPOT_RANGE/);
});
