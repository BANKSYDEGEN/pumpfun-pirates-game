import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import { createOcean, waveHeight } from '../js/ocean.js';
import { createCoastalMarineLife } from '../js/seaLife.js';

function cleanOcean(o) {
  o.mesh.geometry.dispose();
  o.mesh.material.dispose();
  o.uniforms.uNoise.value.dispose();
}

test('ocean material enables Beer-Lambert shallow transparency while keeping depthWrite and zero extra render targets', () => {
  const low = createOcean('low'), high = createOcean('high'), ultra = createOcean('ultra');
  try {
    for (const o of [low, high, ultra]) {
      assert.equal(o.mesh.material.transparent, true);
      assert.equal(o.mesh.material.depthWrite, true);
      const frag = o.mesh.material.fragmentShader;
      assert.ok(frag.includes('bool hasCoast = false;'));
      assert.ok(frag.includes('float seeThrough = 0.0;'));
      assert.ok(frag.includes('float waterAlpha = clamp(1.0 - seeThrough * .88 - .30 * shelfWindow, 0.10, 1.0);'));
      assert.ok(frag.includes('shelfClarity * smoothstep(.30,.78,V.y)'));
      assert.ok(frag.includes('gl_FragColor = vec4(mix(seaC, hzCol, hz), waterAlpha);'));
      assert.doesNotMatch(frag, /WebGLRenderTarget|CubeCamera/);
    }
    // Dual-layer caustics on PC High/Ultra; single-pass lightweight caustic on Low
    assert.ok(high.mesh.material.fragmentShader.includes('float causticWeb = 0.0;'));
    assert.ok(ultra.mesh.material.fragmentShader.includes('vec2 cUV2 = sandUV*1.92'));
    assert.ok(low.mesh.material.fragmentShader.includes('float cLow = 1.0 - smoothstep'));
    assert.ok(Number.isFinite(waveHeight(12, -8, 1.5)));
  } finally {
    for (const o of [low, high, ultra]) cleanOcean(o);
  }
});

test('legacy surface-view shallow caustics remain PC-gated with zero extra textures', () => {
  const lookSrc = fs.readFileSync(new URL('../js/island/look.js', import.meta.url), 'utf8');
  assert.ok(lookSrc.includes('SEABED_CAUSTICS_DECL'));
  assert.ok(lookSrc.includes('SEABED_CAUSTICS_LIGHT'));
  assert.ok(lookSrc.includes('if (!low && uTime) s.uniforms.uCausticTime = uTime;'));
  assert.ok(lookSrc.includes('isM == 13 && vOP.y < 0.35 && vOP.y > -10.5'));
});

test('createCoastalMarineLife tiers instance counts safely for mobile vs PC High/Ultra and updates cleanly', () => {
  const makeFM = () => ({
    CO: { COAST_ON: true },
    TERRAIN: { rev: 1 },
    FOOT_SWIM: { seaY: 0 },
    waterAt(x, z, out) {
      out.k = 'sea';
      out.h = -3.6;
      return -3.6;
    },
  });

  for (const [quality, expectFish, expectRays, expectTurtles, expectShadows] of [
    ['low', 18, 2, 1, false],
    ['high', 40, 5, 3, true],
    ['ultra', 58, 8, 5, true],
  ]) {
    const root = new THREE.Group();
    const tick = createCoastalMarineLife({
      footRoot: root,
      FM: makeFM(),
      quality,
      footToHarbor: (x, z) => [x, z],
      waveHeight,
      clock: { value: 2.5 },
    });
    assert.equal(typeof tick, 'function');
    const fish = root.getObjectByName('coastal_tropical_fish');
    assert.equal(root.getObjectByName('coastal_stingrays'), undefined);
    assert.equal(root.getObjectByName('coastal_sea_turtles'), undefined);
    tick({ x: 0, y: 5, z: 0 }, 2.5);
    const rays = root.getObjectByName('coastal_stingrays');
    const turtles = root.getObjectByName('coastal_sea_turtles');
    const shadows = root.getObjectByName('coastal_marine_shadows');
    assert.ok(fish?.isInstancedMesh);
    assert.ok(rays?.isInstancedMesh);
    assert.ok(turtles?.isInstancedMesh);
    assert.equal(fish.instanceMatrix.count, expectFish);
    assert.equal(rays.instanceMatrix.count, expectRays);
    assert.equal(turtles.instanceMatrix.count, expectTurtles);
    assert.equal(Boolean(shadows), expectShadows);

    assert.equal(fish.visible, true);
    assert.equal(rays.visible, true);
    assert.equal(turtles.visible, true);
    assert.ok(fish.count > 0 && fish.count <= expectFish);
    assert.ok(rays.count > 0 && rays.count <= expectRays);
    assert.ok(turtles.count > 0 && turtles.count <= expectTurtles);
    if (shadows) {
      assert.equal(shadows.visible, true);
      assert.ok(shadows.count > 0);
    }

    // High altitude hides all coastal marine life
    tick({ x: 0, y: 40, z: 0 }, 3.0);
    assert.equal(fish.visible, false);
    assert.equal(rays.visible, false);
    assert.equal(turtles.visible, false);
    if (shadows) assert.equal(shadows.visible, false);
  }
});


