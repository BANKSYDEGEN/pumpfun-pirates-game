import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {LEGENDS,relicForKey} from '../js/legendary/collection.js';
import {itemInfo} from '../js/inventory/catalog.js';
import {itemImg} from '../js/inventory/itemArt.js';
test('Legendary sword names, item art, and dig reveals share the same four keys',()=>{
  assert.equal(new Set(LEGENDS.map(l=>l.key)).size,4);
  for(const l of LEGENDS){
    const info=itemInfo(l.key);
    assert.equal(info.slot,'sword');
    assert.equal(info.name,l.name);
    assert.equal(info.rarity,'legendary');
    assert.equal(info.antiques,5000);
    assert.equal(itemImg(l.key,info),l.art);
    assert.equal(readFileSync(new URL(l.art)).toString('ascii',8,12),'WEBP');
    assert.equal(relicForKey(l.key),l);
    for (const r of ['common','rare','epic']){
      const key=l.key.replace('legendary',r),i=itemInfo(key);
      assert.equal(relicForKey(key),null);
      assert.notEqual(i.name,l.name);
      assert.doesNotMatch(itemImg(key,i),/relic_/);
    }
  }
  for(const id of ['wpn:musket:bone:legendary','wpn:sword:blade_gold:legendary','val:golden_idol',null])assert.equal(relicForKey(id),null);
});
