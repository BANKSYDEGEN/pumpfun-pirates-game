import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
test('V7 shopkeepers: lazy LOD build, idle clip, Low GLB, no shadows on LOW, no colliders', () => {
  const k = read('js/island/shopKeepers.js');
  assert.match(k, /lod\.addLevel\(new THREE\.Group\(\), low \? 38 : 60\)/);
  assert.match(k, /if \(!started && lod\.getCurrentLevel\(\) === 0\)/);
  assert.match(k, /clip: 'idle'/);
  assert.match(k, /pirateFigure\(\{ low: true/);
  assert.match(k, /o\.castShadow = o\.receiveShadow = false/);
  assert.doesNotMatch(k, /addBox\(/);
});
test('keepers at every shop that lacked one', () => {
  assert.match(read('js/onfoot/battle.js'), /addShopKeepers\(root, SH\.map/);
  assert.match(read('js/island/plazaShops.js'), /id === 'shop_clothes'\) addShopKeepers/);
  const inv = read('js/island/areas/invShops.js');
  for (const s of ['fish', 'market', 'antiques']) assert.match(inv, new RegExp(`shop: '${s}'`));
  assert.match(read('js/dock/pumpfun.js'), /pet_store_keeper_low/);
  assert.doesNotMatch(read('sw.js'), /shopKeepers/);
});
