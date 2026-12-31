import './helpers/threeRegister.mjs';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
const {weatherDeckTint,WEATHER_DECK_TINTS,joinery}=await import('../js/shipJoinery.js');
test('all authored exterior pigments coordinate with the cabin palette without blacking out wood',()=>{
 const ids=['classic','parchment','blood','midnight','navy','degen','seagreen','coral','storm','admiral','kraken','ghost','golden','flaming','diamond','commodore','opal','celestial','sunking','leviathan','poseidon'];
 assert.equal(new Set(Object.values(WEATHER_DECK_TINTS)).size,ids.length);
 for(const id of ids){
  assert.ok(joinery(id));
  const c=weatherDeckTint('skin_'+id);
  for(const shift of [0,8,16])assert.ok(((c>>shift)&255)>=130,id);
  assert.equal(c,WEATHER_DECK_TINTS[id]);
 }
 for(const id of ['player','boss','runner','slime','grape','reef','rammer','skin_unknown','__proto__',null])assert.equal(weatherDeckTint(id),0xffffff);
 assert.equal(weatherDeckTint('skin_ghost_moonlit'),weatherDeckTint('skin_ghost'));
 assert.equal(weatherDeckTint('commodore'),weatherDeckTint('skin_commodore'));
});
test('existing common deck material is the only post-palette change, no fresh map or shader',()=>{
 const src=readFileSync(new URL('../js/ships.js',import.meta.url),'utf8');
 assert.match(src,/deck: toon\(weatherDeckTint\(name\), deckTex\)/);
 assert.match(src,/const deckTex = art \? saltDeck\(deckPlankTexture\(true\)\) : proceduralDeckTexture/);
 assert.match(src,/dressMaterial\(K.deck, 'deck',/);
 assert.match(src,/parts.add\(K.deck, cut\(deckGeometry/);
});
