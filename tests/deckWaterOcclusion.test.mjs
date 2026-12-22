import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDeckWaterOcclusion } from '../js/dock/deckWalk.js';
const fixture=()=>{
 let stage='deck',scans=0;
 const lid={visible:true,userData:{waterMask:true},geometry:{}},other={visible:true,userData:{},geometry:{}};
 const mesh={userData:{},traverse(fn){scans++;fn(other);fn(lid);}};
 const D={mesh,frame:{y:1,scale:1},surface:{local:(x,z)=>[x,z],deck:{at:()=>({stage})}}},W={x:1,y:2,z:0};
 return {D,W,lid,other,set:next=>stage=next,scans:()=>scans};
};
test('only the active ship depth lid stops drawing on an open deck; the cap shape remains cached',()=>{
 const a=fixture(),b=fixture(),gate=createDeckWaterOcclusion();
 gate.update(a.D,a.W);gate.update(a.D,a.W);
 assert.equal(a.lid.visible,false);assert.equal(a.other.visible,true);assert.equal(b.lid.visible,true);assert.equal(a.scans(),1);
 assert.equal(a.lid.userData.waterMask,true);assert.ok(a.lid.geometry);
 gate.update(b.D,b.W);assert.equal(a.lid.visible,true);assert.equal(b.lid.visible,false);
 gate.restore();assert.equal(b.lid.visible,true);
});
test('hold, cabin, lookout, ladder, visitors and disabled camera restore the interior safety lid',()=>{
 const {D,W,lid,set}=fixture(),gate=createDeckWaterOcclusion();
 for(const stage of ['hold','room','passage','lookout','stairs']){
  set('deck');gate.update(D,W);assert.equal(lid.visible,false);
  set(stage);gate.update(D,W);assert.equal(lid.visible,true);
 }
 set('forecastle');gate.update(D,W);gate.update(D,{...W,ride:()=>{}});assert.equal(lid.visible,true);
 gate.update(D,W);gate.update({...D,visit:true},W);assert.equal(lid.visible,true);
 gate.update(D,W);gate.update(D,W,false);assert.equal(lid.visible,true);
 lid.visible=false;gate.update(D,W);gate.restore();assert.equal(lid.visible,false,'external visibility decisions are not overwritten');
});


test('standing on a visible gangplank keeps the exposed water open, without dropping interior protection',()=>{
 const {D,W,lid,set}=fixture(),gate=createDeckWaterOcclusion();
 set('plank');gate.update(D,W);assert.equal(lid.visible,false);
 set('holdStairs');gate.update(D,W);assert.equal(lid.visible,true);
 set('plank');gate.update(D,W);assert.equal(lid.visible,false);
 gate.update(D,{...W,ride:()=>{}});assert.equal(lid.visible,true);
 assert.ok(lid.geometry&&lid.userData.waterMask,'only visibility changes; the surface cap keeps its geometry');
});