import { createUnderwaterLook } from '../js/dock/underwaterLook.js';
import { createWakes } from '../js/wake.js';

test('ocean Phase 2 includes backlit crest SSS, storm foam streaks, clinging rock foam, and wet shoreline sand', () => {
  const high = createOcean('high'), ultra = createOcean('ultra');
  try {
    assert.ok(ultra.mesh.material.fragmentShader.includes('float sssGlow = crest'));
    assert.ok(high.mesh.material.fragmentShader.includes('float stormStreak = smoothstep'));
    assert.ok(high.mesh.material.fragmentShader.includes('float rockCollar ='));
    const lookSrc = fs.readFileSync(new URL('../js/island/look.js', import.meta.url), 'utf8');
    assert.ok(lookSrc.includes('float wetBand = (1.0 - smoothstep(0.15, 1.45, vOP.y))'));
  } finally {
    cleanOcean(high); cleanOcean(ultra);
  }
});

test('ship wakes have richer bubbling stern wash and longer trail life with zero extra buffers', () => {
  const w = createWakes('high', { value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] });
  try {
    assert.ok(w.mesh.material.fragmentShader.includes('float bubbleWash ='));
    assert.ok(w.mesh.material.fragmentShader.includes('float life = 4.2 + 5.2'));
  } finally {
    w.mesh.geometry.dispose(); w.mesh.material.dispose();
  }
});

test('underwater atmosphere adds bounded sun rays on both tiers, tiered particles, and surfacing lens droplets timer', () => {
  const makeScene = () => {
    const sc = new THREE.Scene();
    sc.fog = new THREE.FogExp2(0x24414d, 0.004);
    sc.background = new THREE.Color(0x88bbee);
    return sc;
  };
  const cam = { position: new THREE.Vector3(0, -2, 0) };
  const sky = { visible: true };
  const ocean = { material: new THREE.ShaderMaterial() };
  const hemi = { color: new THREE.Color(1, 1, 1), groundColor: new THREE.Color(0.3, 0.3, 0.3), intensity: 1 };
  const sun = { color: new THREE.Color(1, 1, 1), intensity: 1 };

  const scHigh = makeScene();
  const uHigh = createUnderwaterLook({ scene: scHigh, sky, ocean, hemi, sun, renderer: null, quality: 'high' });
  const fxHigh = scHigh.getObjectByName('underwater_atmosphere');
  assert.ok(fxHigh);
  assert.ok(fxHigh.getObjectByName('underwater_god_rays'));
  assert.ok(fxHigh.getObjectByName('underwater_particles'));

  // Mobile now gets the same one-draw shaft mesh, with fewer sheets.
  const scLow = makeScene();
  createUnderwaterLook({ scene: scLow, sky, ocean, hemi, sun, renderer: null, quality: 'low' });
  const fxLow = scLow.getObjectByName('underwater_atmosphere');
  assert.ok(fxLow);
  assert.ok(fxLow.getObjectByName('underwater_god_rays'));
  assert.ok(fxLow.getObjectByName('underwater_god_rays').geometry.attributes.position.count < fxHigh.getObjectByName('underwater_god_rays').geometry.attributes.position.count);
  assert.ok(fxLow.getObjectByName('underwater_particles'));

  // Submerge then surface -> triggers ~2.2s lens droplet timer
  uHigh.draw({ kind: 'sea', depth: 2.0 }, cam, 0.05, () => {});
  assert.equal(uHigh.getDropletRemaining(), 0);
  uHigh.draw({ kind: 'sea', depth: 0 }, cam, 0.05, () => {});
  assert.ok(uHigh.getDropletRemaining() > 2.0 && uHigh.getDropletRemaining() <= 2.2);
  uHigh.draw(null, cam, 0.1, () => {});
  assert.ok(uHigh.getDropletRemaining() < 2.15);
  assert.equal(fxHigh.visible, false);
});

test('lakes, lagoon, and river water have clear depth transparency, dual-layer caustics, and fuller fish shoals', () => {
  const rwSrc = fs.readFileSync(new URL('../js/island/riverWater.js', import.meta.url), 'utf8');
  assert.ok(rwSrc.includes('Animated sunlight caustics on shallow lakebed & riverbed'));
  const alpha=rwSrc.match(/float a = mix\(([.\d]+),\s*([.\d]+),\s*smoothstep\(([.\d]+),\s*([.\d]+),\s*d\)\);/);
  assert.ok(alpha,'bounded depth opacity formula is retained');
  const [,a0,a1,d0,d1]=alpha.map(Number);
  assert.ok(a0>=.15&&a0<=.24&&a1>=.8&&a1<=.9&&a1>a0&&d0>=0&&d1>d0&&d1<=4,'clear shallow/deep contrast');
  assert.ok(rwSrc.includes('nFish = low ? 5 : 8'));
  assert.ok(rwSrc.includes('maxRiverSchools = low ? 2 : 4'));
});
