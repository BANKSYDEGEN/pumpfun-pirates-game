import test from 'node:test';
import assert from 'node:assert/strict';
import { crewAppearance, GENERIC_CREW_STYLES } from '../js/crewV4.js';
import { crewGear, crewFromWire, crewToWire, crewColorFromWire, crewColorToWire } from '../js/crewLoadout.js';

test('only auto-rolled blue/green skin and hair become rare; other existing seat traits are preserved', () => {
  const size = 4096;
  const roster = Array.from({ length: size }, (_, v) => crewAppearance(v));
  const prior = Array.from({ length: size }, (_, v) => crewAppearance(v, true));
  const accentSkin = new Set([11, 12]), accentHair = new Set([10, 12]);
  let skin = 0, hair = 0;
  roster.forEach((o, v) => {
    assert.deepEqual(o, crewAppearance(v), 'deterministic near/far/remote');
    const p = prior[v];
    if (accentSkin.has(o.skinColor)) skin++;
    if (accentHair.has(o.hairColor)) hair++;
    if (!accentSkin.has(p.skinColor)) assert.equal(o.skinColor, p.skinColor);
    if (!accentHair.has(p.hairColor)) assert.equal(o.hairColor, p.hairColor);
    assert.equal(o.eyeColor, p.eyeColor);
    assert.equal(o.female, p.female);
  });
  const beforeSkin = prior.filter(o => accentSkin.has(o.skinColor)).length;
  const beforeHair = prior.filter(o => accentHair.has(o.hairColor)).length;
  assert.ok(skin > 0 && skin < beforeSkin * 0.15, `skin accent rolls ${skin}/${beforeSkin}`);
  assert.ok(hair > 0 && hair < beforeHair * 0.15, `hair accent rolls ${hair}/${beforeHair}`);
  assert.ok(roster.some(o => o.hairColor === 11) && roster.some(o => o.hairColor === 13), 'pink and purple unchanged');
  assert.ok(GENERIC_CREW_STYLES.every(s => s.hat === 'none'));
});

test('captain keeps legacy helm look and paid crew crown survives transport', () => {
  const hash = (i) => ((Math.sin(i * 127.1 + 311.7) * 43758.5453) % 1 + 1) % 1;
  const helm = crewAppearance(17, true);
  assert.equal(helm.skinColor, 1 + Math.floor(hash(17 * 5.3 + 2) * 12));
  assert.equal(helm.hairColor, 1 + Math.floor(hash(17 * 7.9 + 3) * 13));
  assert.equal(helm.eyeColor, 1 + Math.floor(hash(17 * 9.1 + 4) * 9));
  const picked = { crewhat: 'crown_imperial', crewhatColor: 8, crewoutfit: 'coat', crewpants: 'leather_breeches' };
  const remote = { ...crewFromWire(crewToWire(picked)), crewhatColor: crewColorFromWire(crewColorToWire(picked)) };
  assert.equal(crewGear().hat,'none');
  assert.deepEqual(crewGear(remote),crewGear(picked));
  assert.equal(crewGear(remote).hat,'crown_imperial');
  assert.equal(crewGear(remote).hatColor,8);
});
