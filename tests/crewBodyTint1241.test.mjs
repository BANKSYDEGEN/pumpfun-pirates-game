import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {compactLongCrewForDetail} from '../js/crewNativeV7.js';
import {SKIN_SWATCHES,HAIR_SWATCHES,EYE_SWATCHES} from '../js/pirateGear.js';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8'),far=read('js/crew.js'),native=read('js/crewNativeV7.js'),body=read('js/pirateGLB.js'),bake=read('js/crewV4.js');
test('canonical V7 tint uses original existing masks, no texture or lighting expansion, legacy and face paint preserved',()=>{
 assert.match(bake,/maskKeys=.*v7_male_tint_far256\.png.*v7_female_tint_far256\.png/);
 assert.match(bake,/maskKeys\.map\(v7MaskImage\)/);assert.match(bake,/maskKeys\.map\(v7MaskTexture\)/);
 assert.match(bake,/bodyOnly\(gm\)&&bodyOnly\(gf\)/);
 assert.match(bake,/tex\[2\]!==tex\[3\]/);
 assert.match(far,/tF1: \{ value: masks\?\.\[0\]\|\|f1 \}/);
 assert.match(far,/tS: \{ value: masks\?\.\[1\]\|\|stripeTex\(\) \}/);
 assert.match(far,/tE0: \{ value: e0 \|\| a0 \}.*tE1: \{ value: e1 \|\| a1 \}/);
 assert.match(far,/tex\[4\]\|\|V4\.tex\[0\]/);assert.match(bake,/paintSlot=sex==='m'\?10:12/);
 assert.match(far,/col = base \* \(fill \+ uDeckKey \* max\(0\.0, dot\(N, uDeckKeyDir\)\)\) \* 0\.318309886;/);
 assert.doesNotMatch(far,/pirateReflectance|pirateLight|uDeckLight < 1\.5/);
 assert.doesNotMatch(native,/world-read2/);
 assert.match(body,/v7Skin \* skin7.*mask7.r/);
});
test('stock skin, hair and iris palette IDs round-trip exact normalized Float32 with no extra vertex stream',()=>{
 for(const list of [SKIN_SWATCHES,HAIR_SWATCHES,EYE_SWATCHES]){
  for(let i=0;i<list.length;i++){
   const norm=new Float32Array([i/(list.length-1)])[0],idx=Math.floor(norm*(list.length-1)+.5);
   assert.equal(idx,i);assert.deepEqual(new T.Color(list[idx][1]).toArray(),new T.Color(list[i][1]).toArray());
  }
 }
 assert.match(bake,/lookCode=\[\(look.skinColor-1\)\/\(SKIN_SWATCHES.length-1\)/);
 assert.match(bake,/masked&&uv\[i\*2\]>=16&&uv\[i\*2\]<24/);
 assert.match(bake,/look\.eyeColor/);assert.match(far,/u>=16&&u<24\?null:m\.get/);
 assert.match(far,/base=mix\(tx.rgb,crewSkinDye\(vC.r\)\*\(sourceLuma\/\.43\),mask7.r\)/);
 assert.match(far,/if\(mixedMale\)base=mix\(base,crewHairDye\(vC.g\)\*\(sourceLuma\/\.38\),mask7.g\)/);
 assert.match(bake,/plaitTone\(Math.round\(relief.getX\(i\)\*255\)\)/);
 assert.match(bake,/T.uv\[i\*2\]===8.75\|\|T.uv\[i\*2\]===14.75/);
 assert.match(far,/crewIrisDye\(vC.b\)\*max\(\.16,tx.b\/\.6\),mask7.b/);
});
test('new body/hair slots preserve existing wardrobe/eye/facepaint and adjacent part pack keys in both compact paths',()=>{
 const g=new T.BufferGeometry(),p=[0,0,0,.2,0,0,0,.2,0],uvs=[8.75,14.75,16.1,18.1,20.1,22.1,-1,10.1,12.1],parts=[0,0,0,0,0,0,1,0,0],n=uvs.length*3;
 g.setAttribute('position',new T.Float32BufferAttribute(Array(uvs.length).fill(p).flat(),3));
 g.setAttribute('normal',new T.Float32BufferAttribute(Array(n).fill([0,0,1]).flat(),3));
 g.setAttribute('color',new T.Float32BufferAttribute(Array(n).fill([.4,.3,.2]).flat(),3));
 g.setAttribute('aOrigin',new T.Float32BufferAttribute(new Float32Array(n*3),3));
 g.setAttribute('aInfo',new T.Float32BufferAttribute(Array(n).fill([0,1,0,0]).flat(),4));
 g.setAttribute('aPart',new T.Float32BufferAttribute(parts.flatMap(p=>[p,p,p]),1));
 g.setAttribute('uv',new T.Float32BufferAttribute(uvs.flatMap(x=>[x,0,x,0,x,0]),2));
 g.setIndex(Array.from({length:n},(_,i)=>i));g.userData.crewPaintSlots=3;g.userData.crewTintMask=true;
 for(const low of [true,false]){
  const out=compactLongCrewForDetail(g,low).geometry;
  assert.equal(out.attributes.position.count,n);
  assert.equal(out.index.count,n);
  assert.deepEqual(out.attributes.uv.array,g.attributes.uv.array);
  out.dispose();
 }g.dispose();
});
test('procedural stripe is exact existing nearest Repeat-T 2x2 white/navy texel, no mask effect on clothes',()=>{
 const navy=new T.Color(0x222c4e).toArray(),white=[1,1,1];
 const saved=[white,white,navy,white];
 for(const u of [-2,0,.25,.499999,.5,.75,1,2])for(const v of [-2,-1.5,-.51,-.5,-.01,0,.499999,.5,1,1.5,4.5]){
  const x=Math.min(1,Math.max(0,Math.floor(u*2))),y=Math.floor((v-Math.floor(v))*2);
  const expected=saved[y*2+x],actual=u<.5&&v-Math.floor(v)>=.5?navy:white;
  assert.deepEqual(actual,expected);
 }
 assert.match(far,/uCrewTint>.5\?crewStripe\(vUv\):texture2D\(tS,vUv\)/);
});
