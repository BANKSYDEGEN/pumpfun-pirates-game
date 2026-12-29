import test from 'node:test';
import assert from 'node:assert/strict';
import {questCredit,questBootyStat,payMessage,questPaymentDeadline,createQuestPay,PENDING_KEY} from '../js/dock/questPay.js';
const actual=(delta,gold=5000,extra={})=>({ok:true,gold,delta,rev:4,owner:false,...extra});
test('a receipt, not the advertised 1000, determines completion amount',()=>{
 for(const d of [1,125,1000,'240']){const r=actual(d);assert.equal(questCredit(r),Number(d));assert.ok(questBootyStat(r).includes('+'+Number(d).toLocaleString('en-US')+' Booty'));assert.equal(payMessage(r).paid,true);}
 for(const d of [null,undefined,'',-1,NaN,Infinity,false,100.5,'0x100']){const r=actual(d);assert.equal(questCredit(r),null);assert.match(questBootyStat(r),/UNCONFIRMED/);assert.equal(payMessage(r).paid,false);assert.ok(!questBootyStat(r).includes('1,000'));}
 const zero=actual(0);assert.equal(questCredit(zero),0);assert.equal(payMessage(zero).paid,false);assert.match(questBootyStat(zero),/0 Booty.*NOT CREDITED/);
});
test('legacy nominal cap response and missing balance cannot assert an actual credit',()=>{
 const capped=actual(1000,10000000);assert.equal(questCredit(capped),null);assert.equal(payMessage(capped).text,'Booty balance at limit');assert.match(questBootyStat(capped),/BALANCE LIMIT/);
 assert.equal(questCredit({ok:true,delta:1000}),null);assert.equal(questCredit(actual(1000,10000001)),null);
 const verified=actual(250,10000000,{creditVerified:true});assert.equal(questCredit(verified),250);assert.match(questBootyStat(verified),/\+250 Booty.*PAID/);
 const replay=actual(1000,9000,{retry:true});assert.equal(payMessage(replay).text,'Already paid');assert.match(questBootyStat(replay),/ALREADY PAID/);assert.ok(!questBootyStat(replay).includes('+'));
 const empty=actual(0,9000,{retry:true});assert.equal(payMessage(empty).text,'No new Booty credited');assert.match(questBootyStat(empty),/NOT CREDITED/);
 assert.match(questBootyStat({ok:false,error:'already paid'}),/ALREADY CLAIMED/);assert.equal(payMessage({ok:false,error:'request id reused'}).paid,false);
});
test('timeout is pending; late success reports exact same request once, not another payment',async()=>{
 let resolve,alarm,clears=0;const late=[];const result=new Promise(r=>resolve=r);
 const visible=questPaymentDeadline(result,{setTimer:f=>(alarm=f,17),clearTimer:()=>clears++,onLate:r=>late.push(payMessage(r).text)});
 alarm();const pending=await visible;assert.equal(pending.pending,true);assert.equal(payMessage(pending).retry,true);assert.match(questBootyStat(pending),/PENDING/);
 resolve(actual(175));await result;await Promise.resolve();assert.deepEqual(late,['175 Booty PAID']);assert.equal(clears,1);
 const immediate=[];const done=await questPaymentDeadline(Promise.resolve(actual(1000)),{setTimer:()=>18,clearTimer:()=>clears++,onLate:r=>immediate.push(r)});assert.equal(done.delta,1000);assert.deepEqual(immediate,[]);
});
test('same in-flight request is not resumed a second time; original final receipt still re-bases',async()=>{
 const m=new Map(),ls={getItem:k=>m.get(k)||null,setItem:(k,v)=>m.set(k,v)};let settle,calls=0;const credits=[];
 const p={inv:{call:()=>{calls++;return new Promise(r=>settle=r)}},serverGold:(g,o)=>credits.push([g,o])};
 const qp=createQuestPay({pvp:()=>p,ls,sleep:async()=>{}});const promise=qp.pay('chi_test','qst_pending_123');await Promise.resolve();await Promise.resolve();
 assert.equal(JSON.parse(ls.getItem(PENDING_KEY)).length,1);assert.deepEqual(await qp.resume(),[]);assert.equal(calls,1);
 settle(actual(200,5200));const r=await promise;assert.equal(r.delta,200);assert.deepEqual(credits,[[5200,{rev:4,owner:false}]]);assert.deepEqual(qp.pending(),[]);
});
