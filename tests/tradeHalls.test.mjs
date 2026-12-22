import './helpers/threeRegister.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {TRADE_ROW_ON, TRADE_SITES, TRADE_Z} from '../js/island/tradeConfig.js';
import {createTradeRow} from '../js/island/tradeRow.js';
import {t2w, t2wYaw} from '../js/island/coast.js';
import {OUTFIT_STORE} from '../js/island/outfitStore.js';
import {SHIP_STORE} from '../js/island/shipStore.js';
import {FISH_MARKET, MARKET_DOOR, STREET_Y, HALLS} from '../js/island/plazaTown.js';
import {HARBOR_MODULES} from '../js/preloadList.js';

test('the waterfront plots retain their original centers and widths',()=>{
  assert.ok(TRADE_ROW_ON);
  const plots=[OUTFIT_STORE,SHIP_STORE,FISH_MARKET,HALLS.find(h=>h.market)];
  assert.equal(TRADE_Z,FISH_MARKET.lz);
  assert.equal(plots[3].lx,MARKET_DOOR.lx);
  assert.deepEqual(TRADE_SITES.map(p=>[p.lx,p.w]),plots.map(p=>[p.lx,p.w]));
});
const titles=[['CLOTHING','ACCESSORIES'],['SHIP STORE','OTTO · SHIPWRIGHT','HULL TIMBER','CANVAS & RIGGING','FITTINGS','YARD SUPPLIES'],['FISH MARKET','SELL FISH'],['MARKETPLACE','TRADE']];
for(const low of [true,false])test('single-batch shop surfaces load in stages, low='+low,()=>{
  const root=new T.Group(),row=createTradeRow(root,low,STREET_Y);
  assert.equal(root.children.length,4);
  for(const h of row.halls){
    assert.equal(h.room,null);
    assert.ok(h.shell.visible);
    const [x,z]=t2w(h.site.lx,TRADE_Z);
    assert.deepEqual(h.anchor.position.toArray(),[x,STREET_Y,z]);
    assert.equal(h.anchor.rotation.y,t2wYaw(0));
  }
  row.update(row.halls[1].anchor.position,1);
  assert.equal(row.halls.filter(h=>h.room).length,1);
  assert.ok(row.halls[1].room&&!row.halls[1].shell.visible);
  row.update(new T.Vector3(),1.5,true);
  for(const [j,h] of row.halls.entries()){
    assert.ok(!h.shell.visible&&h.room.visible);
    for(const t of titles[j])assert.ok(h.room.userData.signs.includes(t),t);
    for(const m of [h.room,h.shell]){
      const g=m.children[0].geometry;
      const count=g.attributes.position.count;
      assert.ok(count>300&&g.index.count%3===0);
      assert.ok(g.index.count/3<=(m===h.shell?(low?6200:12300):low?14500:41000),h.site.id);
      assert.ok(g.index.array.every(a=>a<count));
      for(const a of Object.values(g.attributes)){
        assert.equal(a.count,count);
        assert.ok(a.array.every(Number.isFinite));
      }
      g.computeBoundingBox();
      assert.ok(g.boundingBox.max.x<=h.site.w/2+.5&&g.boundingBox.min.x>=-h.site.w/2-.5);
      assert.ok(g.boundingBox.max.y>7);
      assert.ok(g.attributes.aLamp.array.some(a=>a>0));
      assert.equal(g.attributes.aCourt.itemSize,3);
    }
  }
  row.update(new T.Vector3(),2);
  assert.ok(row.halls.every(h=>h.shell.visible&&!h.room?.visible));
});
test('shop modules are warmed for sailing and available offline',()=>{
 const sw=readFileSync(new URL('../sw.js',import.meta.url),'utf8');
 for(const name of ['atelierHall','fishHall','exchangeHall','shipwrightHall','tradeKit','tradeFigures','tradeConfig','tradeRow']){
   const path='js/island/'+name+'.js';
   assert.equal(HARBOR_MODULES.filter(p=>p===path).length,1);
   assert.ok(sw.includes('./'+path));
 }
});
