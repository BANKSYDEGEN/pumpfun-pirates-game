import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.location = new URL('https://test.invalid/?coast=1');
const {coastSD, H} = await import('../js/island/foot.js');

test('full shoreline survey and walking heights survive entry culling', () => {
  // v925 full scan. Signed shore distance and ground metres at the
  // waterfront, outlying features, tile seams and outside the cache.
  const probes = [
    [-745, -435, -24.30108312, 3.036253],  // harbor islet
    [-664, -96, 24, -7.28],                // dredged berths
    [-640, -148, -0.02448898, 2.71],
    [-592, -334, -42.89508945, 0.690582],  // swim cove
    [-524, -84, -112.5571166, 10.24],     // Hill Street
    [-676, 70, -29.19643651, 21],          // battery
    [-240, 170, 36.04644226, -9.927798],
    [262, 300, 46, -11.68],
    [-330, 560, -67.73599364, 6.122678],
    [-470, 420, -42.82779871, 3.568109],
    [420, 560, -36.06874588, 3.373522],
    [560, -420, -33.15698948, 3.288784],
    [-150, -770, -28.21415461, 3.196685],
    [-192, -128, -197.40499873, 7.403921],
    [16, -84, -323.05650894, 11.253708],
    [90, 188, -159.25106577, 110.689098],
    [64.000001, -191.999999, -421.58942498, 33.980324],
    [63.999999, -192.000001, -421.58942383, 33.980324],
    [2150, -2400, 2503.15144399, -17.4],
  ];
  for (const [x,z,shore,y] of probes) {
    assert.ok(Math.abs(coastSD(x,z)-shore)<1e-6, 'shore at '+[x,z]);
    assert.ok(Math.abs(H(x,z)-y)<1e-4, 'height at '+[x,z]);
  }
});

test('shore survey avoids evaluating every distant islet and cove', t => {
  const hypot = t.mock.method(Math, 'hypot');
  let samples = 0;
  for (let z=-820; z<=780; z+=64) for (let x=-940; x<=700; x+=64) {
    coastSD(x,z);
    samples++;
  }
  // The unculled survey used 13 hypot evaluations at every point.
  assert.ok(hypot.mock.callCount() < samples * 4);
});
