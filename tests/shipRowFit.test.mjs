import test from 'node:test';
import assert from 'node:assert/strict';
import './helpers/threeRegister.mjs';
const { shipRowFit } = await import('../js/ships.js');

test('gun clearance agrees with the original full build across hulls and crowded rows', () => {
  // v914 buildShip rowFit in metres, before the skin compiler stopped building
  // trial ships. Negative clearance is intentional for an overfilled sloop.
  const rows = [
    // len, beam, depth, guns per side, gun scale, stretch, boss, clearance
    [17, 5.4, 3.1, 4, 0, 1.06, false, 0.7249241058054999],
    [17, 5.4, 3.1, 8, 1.38, 1.06, false, 0.020144763105551244],
    [17, 5.4, 3.1, 12, 1.6, 2.2, false, -0.2804399706572981],
    [17, 5.4, 3.1, 14, 1.6, 3.3, false, 0.0860539936762913],
    [18, 6, 3.25, 6, 1.25, 1.24, false, 0.7283373151268012],
    [19, 6.6, 3.4, 7, 1.3, 1.25, false, 0.6323156791286827],
    [20.2, 7.2, 3.6, 9, 1.42, 1.72, false, 0.6078335541172019],
    [21.5, 7.9, 3.8, 10, 1.48, 1.95, false, 0.6558032871306453],
    [23, 8.6, 4.05, 11, 1.54, 2.44, false, 0.721893023117761],
    [24.5, 9.4, 4.3, 12, 1.6, 2.23, false, 0.46149234727483435],
    [24.5, 9.4, 4.3, 12, 1.6, 2.23, true, 0.7265581057173117],
  ];
  for (const [len, beam, depth, cannonsPerSide, bigGun, stretch, boss, expected] of rows) {
    const opts = Object.freeze({ len, beam, depth, cannonsPerSide, bigGun, stretch, boss, captainDeck: {} });
    assert.ok(Math.abs(shipRowFit(opts) - expected) < 1e-12, JSON.stringify(opts));
  }
});

test('the preflight runs without canvas or textures and respects legacy slots', () => {
  assert.equal(shipRowFit({}), 9);
  const fit = shipRowFit({ captainDeck: {}, get mainSailMap() { throw Error('accessed sail texture'); } });
  assert.ok(Math.abs(fit - 0.7241349665914217) < 1e-12);
});
