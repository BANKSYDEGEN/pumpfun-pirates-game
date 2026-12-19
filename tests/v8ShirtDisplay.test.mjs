import test from 'node:test';
import assert from 'node:assert/strict';
import {v8DeckAsset,v8ClassicPantsAsset} from '../js/pirateItems.js';
import {pirateLookRevision} from '../js/pirateGLB.js';
const dir='assets/pirates/items/v8_deck_outfit_r1/';
test('only explicitly opted-in desktop V8 lean displays get the deck shirt fit',()=>{
 for(const female of [false,true]){
  const p={v8:true,lod:'lo',female};const sex=female?'female':'male';
  assert.equal(v8DeckAsset(p,'shirt',true),dir+'shirt_'+sex+'_lo.glb');
  assert.equal(v8DeckAsset({...p,v8:false},'shirt',true),null);
  assert.equal(v8DeckAsset({...p,forCrew:true},'shirt',true),null);
  assert.equal(v8DeckAsset({...p,lod:'hi'},'shirt',false),dir+'shirt_'+sex+'_hi.glb');
  assert.equal(v8DeckAsset(p,'boots_classic',true),null);
  assert.equal(v8DeckAsset(p,'canvas_pants',true),null);
  assert.match(v8ClassicPantsAsset(p,'classic_pants'),/v8_classic_pants_r1/);
 }
 assert.equal(pirateLookRevision({lod:'lo',v8Display:true}),8);
 assert.equal(pirateLookRevision({lod:'lo',v8Display:true,phone:true}),7);
 assert.equal(pirateLookRevision({lod:'lo'}),7);
});
