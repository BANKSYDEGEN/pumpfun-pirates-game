import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { itemInfo } from '../js/inventory/catalog.js';
import '../js/inventory/islandGoods.js';
import { itemGuide } from '../js/inventory/itemGuide.js';
import { shownSlots, bindCopies, stackCopies, available, intInRange, listingPrice, weaponReadout } from '../js/inventory/pack.js';
import { itemCard } from '../js/inventory/packPanel.js';

const slot=(key,n,qty=n,tradeable=qty)=>({s:{key,info:itemInfo(key),qty,tradeable},n});
test('sort and filters retain true indices, split sizes and empty slots',()=>{
  const a=[slot('val:ruby',2,6),null,slot('val:ruby',4,6),slot('wpn:sword:bone:legendary',1),slot('fish:koi',1)];
  const before=structuredClone(a);
  const idx=opt=>shownSlots(a,opt).map(x=>x.i);
  assert.deepEqual(idx({sort:'desc'}),[3,4,0,2,1]);
  assert.deepEqual(idx({sort:'value'}),[3,0,2,4,1]);
  assert.deepEqual(idx({sort:'count'}),[2,0,3,4,1]);
  assert.deepEqual(idx({group:'star',pins:new Set(['val:ruby'])}),[0,2]);
  assert.deepEqual(idx({group:'catch',query:'epic Fish Market',guide:itemGuide}),[4]);
  assert.deepEqual(idx({}),[0,1,2,3,4]);
  assert.deepEqual(a,before);
});
test('location search distinguishes two charts and finds island activities',()=>{
  const a=[slot('map:one',1),slot('map:two',1),slot('isl:island_cane',8)];
  a[0].s.chart={title:'West Inlet',code:'Site 05'};
  a[1].s.chart={title:'East Bay',code:'Site 13'};
  assert.deepEqual(shownSlots(a,{query:'SITE 13'}).map(x=>x.i),[1]);
  assert.deepEqual(shownSlots(a,{query:'Rum Works',guide:itemGuide}).map(x=>x.i),[2]);
});
test('copy bindings survive reordered server records, retire missing ids and ignore equipped weapons',()=>{
  const k='wpn:musket:navy:rare';
  const guns=['A','B','C','D'].map((gid,i)=>({place:i===2?'equip':'bag',gid,item:k}));
  const order=[{k,n:1},null,{k,n:1,gid:'A'},{k,n:1,gid:'stale'}];
  bindCopies(order,guns);
  assert.deepEqual(order.map(x=>x?.gid),['B',undefined,'A','D']);
  bindCopies(order,guns.reverse());
  assert.deepEqual(order.map(x=>x?.gid),['B',undefined,'A','D']);
  bindCopies(order,[...guns.slice(0,2)]);
  assert.deepEqual(order.map(x=>x?.gid),[undefined,undefined,undefined,'D']);
});
test('merge uses earliest physical stack only and conserves every copy',()=>{
  const keys=['val:ruby','wpn:musket:navy:rare','map:x','par:y'];
  const order=keys.concat(keys).map(k=>({k,n:1}));
  const {out,merged}=stackCopies(order);
  assert.equal(merged,1);
  assert.equal(out[0].n,2);assert.equal(out[4],null);
  assert.equal(order[0].n,1);assert.equal(order[4].n,1);
  assert.equal(out.reduce((a,e)=>a+(e?.n||0),0),8);
});
test('quantity uses selected stack for gifts and earned copies for trade',()=>{
  const {s}=slot('fish:carp',4,1200,8);
  assert.equal(available(s,4,'bag'),4);
  assert.equal(available(s,1200,'bag'),999);
  assert.equal(available(s,1200,'market'),8);
  assert.equal(available({...s,tradeable:0},1200,'fish'),0);
  assert.equal(available({...s,tradeable:1200},1200,'fish'),1200);
  assert.equal(available({...s,tradeable:1200},1200,'market'),999);
  assert.equal(available(slot('wpn:sword:bone:rare',3,3,0).s,3,'bag'),1);
});
test('zero, fractional, huge and exponent values cannot be submitted',()=>{
  for(const x of [0,1.2,-1,'','2e2','NaN',4294967396])assert.equal(intInRange(x,1,999),null);
  for(const x of [9,'4294967396','11.1','1000001','-100'])assert.equal(listingPrice(x),null);
  assert.equal(listingPrice('1000000'),1000000);assert.equal(listingPrice('10'),10);
});
test('stats include level and attachments, respect disabled weapon bonuses',()=>{
  const musket=itemInfo('wpn:musket:dragoon:legendary:20');
  const r=(flags,acc)=>weaponReadout(musket,flags,acc).map(x=>x[1]);
  assert.deepEqual(r({weapon_stats:false,musket_levels:true}),[19,60,1.25,.55]);
  const base=r({musket_levels:true}), mod=r({musket_levels:true},{scope:1,horn:1});
  assert.equal(base[0],21);assert.ok(mod[2]<base[2]&&mod[3]<base[3]);
  assert.deepEqual(weaponReadout(itemInfo('wpn:sword:bone:legendary')).map(x=>x[1]),[21,2.675,.506]);
});
test('custom names and chart clues are escaped in the selected item panel',()=>{
  const s=slot('map:a',1).s;s.chart={title:'<img onerror="alert(1)">',code:'North',clue:'<b>danger</b>'};
  const html=itemCard({s,n:1,art:'',flags:{},all:[]});
  assert.doesNotMatch(html,/<img|<b>danger/);assert.match(html,/&lt;img/);
});
test('preload list and offline cache both cover new inventory imports',()=>{
  for (const f of ['../js/preloadList.js','../sw.js']){
    const text=fs.readFileSync(new URL(f,import.meta.url),'utf8');
    for(const name of ['pack','itemGuide','packPanel','packStyle'])assert.ok(text.includes('js/inventory/'+name+'.js'));
  }
});
