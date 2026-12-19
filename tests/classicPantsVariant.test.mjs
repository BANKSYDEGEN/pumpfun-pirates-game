import assert from 'node:assert/strict';
import test from 'node:test';
import {v8ClassicPantsAsset,v8CoatAsset,v8DeckAsset} from '../js/pirateItems.js';
import {pirateLookRevision} from '../js/pirateGLB.js';
import {crewAppearance} from '../js/crewV4.js';
import {KEEPER_LOOKS} from '../js/island/shopKeepers.js';

test('native Hi series and only specifically opted-in desktop V8 displays receive the refreshed item',()=>{
 for(const lod of ['hi','lo']) for(const female of [false,true]) {
  const v8=pirateLookRevision({lod,v8Display:true})===8;assert.equal(v8,true);
  assert.equal(v8ClassicPantsAsset({v8,lod,female},'classic_pants'),`assets/pirates/items/v8_classic_pants_r1/classic_pants_${female?'female':'male'}_${lod}.glb`);
 }
 for(const ctx of [{lod:'lo'},{lod:'lo',v8Display:true,phone:true},{query:'?pirateLook=v7'}])
  assert.equal(v8ClassicPantsAsset({lod:ctx.lod||'hi',v8:pirateLookRevision(ctx)===8},'classic_pants'),null);
});
test('not applied to crew, shoes, other pants, coat, or deck outfit IDs',()=>{
 const p={v8:true,lod:'hi',female:false};
 assert.equal(v8ClassicPantsAsset({...p,forCrew:true},'classic_pants'),null);
 for(const item of ['canvas_pants','sailor_trousers','boots_classic','cloth_coat'])assert.equal(v8ClassicPantsAsset(p,item),null);
 assert.match(v8CoatAsset(p,'cloth_coat',false),/v8_coat_r1/);
 assert.match(v8DeckAsset(p,'canvas_pants',false),/v8_deck_outfit_r1/);
});
test('untouched seeded ambient and shop swatches stay mainly natural',()=>{
 const seats=Array.from({length:4096},(_,i)=>crewAppearance(i));
 assert.equal(seats.filter(x=>x.skinColor<=9&&x.hairColor<=9).length,2942);
 assert.equal(seats.filter(x=>x.skinColor===11||x.skinColor===12).length,69);
 assert.equal(seats.filter(x=>x.hairColor===10||x.hairColor===12).length,77);
 assert.ok(KEEPER_LOOKS.every(x=>x.skin<=9&&x.hair<=9));
});
