import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { sailPoint, squarePlan, WIND_ALLOWANCE, YARD_Z } from '../js/sailPlan.js';

// Use the real hull and sail tier tables without starting the renderer.
const src = readFileSync(new URL('../js/upgradeVisuals.js', import.meta.url), 'utf8');
const traits = Function('return ({' + src.slice(src.indexOf('  hull: ['), src.indexOf('  cannons: [')) + '})')();

test('cloth stays on its yard, even at the centre of the billow', () => {
  for (let i = 0; i <= 16; i++) {
    const x = i / 8 - 1;
    const [u,y,z] = sailPoint(x,0,12,5,1.6);
    assert.equal(u, x * 6);
    assert.ok(y === 0 && z === 0);
    for (let j = 1; j <= 10; j++) {
      const [,v,w] = sailPoint(x,j / 10,12,5,1.6);
      assert.ok(v < 0 && v >= -5 && w >= 0 && w <= 1.6);
    }
  }
});

test('all hull and sail tiers clear the masthead platform, lower yards and raised helm', () => {
  for (const {len,beam,depth,poop} of traits.hull) for (const trim of traits.sails) {
    for (const factor of [1, 0.78, 0.72, 0.86]) {
      const aft = factor === 0.72, fourth = factor === 0.86;
      if (fourth && !trim.fourthMast) continue;
      const deckRise = aft ? 2 + depth * (0.8782 - 0.545 + (poop ? 1.3 / 3.1 : 0)) : 0;
      const height = len * 0.98 * factor;
      const forward = fourth ? (0.635 - 0.47) * len * 1.06 - 1.5 : len * 0.11 - 0.1;
      const rows = squarePlan({ height, beam, factor, trim, aft, fourth, deckRise, forward });
      assert.equal(rows.length, aft || fourth || !trim.top ? 2 : trim.royal ? 4 : 3);
      assert.ok(rows[0].y - rows[0].height >= deckRise + 2.30);
      for (const [i, row] of rows.entries()) {
        assert.ok(row.width > 0 && row.height > 0 && row.billow > 0);
        assert.ok(row.billow + YARD_Z + WIND_ALLOWANCE <= forward + 1e-8);
        if (i) assert.ok(row.y - row.height > rows[i-1].y + (i === 1 && !fourth ? 0.7 : 0.2));
      }
    }
  }
});
