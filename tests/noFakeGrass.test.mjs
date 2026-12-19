import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const foot = readFileSync(new URL('../js/island/foot.js', import.meta.url), 'utf8');
test('removes tall triangle grass without removing authored trees, shrubs or High wildflowers', () => {
  assert.doesNotMatch(foot, /\b(?:imGrass|GCAP|grassGeos|foot_grass)\b/);
  assert.match(foot, /const imFlow = low \? null : new THREE\.InstancedMesh\(shoreWildflowers\(\)/);
  assert.match(foot, /if \(imFlow && cam\.distanceTo\(lastG\) > 4\) \{ fillFlowers/);
  assert.match(foot, /coastalShrub/);
  assert.match(foot, /const rayTrees = .*firstTrunkHit/);
});
test('keeps existing flower position, density threshold, and floor exclusions', () => {
  const block = foot.slice(foot.indexOf('function fillFlowers'), foot.indexOf('// flames + flickering'));
  assert.match(block, /r >= 0\.04/);
  assert.match(block, /!grassOK\(x, z\)/);
  assert.match(block, /H\(x, z\) - 0\.05/);
  assert.match(block, /hash\(Math\.floor\(i \/ 6\), Math\.floor\(j \/ 6\)\)/);
});
