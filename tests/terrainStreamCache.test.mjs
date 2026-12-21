import test from 'node:test';
import assert from 'node:assert/strict';
import './helpers/threeRegister.mjs';
const { createTerrainStream, SKULL } = await import('../js/island/foot.js');

function fixture(low) {
  let reads = 0, builds = 0, disposed = 0;
  const chunks = Array.from({length: 25}, (_, n) => {
    const ci = n % 5, cj = Math.floor(n / 5);
    return {
      ci, cj, get cx() { reads++; return (ci - 2) * 320; }, cz: (cj - 2) * 320,
      skullBackdrop: Math.abs(ci - 2) + Math.abs(cj - 3) <= 1,
      urban: ci === 0 && cj === 2, lod: -1, geos: {}, mesh: { visible: false },
    };
  });
  const stream = createTerrainStream({
    low, chunks, paceColdChunks: low, VIEW_R: low ? 560 : 1100,
    LODS: low ? [[0,2],[150,4],[330,8]] : [[0,1],[110,2],[300,4],[560,8]],
    build(ci,cj,step) { builds++; return { step, dispose() { disposed++; } }; },
  });
  return { chunks, stream, get reads() { return reads; }, get builds() { return builds; },
    snapshot: () => [builds, disposed, ...chunks.map(c => [c.mesh.visible,c.lod,c.mesh.geometry?.step,Object.keys(c.geos)])] };
}

for (const low of [true, false]) {
  test('settled terrain skips scans while idle but responds to edits, fog and mode changes, Low=' + low, () => {
    const f = fixture(low), cam = {x: -533, z: -50};
    f.stream(cam, false, 0);
    if (low) assert.ok(f.builds > 0 && f.builds <= 3);
    for (let i=0; i<20; i++) f.stream(cam, false, 0);
    const before = f.reads, first = f.chunks.find(c => c.mesh.visible);
    assert.ok(f.builds > 3, 'all pending work continues after a stationary spawn');
    for (let i=0; i<300; i++) f.stream(cam, false, 0);
    assert.equal(f.reads, before);
    first.mesh.visible = false;
    assert.equal(f.stream(cam, false, 0), true);
    assert.equal(first.mesh.visible, true);
    f.stream(cam, false, 1);
    assert.ok(f.reads > before);
    f.stream(cam, true, 1);
    assert.ok(f.chunks.every(c => c.mesh.visible));
    f.stream(cam, false, 1);
    assert.ok(f.chunks.some(c => !c.mesh.visible || c.lod !== 4));
  });

  test('cached and forced scans agree through walking, LOD edges, map and offshore teleports, Low=' + low, () => {
    const cached = fixture(low), forced = fixture(low);
    let rev = 0;
    function compare(x, z, all = false) {
      const cam = {x, z};
      assert.equal(cached.stream(cam, all, 1), forced.stream(cam, all, ++rev));
      assert.deepEqual(cached.snapshot(), forced.snapshot());
    }
    for (let i=0; i<20; i++) compare(-533,-50);
    const a = cached.reads, b = forced.reads;
    for (let i=0; i<300; i++) compare(-533 + i*.05,-50 + Math.sin(i/16)*.3);
    const fast = cached.reads - a, reference = forced.reads - b;
    console.log({low, walkingFrames:300, cachedCenterReads:fast, forcedCenterReads:reference});
    assert.ok(fast < reference / 4);
    for (const r of [270,310,460,490,720,810,920,1260,1480]) {
      for (const delta of [-.001,0,.001,20,-12]) compare(r+delta,0);
    }
    for (let i=0; i<250; i++) compare(SKULL.x + 910 + i*.08, SKULL.z);
    compare(0,0,true);
    compare(3800,1400);
    for (let i=0; i<60; i++) compare(-530,-50);
  });
}
