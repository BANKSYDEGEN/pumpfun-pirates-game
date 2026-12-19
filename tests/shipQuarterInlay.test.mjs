import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { quartersCompassInlay } from '../js/dock/shipHull.js';

test('compass inlay fits the clear floor between rug and stern gallery at less than 270 triangles', () => {
  let triangles = 0;
  const pieces = quartersCompassInlay();
  assert.equal(pieces.length, 35);
  for (const g of pieces) {
    triangles += (g.index?.count || g.attributes.position.count) / 3;
    g.computeBoundingBox();
    const { min, max } = g.boundingBox;
    assert.ok(min.x > -0.82 && max.x < 0.82);
    // Rug ends at -2.45; stern gallery collider starts at -4.625.
    assert.ok(min.z > -4.625 && max.z < -2.45);
    assert.ok(Math.abs(max.y-min.y) < 1e-5);
    assert.equal(g.attributes.normal.getY(0).toFixed(3), '1.000');
    g.dispose();
  }
  assert.ok(triangles < 270);
});

test('only Ultra adds decor and it reuses the brass frame draw, not room gameplay', () => {
  const src=readFileSync(new URL('../js/dock/shipHull.js',import.meta.url),'utf8');
  const gate=src.slice(src.indexOf('if (!low && gfxFlags.ultra)'),src.indexOf('const nonIndexedFrames'));
  assert.match(gate,/frameGeos\.push\(\.\.\.quartersCompassInlay\(\)\)/);
  assert.doesNotMatch(gate,/colliders|spots|openFor|geometry\.dispose/);
  assert.match(src,/mergeGeometries\(nonIndexedFrames, false\), M.gold, 'qs_frames'/);
});
