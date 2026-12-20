import test from 'node:test'; import assert from 'node:assert/strict';
import { readFileSync } from 'fs';
const g = readFileSync(new URL('../js/pirateGear.js', import.meta.url), 'utf8');
test('gold crown velvet uses live hair colour, legacy beards keep their original fallback', () => {
  assert.match(g, /'hat:crown':\s*\['head', 'crown', \(g, c, p\) => \(\{ accent: crownHairHex\(p, g\) \}\)\]/);
  assert.match(g, /export function crownHairHex/);
  assert.match(g, /sampleLiveHairHex/);
  assert.match(g, /_bc\.set\(p\?\.v7 && p\.v8 && !p\.forCrew \? crownHairHex\(p, g\) : hairHexOf\(p, g\)\)/);
  assert.doesNotMatch(g, /'hat:crown_imperial':\s*\['head', 'crown_imperial', \(g, c, p\) => \(\{ accent:/);
});

test('openGoldCrown is applied only to the gold Pirate King crown (not the imperial)', () => {
  const src = readFileSync(new URL('../js/pirateItems.js', import.meta.url), 'utf8');
  assert.match(src, /function openGoldCrown\(/);
  assert.match(src, /function crownHairPad\(/);
  assert.match(src, /function crownHairlinePad\(/);
  assert.match(src, /function crownHairAttach\(/);
  assert.match(src, /if \(def\.id === 'crown'\) openGoldCrown\(p, it\)/);
  assert.match(src, /it\.hairPad/);
  assert.match(src, /if \(!p\.female\) return null/);
  assert.doesNotMatch(src, /if \(def\.id === 'crown_imperial'\) openGoldCrown/);
  assert.match(src, /function drop\(it\) \{[\s\S]*?for \(const ob of \[it\.obj, it\.decal, it\.hairPad\]\)[^\n]*ob\.parent\?\.remove\(ob\)/);
});
