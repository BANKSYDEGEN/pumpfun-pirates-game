import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {STOREFRONTS,SHOPS_OUTSIDE,signList} from '../js/island/plazaTown.js';
import {PET_SHOP} from '../js/pumpfun/site.js';
import {mapLandmarks} from '../js/mapLandmarks.js';
test('waterfront outfit and ship vendors retain their building numbers after the Pet Store moved uphill',()=>{
 const row=[...STOREFRONTS].sort((a,b)=>a.lx-b.lx);
 assert.deepEqual(row.map(s=>s.id),['shop_clothes','shop_crew','shop_upgrades','shop_ships']);
 assert.deepEqual(row.map(s=>s.lx),[-49,-38.5,20.5,32]);
 const buildings=JSON.parse(readFileSync(new URL('../assets/island/building_numbers.json',import.meta.url))).buildings;
 for(const [id,x,width] of [['outfit_store',-44,20],['ship_store',26,22]]){
   const b=buildings.find(b=>b.id===id);assert.equal(b.lx,x);assert.equal(b.w,width);assert.equal(b.z,x-90);
 }
 assert.ok(!row.some(s=>s.id===PET_SHOP.id));
 assert.equal(buildings.find(b=>b.id==='shop_crew').n,2);assert.equal(buildings.find(b=>b.id==='shop_pets').n,4);assert.equal(buildings.find(b=>b.id==='shop_ships').n,6);
 assert.equal(row[1].walkIn,true);assert.ok(!SHOPS_OUTSIDE.has(row[1].id));
 assert.equal(row[3].w,10);assert.equal(row[3].walkIn,true,'skins counter is now inside the shared shell');
 assert.equal(row[2].open,'upgrades');assert.equal(row[3].open,undefined,'skins and upgrades still open different shop views');
});
test('map labels and signage follow shop anchors rather than stale fixed coordinates',async()=>{
 const standard=mapLandmarks({townToWorld:(x,z)=>[x,z]});assert.ok(!standard.some(p=>p.id==='shop_pets'),'default map gets its single shop marker from layout.interact');
 const source=readFileSync(new URL('../js/dock/layout.js',import.meta.url),'utf8');assert.match(source,/for \(const sp of \(FM\.PLAZA_SHOPS_ON/);
 globalThis.location={search:'?mmicons=0'};const {mapLandmarks:legacy}=await import('../js/mapLandmarks.js?shop-swap-test');delete globalThis.location;
 const pins=legacy({townToWorld:(x,z)=>[x,z]});
 assert.equal(pins.filter(p=>p.id==='outfit_store').length,1,'one pin for the joint Clothes + Accessories building');
 assert.equal(pins.filter(p=>p.id==='ship_store').length,1,'one pin for both ship counters');
 assert.ok(!pins.some(p=>p.id===PET_SHOP.id),'legacy chart has no phantom waterfront pet shop');
 assert.ok(PET_SHOP.lz < -48);
 assert.match(source,/L\(PET_SHOP.lx,PET_SHOP.lz\)/);
 for(const id of ['shop_clothes','shop_crew','ship_store'])assert.equal(signList().filter(p=>p.key===id).length,1);
});
