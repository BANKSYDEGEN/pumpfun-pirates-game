import test from 'node:test';
import assert from 'node:assert/strict';
import {consumableStatus,createFoodUse,FOOD_HP,RUM_ARMOR,displayGain} from '../js/inventory/foodUse.js';
const ordinary={same:true,ordinary:true,grounded:true,rumAllowed:true,hp:90,maxHp:100,armor:45};
test('all 14 consumables show their meaningful capped gain and never change the snapshot',()=>{
 const before={...ordinary};
 for(const [key,amount] of Object.entries(FOOD_HP))assert.deepEqual(consumableStatus(key,ordinary),{ready:true,amount,unit:'HP',gain:10,reason:''});
 for(const [key,amount] of Object.entries(RUM_ARMOR))assert.deepEqual(consumableStatus(key,ordinary),{ready:true,amount,unit:'armor',gain:5,reason:''});
 assert.deepEqual(ordinary,before);assert.equal(displayGain(12.300000000000002),'12.3');
});
test('disabled reasons accurately distinguish life, event, land, inactive armor and full cap',()=>{
 const food='fish:minnow',rum='isl:cottage_spiced_rum';
 for(const [o,re] of [[{same:false},/living captain/],[{ordinary:false},/events/],[{grounded:false},/land/],[{hp:100},/Health is already full/]]){const status=consumableStatus(food,{...ordinary,...o});assert.equal(status.ready,false);assert.match(status.reason,re)}
 for(const [o,re] of [[{rumAllowed:false},/inactive/],[{armor:50},/Armor is already full/]]){const status=consumableStatus(rum,{...ordinary,...o});assert.equal(status.ready,false);assert.match(status.reason,re)}
 assert.equal(consumableStatus(food,{...ordinary,rumAllowed:false}).ready,true);
 assert.equal(consumableStatus('fake',ordinary).ready,false);
});
test('preview is read-only, can never authorize use, and pending receipt retry uses the exact same ID',async()=>{
 let calls=[],eligible=false,applied=0,respond=false;
 const controller=createFoodUse({uuid:()=> 'fixed-id',capture:()=>({same:()=>true,canEat:()=>eligible,preview:key=>consumableStatus(key,ordinary),apply:n=>{applied+=n;return n}}),call:async body=>{calls.push(body);return respond?{ok:true,item:body.item,requestId:body.requestId,hp:15,effect:'hp'}:null}});
 assert.equal(controller.preview('fish:minnow').gain,10);assert.equal(calls.length,0);
 assert.equal((await controller.use('fish:minnow')).ok,false);assert.equal(calls.length,0);
 eligible=true;assert.equal((await controller.use('fish:minnow')).ok,false);assert.equal(controller.pending(),'fish:minnow');assert.equal(applied,0);
 assert.equal((await controller.use('fish:pike')).ok,false);assert.equal(calls.length,1);
 respond=true;assert.deepEqual(await controller.use(),{ok:true,healed:15});assert.deepEqual(calls,[{item:'fish:minnow',requestId:'fixed-id'},{item:'fish:minnow',requestId:'fixed-id'}]);assert.equal(applied,15);assert.equal(controller.pending(),null);
});
