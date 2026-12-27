import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {buildDoubloon} from '../js/island/casinoArt.js';
function snapshot(low){
  const parts={};let tris=0,verts=0;
  buildDoubloon(low,null).traverse(x=>{
    if(!x.isMesh)return;
    const g=x.geometry,h=createHash('sha256');h.update(x.name);
    for(const a of Object.values(g.attributes)){
      assert.ok(a.array.every(Number.isFinite),x.name);
      h.update(Buffer.from(a.array.buffer,a.array.byteOffset,a.array.byteLength));
    }
    if(g.index)h.update(Buffer.from(g.index.array.buffer,g.index.array.byteOffset,g.index.array.byteLength));
    parts[x.name]=h.digest('hex');tris+=g.index?g.index.count/3:g.attributes.position.count/3;verts+=g.attributes.position.count;
  });
  return {parts,tris,verts};
}
test('High-only bar props preserve all shell geometry, contact shadows and Low bytes',()=>{
 const a=snapshot(false),b=snapshot(true);
 assert.deepEqual(Object.keys(a.parts),['Doubloon shell','Doubloon furnishings','Doubloon contact shadows']);
 assert.equal(a.parts['Doubloon shell'],'459ec5d30dca354fd37bcfecc205ea918958da5fc1c5802ff25998557a70e312');
 assert.equal(a.parts['Doubloon contact shadows'],'55c5013fbab7c0d3ec63e5143598ca8357d3052635c409cb61542de0ba1ca51e');
 assert.ok(a.tris<194386&&a.verts<278492);
 assert.deepEqual(b,{parts:{
   'Doubloon shell':'08af17e3f943a1d45944548fbcb1a740112ffddb914bac9906480559a88c7203',
   'Doubloon furnishings':'4ceaedef21ba8e1d21c8b88c2097d7a31bc58261f7ba9078b6e91a02eeb14a39',
   'Doubloon contact shadows':'55c5013fbab7c0d3ec63e5143598ca8357d3052635c409cb61542de0ba1ca51e'
 },tris:76358,verts:129419});
});
