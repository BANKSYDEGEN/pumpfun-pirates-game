import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import { accessoryChipsFor,dressChipsFor,VENDORS,ACCESSORIES_STORE_SLOTS } from '../js/shopCatalog.js';
test('Accessories Store lists hats and every accessory as one category each, with no duplicate parent',()=>{
 const native=accessoryChipsFor(ACCESSORIES_STORE_SLOTS);
 assert.deepEqual(native.map(g=>g.label),['Hats','Eyewear','Beard','Face paint','Cape','Earrings','Teeth','Hook','Peg legs']);
 assert.equal(native.length,ACCESSORIES_STORE_SLOTS.length);
 assert(native.every(g=>g.slots.length===1&&g.key===g.slots[0]));
 assert.deepEqual(accessoryChipsFor([...VENDORS.accessories.slots,'trim','trim']).at(-1),{key:'trim',label:'Jewelry & belts',slots:['trim']});
 assert(!accessoryChipsFor(VENDORS.accessories.slots).some(g=>g.key==='accessories'));
});
test('only Accessories Store uses flat chips; ordinary wardrobe and clothes keep their established hierarchy',()=>{
 const js=readFileSync(new URL('../js/islandShop.js',import.meta.url),'utf8');
 assert.match(js,/view\.vendor === 'accessories' \? accessoryChipsFor\(slotList\) : dressChipsFor\(slotList\)/);
 assert.deepEqual(dressChipsFor(VENDORS.clothes.slots).map(g=>g.key),['shirt','pants','shoes']);
 assert(dressChipsFor(VENDORS.wardrobe.slots).some(g=>g.key==='accessories'&&g.slots.length>1));
 assert(dressChipsFor(VENDORS.crew.slots).some(g=>g.key==='hat'));
});
