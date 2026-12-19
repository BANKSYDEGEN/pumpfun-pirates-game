import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const src = f => readFileSync(new URL('../'+f,import.meta.url),'utf8');
test('only collision-backed procedural cliffs feed the visible island spot registry',()=>{
  const foot=src('js/island/foot.js');
  const a=foot.indexOf('const solidCliffs = []'), b=foot.indexOf('const colliderBucket',a);
  assert.ok(a>=0 && b>a);
  const block=foot.slice(a,b);
  assert.match(block,/for \(const t of spots\.cliffs\) if \(okAt\(t\[0\], t\[2\]\)\)\s*\{\s*addCirc\(t\[0\], t\[2\], 0\.35 \* \(3\.2 \+ t\[3\] \* 4\.2\)\);\s*solidCliffs\.push\(t\);/);
  assert.match(block,/spots\.cliffs = solidCliffs;/);
  assert.match(block,/treeColliders\.set\(/);
});
test('only the old decorative wet-rock layer is retired from Lagoon art',()=>{
  const lagoon=src('js/island/areas/lagoonArt.js');
  assert.doesNotMatch(lagoon,/function wetRocks\(|lagoon_wet_rocks/);
  assert.match(lagoon,/function waterfallFX\(/);
});
