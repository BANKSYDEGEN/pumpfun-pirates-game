import test from 'node:test';
import assert from 'node:assert/strict';
import { readResult, createCasinoClient } from '../js/casino/engine.js';

const paid={ok:true,game:'dice',outcome:'win',creditProtocol:'casino-actual-credit-v1',nominalPayout:100,nominalDelta:75,credited:35,payout:35,delta:10,capLimited:true,gold:10000000,rev:2,detail:{dice:[3,4]}};
test('actual receipt preserves adjudication while showing only credited Booty',()=>{
  const r=readResult(paid,'dice');
  assert.equal(r.delta,10);assert.equal(r.credited,35);assert.equal(r.capLimited,true);
  assert.equal(r.nominalPayout,100);assert.deepEqual(r.dice,[3,4]);assert.equal(r.outcome,'win');
  const z=readResult({...paid,credited:0,payout:0,delta:-25},'dice');
  assert.equal(z.delta,-25);assert.equal(z.credited,0);assert.equal(z.capLimited,true);
});
test('old receipt and malformed optional protocol retain concrete legacy delta',()=>{
  const r=readResult({ok:true,payout:100,delta:75,game:'dice'},'dice');
  assert.equal(r.delta,75);assert.equal(r.credited,undefined);
  for(const credited of [-1,101,null,1.5]){
    const bad=readResult({...paid,credited},'dice');
    assert.equal(bad.delta,10);assert.equal(bad.credited,undefined);
  }
});
test('actual balance response adopts exact revision once, dropped reply does not invent a balance',async()=>{
  const set=[];let reply=paid,calls=0;
  const c=createCasinoClient({pvp:()=>({inv:{call:async()=>{calls++;return reply;}}}),getGold:()=>9999990,setGold:(...v)=>set.push(v)});
  const r=await c.play('dice',{bet:25,choice:'seven'});
  assert.equal(r.delta,10);assert.equal(set[0][0],10000000);assert.equal(set[0][1].rev,2);
  reply=null;assert.equal((await c.play('dice',{bet:25,choice:'seven'})).ok,false);
  assert.equal(calls,2);assert.equal(set.length,1);
});
