import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {NEW_COLLECTION,COLLECTION_KEYS,newCollectionPick} from '../js/newCollectionCatalog.js';
import {GEAR_ITEMS,CREW_ITEMS} from '../js/shopCatalog.js';
import {CREW_SLOTS} from '../js/crewLoadout.js';
import {GEAR_RENDERS,gearRenders,gearToWire,gearFromWire} from '../js/pirateGear.js';
import {ownedCrewChoices,DRESS_SLOTS} from '../js/crewWardrobe.js';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('new collection has four independent coats, four hats, three trims and a scuba kit, not disguised as existing owned IDs',()=>{
 assert.equal(NEW_COLLECTION.length,12);
 assert.deepEqual(['outfit','hat','trim','scuba'].map(s=>NEW_COLLECTION.filter(i=>i.slot===s).length),[4,4,3,1]);
 assert.equal(new Set(COLLECTION_KEYS).size,12);
 for(const i of NEW_COLLECTION){
  assert.ok(!GEAR_ITEMS.some(g=>g.id===i.key));
  assert.ok(!CREW_ITEMS.some(g=>g.id===i.key));
  assert.equal(Object.values(CREW_SLOTS).flat().includes(i.key),!i.scuba);
  assert.ok(Object.values(GEAR_RENDERS).flat().includes(i.key));
  assert.equal(gearRenders(i.slot,i.key),true);
  assert.equal(Object.values(gearFromWire(gearToWire({[i.slot]:i.key}))).includes(i.key),i.slot==='hat'||i.slot==='outfit');
  for(const s of DRESS_SLOTS)assert.ok(!ownedCrewChoices({owner:true,owned:{gear:[s+':'+i.key]}},s).includes(i.key));
 }
});
test('independent visual selections do not overwrite other pieces',()=>{
 let look={cut:2,hat:3,trim:1,pants:'canvas_pants',boots:'boots_cavalier'};
 look=newCollectionPick(look,NEW_COLLECTION[0]);assert.deepEqual(look,{cut:0,hat:3,trim:1,pants:'canvas_pants',boots:'boots_cavalier'});
 look=newCollectionPick(look,NEW_COLLECTION[4]);assert.equal(look.hat,0);assert.equal(look.cut,0);assert.equal(look.trim,1);
 look=newCollectionPick(look,NEW_COLLECTION[4]);assert.equal(look.hat,-1);
 look=newCollectionPick(look,NEW_COLLECTION[9]);assert.equal(look.trim,2);assert.equal(look.cut,0);
 look=newCollectionPick(look,NEW_COLLECTION[9]);assert.equal(look.trim,0);
 assert.deepEqual(newCollectionPick(look,NEW_COLLECTION[11]),look);
});
test('preview is opt-in, with real local card art; no provider/network or ownership calls',()=>{
 const ui=read('js/newWardrobePreview.js'),rig=read('js/privateerPreviewRig.js');
 for(const i of NEW_COLLECTION){
  const names=i.scuba?['scuba-front.webp','scuba-back.webp']:[i.key+'-male.webp',i.key+'-female.webp'];
  for(const n of names)assert.ok(existsSync(new URL('../assets/pirates/thumbs/new-collection/'+n,import.meta.url)),n);
 }
 assert.match(ui,/Try on in 3D/);assert.match(ui,/account-approved items/);
 assert.match(ui,/await import\('\.\/privateerPreviewRig\.js'\)/);
 assert.match(ui,/closeRenderer/);assert.match(rig,/forceContextLoss\(\)/);
 for(const s of [ui,rig])assert.doesNotMatch(s,/\b(?:fetch\(|localStorage|sessionStorage|setLocalGear|setCrewLoadout|gearToWire|provider\.buy|provider\.equip|shop_buy|shop_equip)\b/);
 assert.match(read('js/crewWardrobe.js'),/preview\.openNewWardrobePreview\(\{parent:root,context:'crew'\}\)/);
});
