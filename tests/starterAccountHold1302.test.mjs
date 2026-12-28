import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
const src=f=>readFileSync(new URL('../js/'+f,import.meta.url),'utf8');
const section=(s,a,b)=>{const x=s.indexOf(a),y=s.indexOf(b,x);assert.ok(x>=0&&y>x);return s.slice(x,y)};
const saveCode=section(src('pvpSave.js'),'export function validStarterReward','export async function shopBuy').replace(/export (async )?function/g,(_,a)=>(a||'')+'function');
const holdError=()=>Object.assign(new Error('account reward awaiting sync'),{status:409,body:{error:'account reward awaiting sync',gold:9999999,reward:{paidXp:999}}});
function fixture({account={token:'fixture',owner:false},wallet=null,fail=holdError,changed=false}={}){
 let owner='captain',refresh=0,saves=0,requests=0;const ctx={PVP_FN_URL:'local test',acctFrozen:false,session:()=>wallet,acct:()=>account,deviceKey:()=> 'device',equipIdentity:()=>owner,ownerReady:Promise.resolve(),saveProfile:async()=>{saves++;return {ok:true}},acctSyncNow:async()=>null,devSyncNow:async()=>null,ownerAll:false,group:false,inflight:null,pending:null,api:async()=>{requests++;if(changed)owner='other';throw fail()},signalProgressRefresh:()=>refresh++};
 const f=Function(...Object.keys(ctx),saveCode+';return voyageStarterShirt')(...Object.values(ctx));
 return {call:(op='return')=>f({},null,op),refresh:()=>refresh,saves:()=>saves,requests:()=>requests};
}
test('only the actual backend hold becomes a sanitized non-payment sentinel',async()=>{
 const f=fixture();assert.deepEqual(await f.call(),{ok:false,reason:'account_reward_waiting_sync'});assert.deepEqual(await f.call('redeem'),{ok:false,reason:'account_reward_waiting_sync'});
 assert.equal(f.refresh(),0);assert.equal(f.saves(),2);assert.equal(f.requests(),2);
 for(const options of [{changed:true},{account:{token:'owner',owner:true}},{account:null},{wallet:{token:'wallet'}},{fail:()=>Object.assign(Error('same name'),{status:503,body:{error:'account reward awaiting sync'}})},{fail:()=>Object.assign(Error('account reward awaiting sync'),{status:409})}]){
  assert.equal(await fixture(options).call(),null);
 }
 assert.equal(await f.call('accept'),null);
});
test('actual journal turn-in and historical check display truthful hold without applying or marking reward paid',async()=>{
 const source=src('dock/fifthLight.js'),text='Starter payout awaiting account sync. Retry later; no payment confirmed.';
 const code=section(source,' async function act(',' function paidStarter(')+section(source,' async function redeemStarter(',' // Cinematics');
 for(const redeem of [false,true]){
  let applyCount=0,paidCount=0,renderCount=0;
  const state={stage:redeem?1:0},ctx={starterShirt:async()=>({ok:false,reason:'account_reward_waiting_sync'}),ownerProof:()=>()=>true};
  const deps={active:true,live:()=>true,blocked:()=>false,playing:null,open:true,busy:false,account(){},current:()=>({close:true,op:'return',key:'redcoat'}),loc:{key:'redcoat'},epoch:1,scope:()=> 'me',owner:'me',state,ctx,apply(){applyCount++;return true},paidStarter(){paidCount++},render(){renderCount++},ct:x=>x,close(){}};
  const f=Function(...Object.keys(deps),"let error='',last='',wait=false,timer=0,starterStatus='',starterRedeemed=false;"+code+';return {act,redeemStarter,get:()=>({error,starterStatus,starterRedeemed})}')(...Object.values(deps));
  if(redeem)await f.redeemStarter();else await f.act('return');
  assert.equal(f.get().error,text);assert.equal(f.get().starterStatus,'');assert.equal(f.get().starterRedeemed,false);assert.equal(applyCount,0);assert.equal(paidCount,0);assert.equal(state.stage,redeem?1:0);assert.equal(renderCount,1);
 }
});
