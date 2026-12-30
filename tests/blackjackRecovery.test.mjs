import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createCasinoClient, BLACKJACK_LIVE_MAX_BET} from '../js/casino/engine.js';
const scope='a'.repeat(64), table='casino_blackjack_1', deal=(bet=25000)=>({bet,action:'deal',table});
function fixture(fn){
  const sent=[], credits=[], map=new Map(); let flushes=0, account='A';
  const backend={flushNow:()=>{flushes++;return Promise.resolve()},inv:{call:async (action,req)=>{assert.equal(action,'casino_play');sent.push(structuredClone(req));return fn(req,sent.length)}}};
  const backendStorage={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};
  const create=()=>createCasinoClient({pvp:()=>backend,getGold:()=>200000,setGold:(...v)=>credits.push(v),bjScope:async()=>scope,bjCurrent:()=>{const owner=account;return()=>owner===account},bjStorage:backendStorage});
  return {create,sent,credits,flushes:()=>flushes,changeIdentity:()=>{account='B'}};
}
const open=(bet=25000)=>({ok:true,game:'blackjack',delta:-bet,detail:{player:['8H','7D'],dealer:['8C',null],bet},state:{stateId:'12345678',status:'open',canDouble:true},gold:175000,rev:6});
const done=(bet=25000)=>({ok:true,game:'blackjack',delta:bet,detail:{player:['8H','7D','4C'],dealer:['8C','7S','3D'],bet},state:{stateId:'12345678',status:'done'},gold:225000,rev:7});
test('solo live Blackjack cap prevents debit but does not change other games', async()=>{
 const f=fixture(()=>open());const c=f.create();
 assert.equal(BLACKJACK_LIVE_MAX_BET,25000);
 const a=await c.play('blackjack',deal(176395));assert.equal(a.ok,false);assert.match(a.error,/25,000/);assert.equal(f.sent.length,0);
 assert.equal((await c.play('blackjack',deal())).ok,true);assert.equal(f.sent[0].bet,25000);
});
test('same click only submits one request and existing open hand blocks fresh deal',async()=>{
 let release;const f=fixture(()=>new Promise(r=>release=r));const c=f.create();
 const p=c.play('blackjack',deal());assert.equal((await c.play('blackjack',deal())).ok,false);
 while(!release)await new Promise(r=>setImmediate(r));release(open());assert.equal((await p).ok,true);
 assert.equal((await c.play('blackjack',deal(500))).ok,false);assert.equal(f.sent.length,1);assert.equal((await c.blackjackStatus()).hand.stateId,'12345678');
});
test('lost deal response is locked across reload; explicit recovery replays only immutable original request',async()=>{
 const f=fixture((req,n)=>{if(n===1)throw Error('lost response');return {...open(),retry:true};});let c=f.create();
 assert.equal((await c.play('blackjack',deal())).recovery,'deal');
 c=f.create();assert.equal((await c.blackjackStatus()).recovery,'deal');
 assert.equal((await c.play('blackjack',deal(500))).recovery,'deal');assert.equal(f.sent.length,1);
 const a=await c.play('blackjack',{...deal(500),recover:true,table:'casino_blackjack_4'});assert.equal(a.ok,true);assert.equal(a.bet,25000);assert.deepEqual(f.sent[1],f.sent[0]);assert.equal(f.flushes(),1);assert.equal(f.credits.length,1);
 c=f.create();assert.equal((await c.blackjackStatus()).hand.bet,25000);assert.equal((await c.play('blackjack',deal(500))).ok,false);assert.equal(f.sent.length,2);
});
test('nonfinal HIT with missing reply recovers current hand without replay, debit or flush', async()=>{
 const f=fixture((req,n)=>n===1?open():n===2?null:{...open(),delta:0,resumed:true,retry:true,detail:{player:['8H','7D','3S'],dealer:['8C',null],bet:25000}});let c=f.create();await c.play('blackjack',deal());
 assert.equal((await c.play('blackjack',{bet:25000,action:'hit',stateId:'12345678'})).recovery,'hand');assert.equal(f.sent.length,2);
 c=f.create();assert.equal((await c.blackjackStatus()).recovery,'hand');assert.equal((await c.play('blackjack',deal())).recovery,'hand');assert.equal(f.sent.length,2);
 const result=await c.play('blackjack',{...deal(500),stateId:'not-the-original',recover:true});assert.equal(result.ok,true);assert.equal(result.recovered,true);assert.equal(result.player.length,3);
 assert.deepEqual(f.sent[2],{game:'blackjack',action:'resume',stateId:'12345678'});assert.equal(f.flushes(),1);
 assert.equal((await c.blackjackStatus()).hand.player.length,3);
});
test('lost final STAND or DOUBLE resolves exact terminal receipt without duplicate action', async()=>{
 for(const action of ['stand','double']){
  const finalBet=action==='double'?50000:25000;
  const f=fixture((req,n)=>n===1?open():n===2?null:{...done(finalBet),resumed:true,retry:true});let c=f.create();await c.play('blackjack',deal());
  assert.equal((await c.play('blackjack',{bet:25000,action,stateId:'12345678'})).recovery,'hand');
  const before=f.flushes();c=f.create();const a=await c.play('blackjack',{...deal(),recover:true});assert.equal(a.ok,true);assert.equal(a.finished,true);assert.equal(a.recovered,true);assert.equal(a.bet,finalBet);
  assert.deepEqual(f.sent[2],{game:'blackjack',action:'resume',stateId:'12345678'});assert.equal(f.flushes(),before);assert.equal(f.credits.length,2);
  assert.deepEqual(await c.blackjackStatus(),{hand:null,recovery:null,bet:null});
 }
});
test('resume unavailable, malformed cards, wrong state, missing bet or untrusted flags never clears pending', async()=>{
 const f=fixture((req,n)=>{if(n===1)return open();if(n===2)return null;
   if(n===3)return {ok:false,status:409,error:'no hand'};
   if(n===4)return {...done(),resumed:true,retry:true,detail:{player:[],dealer:[],bet:25000}};
   if(n===5)return {...done(),resumed:true,retry:true,state:{stateId:'87654321',status:'done'}};
   if(n===6)return {...done(),resumed:true,retry:true,detail:{player:['8H','7D'],dealer:['8C','7S']}};
   if(n===7)return {...done(),retry:true};
   return {...done(),resumed:true,retry:true};
 });
 let c=f.create();await c.play('blackjack',deal());assert.equal((await c.play('blackjack',{bet:25000,action:'stand',stateId:'12345678'})).recovery,'hand');
 for(let i=3;i<=7;i++){c=f.create();const a=await c.play('blackjack',{...deal(),recover:true});assert.equal(a.ok,false);assert.equal(a.recovery,'hand');assert.equal((await c.blackjackStatus()).recovery,'hand');assert.equal(f.credits.length,1);}
 assert.equal((await c.play('blackjack',{...deal(),recover:true})).ok,true);assert.equal(f.credits.length,2);assert.equal(f.flushes(),1);
 assert.ok(f.sent.slice(2).every(r=>JSON.stringify(r)===JSON.stringify({game:'blackjack',action:'resume',stateId:'12345678'})));
});
test('definite pre-debit decline clears pending; response missing cards remains held',async()=>{
 const f=fixture((req,n)=>n===1?{ok:false,status:402,error:'not enough gold'}:{ok:true,gold:175000,state:{stateId:'12345678',status:'open'}});
 const c=f.create();assert.equal((await c.play('blackjack',deal())).ok,false);assert.equal((await c.blackjackStatus()).recovery,null);
 assert.equal((await c.play('blackjack',deal())).recovery,'deal');assert.equal(f.credits.length,0);
});
test('successful stand clears journal and account switch never adopts dealer balance',async()=>{
 const f=fixture((req,n)=>n===1?open():done());const c=f.create();await c.play('blackjack',deal());
 assert.equal((await c.play('blackjack',{bet:25000,action:'stand',stateId:'12345678'})).finished,true);assert.deepEqual(await c.blackjackStatus(),{hand:null,recovery:null,bet:null});
 let resolve;const x=fixture(()=>new Promise(r=>resolve=r));const a=x.create().play('blackjack',deal());while(!resolve)await new Promise(r=>setImmediate(r));x.changeIdentity();resolve(open());assert.equal((await a).ok,false);assert.equal(x.credits.length,0);
});

test('resumed hand never assigns attempted stake if authoritative original stake absent', async()=>{
 const f=fixture((req,n)=>{const o=open(100);if(n===1){delete o.detail.bet;return {...o,resumed:true,delta:0};}return {...o,resumed:true,delta:0};});const c=f.create();
 assert.equal((await c.play('blackjack',deal())).ok,false);assert.equal((await c.blackjackStatus()).recovery,'deal');
 const result=await c.play('blackjack',{...deal(),recover:true});assert.equal(result.ok,true);assert.equal(result.resumed,undefined);assert.equal(result.recovered,true);assert.equal(result.bet,100);assert.equal((await c.blackjackStatus()).hand.bet,100);
});
