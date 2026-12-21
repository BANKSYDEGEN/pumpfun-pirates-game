import test from 'node:test';
import assert from 'node:assert/strict';
import { itemInfo, MARKET } from '../js/inventory/catalog.js';
import '../js/inventory/islandGoods.js';
import { getPackPreferences, setPackPreferences } from '../js/inventory/packPreferences.js';
import { browseRows, counterPrice, saleLimit, normalizeListings, marketLimits, saleQuote } from '../js/inventory/trade.js';

const row=(key,qty=1,extra={})=>({key,qty,tradeable:qty,info:itemInfo(key),name:itemInfo(key).name,...extra});
const data={flags:{test_only_lock:true},equipped:{sword:'wpn:sword:cutlass:common'}};
test('trade eligibility excludes stored purchases, locked kits, and the last equipped copy',()=>{
  assert.equal(saleLimit(row('val:ruby',6,{tradeable:4,kit:3}),'antiques',data),1);
  assert.equal(saleLimit(row('val:ruby',6,{tradeable:0}),'market',data),0);
  assert.equal(saleLimit(row(data.equipped.sword),'market',data),0);
  assert.equal(saleLimit(row(data.equipped.sword,3),'market',data),1);
  assert.equal(saleLimit(row('val:ruby',6,{tradeable:4,kit:3}),'antiques',{...data,flags:{}}),4);
  assert.equal(saleLimit(row('par:00000000-0000-4000-a000-000000000000'),'market',{...data,parrotEquipped:'00000000-0000-4000-a000-000000000000'}),0);
});
test('market and island moves are bounded independently of fish stack sales',()=>{
  assert.equal(saleLimit(row('fish:carp',1602),'market',data),999);
  assert.equal(saleLimit(row('fish:carp',1602),'fish',data),1602);
  assert.equal(saleLimit(row('isl:reserve_spiced_rum',1602),'antiques',data),999);
  assert.equal(counterPrice(row('val:musket_parts'),'antiques'),0);
  assert.equal(counterPrice(row('val:ruby'),'fish'),0);
  assert.equal(counterPrice(row('val:ruby'),'antiques'),2000);
  assert.ok(counterPrice(row('isl:reserve_spiced_rum'),'antiques')>0);
});
test('lot totals are never multiplied twice, optional fee rounds down, net matches total without fee',()=>{
  const opt={qty:'4',price:'143',limit:6,listing:true,fee:true};
  assert.deepEqual(saleQuote(opt),{count:4,amount:143,cut:7,net:136,each:35.75});
  assert.equal(saleQuote({...opt,fee:false}).net,143);
  assert.equal(saleQuote({...opt,listing:false,unit:500}).net,2000);
  for(const qty of ['0','2.5',-1,7,'2e0',null])assert.ok(saleQuote({...opt,qty}).error);
  for(const price of ['0',' ',9,'1.6','3e3',1000001])assert.ok(saleQuote({...opt,price}).error);
  for(const price of [10,1000000])assert.equal(saleQuote({...opt,price}).amount,price);
  assert.deepEqual(marketLimits({maxActive:-3,maxPrice:0,feePct:101}),{minPrice:MARKET.minPrice,maxPrice:MARKET.maxPrice,maxActive:MARKET.maxActive,feePct:MARKET.feePct});
});
test('unknown or malformed listings cannot generate commands and valid charts stay visible',()=>{
  const valid={item:'val:ruby',id:2,qty:2,price:600};
  const listings=[valid,null,valid,{...valid,id:5,qty:0},{...valid,id:6,price:1.1},{...valid,id:7,item:'val:unreleased'},
    {...valid,id:0},{...valid,id:'8',item:'map:ba5e-12'},{...valid,id:9,item:'wpn:musket:relic_navy:legendary:18'}];
  assert.deepEqual(normalizeListings(listings,itemInfo).map(x=>x.id),[2,8,9]);
});
test('seller and rarity search, budget, pin filters, per-item and lot sorts preserve the source order',()=>{
  const lot=(id,key,price,n,seller)=>row(key,n,{price,listing:{id,seller}});
  const list=[lot(7,'val:ruby',2000,4,'Long Finn'),lot(1,'val:diamond',1500,1,'Anne'),lot(2,'fish:carp',1600,2,'Finn')];
  const selected=o=>browseRows(list,o).map(r=>r.listing.id);
  assert.deepEqual(selected({}),[1,2,7]);
  assert.deepEqual(selected({sort:'unit'}),[7,2,1]);
  assert.deepEqual(selected({query:'long finn rare'}),[7]);
  assert.deepEqual(selected({group:'catch'}),[2]);
  assert.deepEqual(selected({funds:1500}),[1]);
  assert.deepEqual(selected({group:'star',pins:new Set(['val:ruby'])}),[7]);
  assert.deepEqual(list.map(r=>r.listing.id),[7,1,2]);
});
test('pins and locks are case insensitive by pirate and survive unavailable local storage in memory',()=>{
  const opts={locks:new Set(['val:ruby']),pins:new Set(['fish:carp']),sort:'name'};
  setPackPreferences('Anne',opts);
  assert.deepEqual(getPackPreferences('ANNE'),opts);
  assert.equal(getPackPreferences('Rook').locks.size,0);
  getPackPreferences('Anne').locks.clear();
  assert.equal(getPackPreferences('anne').locks.size,1);
});
