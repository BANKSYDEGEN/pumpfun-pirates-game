// [far-water] t2443u/t2444u: distant ocean matches near — same swell scroll, deep horizon, Fresnel + glint.
// node --test tests/farWater.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { WAVES, SEA_REACH, FOG_COLOR } from '../js/ocean.js';

const src = () => readFileSync(new URL('../js/ocean.js', import.meta.url), 'utf8');

test('v348 single continuous sea surface kept (SEA_REACH, one seaGeometry)', () => {
  assert.ok(SEA_REACH >= 5000);
  const s = src();
  assert.match(s, /seaGeometry/);
  assert.match(s, /\[v348\]/);
  // still one createOcean mesh path
  assert.equal([...s.matchAll(/export function createOcean/g)].length, 1);
});

test('Gerstner WAVES primary wind is the far-water scroll reference', () => {
  assert.equal(WAVES.length, 4);
  const [x, z] = WAVES[0];
  const n = Math.hypot(x, z);
  assert.ok(x / n > 0.9 && z / n > 0.2); // ~ (0.94, 0.33)
});

test('no opposing hard-coded far/near ripple directions remain', () => {
  const s = src();
  // the old anti-wind ripples
  assert.ok(!s.includes('vec2(-0.7, -0.71)'));
  assert.ok(!s.includes('vec2(-0.95, 0.31)'));
  assert.ok(!s.includes('vec2(0.25, -0.97)'));
  assert.ok(!s.includes('vec2(uTime * 0.03, -uTime * 0.02)')); // foam against the wind
});

test('near + far macro normals share uWaves / wind dirs and gerstner omega', () => {
  const s = src();
  assert.match(s, /vec2 wind = normalize\(uWaves\[0\]\.xy/);
  assert.doesNotMatch(s, /kFar|vec2 gF/);
  assert.match(s, /ph0 = uWaves\[0\]\.w \* dot\(uWaves\[0\]\.xy,p\) - sqrt\(9\.8\*uWaves\[0\]\.w\)\*uTime/);
  assert.match(s, /cos\(ph0\)\*uWaves\[0\]\.w\*uWaves\[0\]\.z/);
  assert.match(s, /cos\(ph0\/7\.0\)/);
  // cross-swell capped ~20°, not reverse
  assert.match(s, /wind\.x \* 0\.94 - wind\.y \* 0\.34/);
});

test('far horizon tints deep sea; Fresnel + horizon sun glint present', () => {
  const s = src();
  assert.match(s, /fogSea/);
  assert.match(s, /hzGlint/);
  assert.match(s, /farAmt/);
  // must not melt solely into pale uSkyHorizon
  assert.match(s, /fogFar/);
  assert.match(s, /smoothstep\(2150\.0, 5350\.0, horizonDistance\)/);
  assert.match(s, /hzCol = mix\(uSkyHorizon,uFogColor/);
  assert.match(s, /mix\(mid, deep/);
  assert.ok(FOG_COLOR !== undefined);
});

test('far-water comments mark t2443u/t2444u and keep one draw call', () => {
  const s = src();
  assert.match(s, /\[far-water\] t2443u\/t2444u/);
  assert.match(s, /one draw call/);
});

test('wide skirt is frequency-limited outside playable geometry, with no new mesh attributes',()=>{
  const s=src();
  assert.match(s,/skirtFade = smoothstep\(1250\.0, 1760\.0, rFar\)/);
  assert.match(s,/uv-\.5/);
  assert.match(s,/if \(skirtFade > 0\.0\) a \*= 1\.0 - skirtFade \* smoothstep\(1\.35, 3\.14, k \* dot\(abs\(d\),meshSpacing\)\)/);
  assert.doesNotMatch(s,/setAttribute\('aSea/);
});
