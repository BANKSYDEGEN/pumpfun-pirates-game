import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {register} from 'node:module';
import * as T from '../vendor/three-0.165.0/build/three.module.min.js';
register('./helpers/threeLoader.mjs',import.meta.url);
const {deckPlankTexture}=await import('../js/toon.js');

test('deck albedo reuses one 512 × 256 repeating mipmapped canvas per stock palette',()=>{
  const prev=globalThis.document, fills=[];let count=0;
  globalThis.document={createElement(tag){
    assert.equal(tag,'canvas');count++;
    const gradient={addColorStop(){}};
    return {width:0,height:0,getContext:()=>{
      return {...Object.fromEntries(['beginPath','moveTo','lineTo','stroke','ellipse','arc','fill'].map(k=>[k,()=>{}])),
      createLinearGradient:()=>gradient,fillRect:(...a)=>fills.push(a)};
    }};
  }};
  try{
    const art=deckPlankTexture(true),legacy=deckPlankTexture(false);
    assert.equal(art,deckPlankTexture(true));assert.equal(legacy,deckPlankTexture(false));assert.notEqual(art,legacy);
    assert.equal(count,2);
    for(const map of [art,legacy]){
      assert.deepEqual([map.image.width,map.image.height],[512,256]);
      assert.equal(map.wrapS,T.RepeatWrapping);assert.equal(map.wrapT,T.RepeatWrapping);
      assert.equal(map.generateMipmaps,true);
    }
    const seams=fills.filter(([, ,w,h])=>w===.95&&h>42);
    assert.ok(seams.length>=12);
    assert.ok(new Set(seams.map(([x])=>Math.round(x))).size>=8,'staggered joints do not align into a grid');
  }finally{globalThis.document=prev;}
});

test('ship deck stays on the same geometry, material, normal and kit paths',()=>{
  const src=readFileSync(new URL('../js/ships.js',import.meta.url),'utf8');
  assert.match(src,/const deckTex = deckPlankTexture\(art\)/);
  assert.match(src,/deck: toon\(0xffffff, deckTex\)/);
  assert.match(src,/dressMaterial\(K\.deck, 'deck', \{ strength: 0\.9 \}\)/);
  assert.match(src,/parts\.add\(K\.deck, deckGeometry\(len, shape, deckDrop/);
  assert.match(src,/D\.add\(K\.deck, floor\(0\.004, tB/);
  assert.match(src,/D\.add\(K\.deck, floor\(tF, 0\.99/);
});
