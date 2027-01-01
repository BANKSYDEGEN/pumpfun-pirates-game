import assert from 'node:assert/strict';
import test from 'node:test';
import {accessoryChipsFor,accessorySubchipsFor,dressChipsFor,kitMatchesTrim,VENDORS} from '../js/shopCatalog.js';
import {adoptCollection,collectionFromCatalog,confirmedRod,confirmedRodOwned,confirmedScuba,confirmedScubaOwned,collectionRows,sanitizeCollectionGear} from '../js/collectionAuthority.js';
import {PORTABLE_FISHING_CONFIG} from '../supabase/functions/pvp/fishing.ts';

const trim=['privateer_belt','privateer_sash','privateer_chain'];
const pole=PORTABLE_FISHING_CONFIG.sku;
const diving='gear:scuba:scuba_kit';
const catalog={
  version:2,tag:'privateers-scuba-v1',collections:{privateers:true,scuba:true,fishing_pole:true},
  slots:{trim:['none',...trim],crewtrim:['none',...trim],scuba:['none','scuba_kit'],rod:['none','fishing_pole']},
  items:Object.fromEntries([...trim.map(id=>['gear:trim:'+id,{price:800}]),[diving,{price:4100}],[pole,{price:PORTABLE_FISHING_CONFIG.price}]]),
  portableFishing:PORTABLE_FISHING_CONFIG
};
const owned=[diving,pole,...trim.map(x=>'gear:trim:'+x)];
const st={source:'live',owned:{gear:owned},collection:collectionFromCatalog(catalog,{scuba:'scuba_kit',rod:'none',trim:'privateer_belt',crewtrim:'privateer_chain'},owned)};
for(const [vendor,slot] of [['wardrobe','trim'],['crew','crewtrim']]){
  test(vendor+' keeps physical outfits in the familiar group order with trim nested',()=>{
    const groups=dressChipsFor([...VENDORS[vendor].slots,slot]);
    assert.deepEqual(groups.map(x=>x.key),['hat','shirt','pants','shoes','accessories',...(vendor==='wardrobe'?['flag','figure']:[])]);
    const sub=accessorySubchipsFor(groups.find(g=>g.key==='accessories').slots);
    assert.deepEqual(sub.slice(-2),[{key:'belts',label:'Belts',slot},{key:'necklaces',label:'Necklaces',slot}]);
    const rows=collectionRows(st,vendor==='crew').filter(x=>x.slot===slot);
    assert.deepEqual(rows.filter(x=>kitMatchesTrim(x,'belts')).map(x=>x.id),['none','privateer_belt','privateer_sash']);
    assert.deepEqual(rows.filter(x=>kitMatchesTrim(x,'necklaces')).map(x=>x.id),['none','privateer_chain']);
    assert.equal(st.collection.equipped[slot],vendor==='crew'?'privateer_chain':'privateer_belt');
  });
}
test('Accessories Store keeps one authorized catalog item per SKU; Gilly keeps both real utility product tabs',()=>{
  const chips=accessoryChipsFor([...VENDORS.accessories.slots,'trim']);
  assert.deepEqual(chips.slice(-2).map(x=>[x.key,x.slots[0]]),[['belts','trim'],['necklaces','trim']]);
  assert.deepEqual(dressChipsFor(VENDORS.gilly.slots).map(x=>x.label),['Diving','Fishing']);
  const rows=collectionRows(st);
  assert.equal(rows.find(x=>x.id==='fishing_pole').price,PORTABLE_FISHING_CONFIG.price);
  assert.equal(rows.find(x=>x.id==='scuba_kit').price,4100);
});
test('kit and pole retain independent confirmed ownership, manual pole equip and account revocation',()=>{
  adoptCollection(st.collection,owned);
  assert.equal(confirmedScubaOwned(),true);
  assert.equal(confirmedScuba(),true);
  assert.equal(confirmedRodOwned(),true);
  assert.equal(confirmedRod(),false);
  const next=collectionFromCatalog(catalog,{scuba:'scuba_kit',rod:'fishing_pole'},owned);
  adoptCollection(next,owned);
  assert.equal(confirmedRod(),true);
  assert.equal(confirmedScuba(),true);
  adoptCollection(next,[]);
  assert.equal(confirmedRodOwned(),false);
  assert.equal(confirmedScubaOwned(),false);
  adoptCollection(null,[]);
});

test('identity-scoped utility receipts do not survive a verified owner transition',()=>{
  let signedScope='returning owner';
  const next=collectionFromCatalog(catalog,{scuba:'scuba_kit',rod:'fishing_pole'},owned);
  adoptCollection(next,owned,false,()=>signedScope==='returning owner');
  assert.equal(confirmedRod(),true);
  assert.equal(confirmedScuba(),true);
  signedScope='another account';
  assert.equal(confirmedRodOwned(),false);
  assert.equal(confirmedScubaOwned(),false);
  assert.deepEqual(sanitizeCollectionGear({rod:'fishing_pole',scuba:'scuba_kit'}),{rod:'none',scuba:'none'});
  signedScope='returning owner';
  assert.equal(confirmedRodOwned(),false,'a revoked receipt never resurrects without a new verification');
  adoptCollection(next,owned);
  assert.equal(confirmedRod(),true);
  assert.equal(confirmedScuba(),true);
  adoptCollection(null);
});
