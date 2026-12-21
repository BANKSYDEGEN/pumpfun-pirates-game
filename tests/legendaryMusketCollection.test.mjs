import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MUSKETS,musketForKey} from '../js/legendary/firearms.js';
import {LEGENDS,relicForKey} from '../js/legendary/collection.js';
import {itemInfo,muskKeyAt} from '../js/inventory/catalog.js';
import {itemImg} from '../js/inventory/itemArt.js';
import {shortName,collectionRows} from '../js/inventory/ui.js';

test('Legendary musket names, levels and art survive upgrades on every model', () => {
  assert.deepEqual(MUSKETS.map(g=>g.name), ['Cindermaw','Riptide','Nightwatch','Soulcatcher']);
  assert.equal(new Set(MUSKETS.map(g=>g.art)).size,4);
  for (const design of MUSKETS) {
    assert.equal(design.key,muskKeyAt(design.base,16));
    for(let lv=1; lv<=20; lv++){
      const key=muskKeyAt(lv<16?design.physical:design.base,lv), info=itemInfo(key);
      assert.equal(info.slot,'musket');
      assert.equal(info.level,lv);
      assert.equal(relicForKey(key),null);
      if(lv<16) {
        assert.equal(musketForKey(key),null);
        assert.notEqual(shortName(info),design.name);
        assert.match(itemImg(key,info),/\/wpn_musket_/);
      } else {
        assert.equal(musketForKey(key),design);
        assert.equal(info.antiques,5000);
        assert.equal(info.name,design.name+' · Lv '+lv);
        assert.equal(shortName(info),design.name);
        assert.equal(itemImg(key,info),design.art);
      }
    }
  }
});

test('The collection uses the four packaged WebP portraits', () => {
  for (const {art} of MUSKETS) {
    const bytes=readFileSync(new URL(art));
    assert.equal(bytes.toString('ascii',0,4),'RIFF');
    assert.equal(bytes.toString('ascii',8,12),'WEBP');
  }
});

test('Legendary designs exclude special store weapons, malformed levels and other slots', () => {
  for (const key of [null, '', 'val:acc_scope', ...LEGENDS.map(l=>l.key),
    'wpn:musket:blunder_gold:legendary', 'wpn:musket:rusty:legendary',
    ...['15','16','21','017','18:20'].map(n=>'wpn:musket:bone:legendary:'+n)])
    assert.equal(musketForKey(key),null);
  const key='wpn:musket:rusty:legendary';
  assert.equal(shortName(itemInfo(key)),'Rusty Musket');
  assert.match(itemImg(key,itemInfo(key)),/wpn_musket_rusty_legendary\.webp$/);
});

test('A model counts once across copies and levels, with the equipped copy highlighted', () => {
  const row=(item,qty=1)=>({item,qty});
  const a=muskKeyAt('relic_blunder',17), b=muskKeyAt('relic_blunder',20), c=muskKeyAt('relic_bone',19);
  const bag={items:[row(b),row(a,2),row(c),row(muskKeyAt('relic_dragoon',16),0),
    row(muskKeyAt('navy',20)),row(LEGENDS[0].key),row(LEGENDS[3].key,5)],
    equipped:{musket:a,sword:LEGENDS[3].key}};
  const copies=slot=>collectionRows(bag,slot).filter(r=>r.copy);
  assert.equal(copies('sword').length,2);
  assert.equal(copies('sword').find(r=>r.copy.active).piece.key,LEGENDS[3].key);
  assert.equal(copies('musket').length,2);
  assert.deepEqual(copies('musket').find(r=>r.piece.base==='relic_blunder').copy,{active:true,level:17});
  bag.items.reverse();
  assert.equal(copies('musket').find(r=>r.copy.active).copy.level,17);
  bag.equipped={};
  assert.deepEqual(copies('musket').find(r=>r.piece.base==='relic_blunder').copy,{active:false,level:20});
  bag.items=[];
  assert.equal(copies('musket').length,0);
  assert.equal(copies('sword').length,0);
});

test('Ordinary upgraded guns are not relics and cannot be renamed',()=>{for(const design of MUSKETS)for(let lv=16;lv<=20;lv++){const k=muskKeyAt(design.physical,lv);assert.equal(musketForKey(k),null);assert.notEqual(itemInfo(k).name,design.name+' · Lv '+lv);assert.ok(!itemImg(k,itemInfo(k)).includes('arm_'));}for(const design of MUSKETS)assert.equal(itemInfo(muskKeyAt(design.base,15)),null);});
