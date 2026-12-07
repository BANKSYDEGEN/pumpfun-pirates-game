import test from 'node:test'; import assert from 'node:assert/strict';
import { readFileSync } from 'fs';
const g = readFileSync(new URL('../js/pirateGear.js', import.meta.url), 'utf8');
test('gold crown velvet uses live hair colour (V7 texture / swatch), beards stay on hairHexOf', () => {
  assert.match(g, /'hat:crown':\s*\['head', 'crown', \(g, c, p\) => \(\{ accent: crownHairHex\(p, g\) \}\)\]/);
  assert.match(g, /export function crownHairHex/);
  assert.match(g, /sampleLiveHairHex/);
  assert.match(g, /_bc\.set\(hairHexOf\(p, g\)\)/);
  assert.doesNotMatch(g, /'hat:crown_imperial':\s*\['head', 'crown_imperial', \(g, c, p\) => \(\{ accent:/);
});
