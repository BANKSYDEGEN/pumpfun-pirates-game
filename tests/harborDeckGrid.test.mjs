import test from 'node:test';
import assert from 'node:assert/strict';
import './helpers/threeRegister.mjs';
const { createHarborDeckLookup } = await import('../js/dock/world.js');
const { eastPort } = await import('../js/dock/eastPort.js');
const CO = await import('../js/island/coast.js');
const PV = await import('../js/island/plazaTown.js');

// Independent full scan of the old floor rules. Check exact heights (including
// null for open water) across both docks and the offset boardwalk connectors.
function scan(decks, x, z) {
  let top = null;
  for (const d of decks) {
    const dx = x - d.x, dz = z - d.z, c = Math.cos(d.yaw), s = Math.sin(d.yaw);
    const along = dx * s + dz * c, across = dx * c - dz * s;
    if (d.section) {
      if (Math.abs(along) > d.hl + 1e-5) continue;
      const j = d.section, t = Math.max(0, Math.min(1, (along + d.hl) / (2 * d.hl)));
      if (-across < j.minA + t * (j.minB - j.minA) + .35 ||
          -across > j.maxA + t * (j.maxB - j.maxA) - .35) continue;
      top = Math.max(top ?? -Infinity, j.ya + t * (j.yb - j.ya));
    } else if (Math.abs(along) <= d.hl && Math.abs(across) <= d.hw - .35) {
      top = Math.max(top ?? -Infinity, d.y);
    }
  }
  return top;
}

test('harbor deck grid matches the full scan at pier edges, joins and crossing decks', () => {
  const town = (x, z) => CO.toHarbor(...CO.t2w(x, z));
  const decks = [
    ...PV.harborParts(town, CO.t2wYaw).decks,
    ...eastPort(CO.toHarbor).decks,
    { x: -32, z: -16, yaw: .63, hl: 58, hw: 4, y: 2 },
    { x: -32, z: -16, yaw: -.73, hl: 24, hw: 6, y: 4 },
  ];
  const deckAt = createHarborDeckLookup(decks);
  assert.equal(deckAt(-32, -16), 4);
  assert.equal(deckAt(2500, 2500), null);
  assert.ok(decks.some(d => d.section));
  for (const d of decks) {
    const c = Math.cos(d.yaw), s = Math.sin(d.yaw);
    const widths = d.section ? [-d.section.maxA, -d.section.maxB, -d.section.minA, -d.section.minB] : [-d.hw, d.hw];
    for (const along of [-d.hl - .00002, -d.hl, -d.hl / 2, 0, d.hl / 2, d.hl, d.hl + .000005, d.hl + .00002]) {
      for (const across of [0, ...widths.flatMap(w => [w, w + .35, w - .35, w + .36, w - .36])]) {
        const x = d.x + along * s + across * c, z = d.z + along * c - across * s;
        assert.equal(deckAt(x, z), scan(decks, x, z), d.id);
      }
    }
  }
});
