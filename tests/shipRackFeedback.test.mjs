import test from 'node:test';
import assert from 'node:assert/strict';
import {createRetailController} from '../js/retailController.js';
import {createShipRackDialog} from '../js/shipRackDialog.js';
import {RETAIL_SHOPS,shopStock} from '../js/retailRegistry.js';
const rack=RETAIL_SHOPS.ship_parts_timber, items=shopStock(rack.id), oak=items.find(i=>i.label==='Oak timber');
assert.equal(oak.price,50);
function fixture(gold,result={ok:true}){
 let state={ok:true,enabled:true,gold,items:items.map(i=>({...i,item:i.id,sku:i.key})),shops:[{id:rack.id,items:rack.items}],stock:Object.fromEntries(items.map(i=>[i.id,0])),levels:{}},pending=null;
 let calls=[];
 const controller=createRetailController({position:()=>({onFoot:true,inShipStore:true,x:rack.location.x,z:rack.location.z,y:1,floorY:1}),load:async()=>structuredClone(state),pending:()=>pending,order:async op=>{calls.push(op);if(result.forcePending)pending=op;if(result.ok){state.stock[op.item]+=op.qty;state.gold-=op.qty*op.unitPrice;}return result;}});
 class N {
  constructor(tag){this.tagName=tag;this.children=[];this.dataset={};this.style={};this.attrs={};this.disabled=false;this._text='';}
  set textContent(t){this._text=String(t);this.children=[];}
  get textContent(){return this._text+this.children.map(c=>c.textContent).join('');}
  append(...a){this.children.push(...a);}
  replaceChildren(...a){this._text='';this.children=a;}
  all(){return [this,...this.children.flatMap(n=>n.all())];}
  querySelector(sel){return this.all().find(x=>x.className===sel.slice(1));} 
  setAttribute(k,v){this.attrs[k]=v;}addEventListener(){}
  click(){if(!this.disabled)return this.onclick?.();}
 }
 const doc={createElement:t=>new N(t),body:new N('body'),documentElement:{classList:{add(){},remove(){}}}};
 const dialog=createShipRackDialog({controller,document:doc});
 const root=()=>doc.body.children[0];const status=()=>root().querySelector('.supply-status');const row=()=>root().all().find(x=>x.className==='supply-product'&&x.textContent.includes(oak.label));
 const buy=()=>row().querySelector('.supply-buy'),qty=()=>row().all().find(n=>n.tagName==='input'),setQty=n=>{qty().value=String(n);qty().oninput();};
 return {controller,dialog,root,status,row,buy,qty,setQty,calls,state,get pending(){return pending}};
}
async function open(f){assert.ok(await f.controller.refresh());assert.ok(f.dialog.open('timber'))}
test('349 Booty explains exact 350 order and no order is submitted',async()=>{
 const f=fixture(349);await open(f);f.setQty(7);
 assert.match(f.status().textContent,/Balance: 349 Booty/);assert.ok(f.root().querySelector('.supply-recovery').disabled);
 assert.match(f.buy().textContent,/Need 1 Booty more/);
 assert.match(f.row().textContent,/Total 350 Booty/);assert.ok(f.buy().disabled);
 await f.buy().click();assert.equal(f.calls.length,0);
 f.setQty(6);assert.equal(f.buy().disabled,false);
});
test('350 Booty allows one order, confirmed stock, new balance',async()=>{
 const f=fixture(350);await open(f);f.setQty(7);
 assert.equal(f.buy().textContent,'Buy · 350 Booty');assert.equal(f.buy().disabled,false);
 await f.buy().click();assert.deepEqual(f.calls,[{op:'buy',shop:rack.id,item:oak.id,qty:7,unitPrice:50}]);
 assert.match(f.status().textContent,/Balance: 0 Booty.*Supplies received/);
 assert.match(f.row().textContent,/Owned: 7/);assert.ok(f.buy().disabled);
});
test('server terminal no-funds is distinct from failed save; no second request',async()=>{
 const f=fixture(350,{ok:false,terminal:true,why:'not_enough_gold'});await open(f);f.setQty(7);await f.buy().click();assert.match(f.status().textContent,/Not enough Booty/);assert.equal(f.calls.length,1);
 const g=fixture(350,{ok:false,error:'save not confirmed'});await open(g);g.setQty(7);await g.buy().click();assert.match(g.status().textContent,/Progress save not confirmed/);assert.equal(g.calls.length,1);
});
test('uncertain retained order wins over any terminal label; no second order',async()=>{
 const f=fixture(350,{ok:false,terminal:true,why:'not_enough_gold',forcePending:true});await open(f);f.setQty(7);await f.buy().click();
 assert.match(f.status().textContent,/Recover the original receipt/);assert.ok(f.pending);assert.ok(f.buy().disabled);await f.buy().click();assert.equal(f.calls.length,1);
});
test('timeout with pending receipt blocks a second order; recovery still visible',async()=>{
 const f=fixture(350,{ok:false,error:'receipt pending; recover original purchase',forcePending:true});await open(f);f.setQty(7);await f.buy().click();
 assert.match(f.status().textContent,/Recover the original receipt/);assert.ok(f.pending);assert.ok(f.buy().disabled);assert.equal(f.root().querySelector('.supply-recovery').disabled,false);
 await f.buy().click();assert.equal(f.calls.length,1);
});
