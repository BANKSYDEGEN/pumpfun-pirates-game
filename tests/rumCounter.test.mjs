import test from 'node:test';
import assert from 'node:assert/strict';
import { createRumCounter } from '../js/island/moneyMakers/rumCounter.js';
import { setPackPreferences } from '../js/inventory/packPreferences.js';

function setup() {
  const ui = { open(v){this.view=v;this.draw();}, close(){this.view=null;}, draw(){this.html=this.view.html();} };
  const goods={cottage_spiced_rum:7,reserve_spiced_rum:3};
  const api={live:true,qty:id=>goods[id],refresh:async()=>({ok:true})};
  const calls=[], user={name:'Rum runner'};
  const sale={exec:async(id,n)=>{ goods[id]-=n;return {ok:true,delta:152}; }};
  const counter=createRumCounter({ui,api,who:()=>user.name,balance:()=>1234,sell:(...args)=>{calls.push(args);return sale.exec(...args);}});
  const act=a=>ui.view.act(a);
  return {ui,api,goods,user,counter,act,calls,sale};
}
test('both rum counters quote the real bottle prices and only send confirmed orders',async()=>{
  const {ui,counter,act,calls,goods}=setup();
  await counter.open();
  assert.match(ui.html,/Harbor Rum Imports/);assert.match(ui.html,/140 Booty/);
  await act('pick:reserve_spiced_rum');
  assert.match(ui.html,/175 Booty/);
  await act('review');await act('edit');await act('sell');assert.equal(calls.length,0);
  await act('review');await act('sell');
  assert.deepEqual(calls,[['reserve_spiced_rum',1,'rum']]);assert.equal(goods.reserve_spiced_rum,2);
  assert.match(ui.html,/\+152 Booty/);
  {
    const {ui,api,counter}=setup();api.live=false;
    await counter.open(true);
    assert.match(ui.html,/Gilded Kraken/);assert.match(ui.html,/Connect to Harbor/);assert.match(ui.html,/175 Booty/);
  }
});
test('stock, active pirate, device protection and view identity are checked again at confirmation',async()=>{
  const {ui,counter,calls,act,goods,user}=setup();
  await counter.open();await act('review');
  goods.cottage_spiced_rum--;await act('sell');assert.match(ui.html,/stock changed/);
  await act('review');user.name='Another sailor';await act('sell');
  await counter.open();await act('review');
  setPackPreferences(user.name,{pins:new Set(),locks:new Set(['isl:cottage_spiced_rum']),sort:'default'});
  await act('sell');assert.match(ui.html,/Protected/);
  await act('pick:reserve_spiced_rum');await act('review');const old=ui.view;
  ui.close();await old.act('sell');assert.deepEqual(calls,[]);
});
test('wait for a single response and leave a replaced dialog alone',async()=>{
  const {ui,counter,act,calls,sale}=setup();
  let done;
  sale.exec=()=>new Promise(resolve=>{done=resolve;});
  await counter.open();await act('review');
  const paying=act('sell');await act('sell');assert.equal(calls.length,1);assert.equal(counter.busy,true);
  ui.open({html:()=>'<p>Other dialog</p>'});done({ok:true,delta:140});await paying;
  assert.equal(counter.busy,false);assert.equal(ui.html,'<p>Other dialog</p>');
});
test('rejected orders refresh stock, failed reads block selling until retry, server limit is 999',async()=>{
  const {api,goods,ui,counter,act,calls,sale}=setup();
  goods.cottage_spiced_rum=2000;api.refresh=async()=>({ok:false});
  await counter.open();await act('review');await act('sell');assert.deepEqual(calls,[]);
  assert.match(ui.html,/data-a="retry"/);
  api.refresh=async()=>({ok:true});await act('retry');assert.match(ui.html,/max="999"/);
  sale.exec=async()=>{throw new Error('offline');};
  await act('review');await act('sell');assert.match(ui.html,/Sale unconfirmed/);
  assert.equal(goods.cottage_spiced_rum,2000);assert.equal(calls.length,1);
});

test('Gilded Kraken quotes 175/220 and uses the distinct tavern sale route',async()=>{
  const {ui,counter,act,calls}=setup();
  await counter.open(true);
  assert.match(ui.html,/175 Booty/);
  await act('pick:reserve_spiced_rum');assert.match(ui.html,/220 Booty/);
  await act('review');await act('sell');
  assert.deepEqual(calls,[['reserve_spiced_rum',1,'tavern']]);
});
