import test,{mock} from 'node:test';
import assert from 'node:assert/strict';
import './helpers/threeRegister.mjs';
import {fakeDom} from './helpers/fakeDom.mjs';
fakeDom();globalThis.Image=class{set src(v){queueMicrotask(()=>this.onerror?.())}};
const data=new Map(),calls=[];const dk='pfp_pvp_dk_v1',account='pfp_acct_v1',save='pfp_pvp_save_v1';let seq=0,reply;
globalThis.localStorage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
globalThis.dispatchEvent=()=>true;
globalThis.fetch=async(_,opts)=>{const r=JSON.parse(opts.body);calls.push(r);return reply(r)};
const expires=()=>new Date(Date.now()+3600000).toISOString();
function install(token,device,gold){data.set(dk,device.repeat(32));data.set(account,JSON.stringify({name:'QA',token,expires_at:expires()}));data.set(save,JSON.stringify({profiles:{device:{gold,levels:{hull:1},stats:{kills:2}}}}));}
const ack=body=>({ok:true,status:200,json:async()=>({ok:true,acct:{gold:body.profile.gold,pend:0,levels:body.profile.levels,stats:body.profile.stats},expires_at:expires()})});
const settle=async()=>{for(let i=0;i<5;i++)await new Promise(setImmediate)};
async function setup(){mock.timers.reset();mock.timers.enable({apis:['Date','setTimeout'],now:100000});data.clear();calls.length=0;install('old-token','a',1234);reply=ack;const pv=await import('../js/pvpSave.js?account-fence='+ ++seq);await pv.ownerReady;return pv;}
test('real saveProfile queues old account, replacement account before timer preserves old copy and never posts old profile',async()=>{
 const pv=await setup();try{const p=pv.cleanProfile({gold:1255,levels:{hull:1}});assert.equal((await pv.saveProfile(p)).account,true);install('replacement-token','b',777);const raw=data.get(save);mock.timers.tick(10000);await settle();assert.equal(calls.length,0);assert.equal(data.get(save),raw);assert.equal(pv.readDevice().gold,1255);assert.equal(window.PFP_ACCT.hasAccountRecovery(),true);assert.equal(pv.exportLocalProgress().ok,false);const archived=[...data.entries()].filter(([k])=>k.startsWith('pfp_account_recovery_v1:'));assert.equal(archived.length,1);assert.match(archived[0][1],/1255/);assert.doesNotMatch(archived[0][1],/replacement-token|old-token|777/);
 const newPage=await import('../js/pvpSave.js?account-fence='+ ++seq);await newPage.ownerReady;assert.equal(newPage.readDevice().gold,777);assert.equal(window.PFP_ACCT.hasAccountRecovery(),false);assert.equal((await newPage.saveProfile(newPage.cleanProfile({gold:777}),{now:true})).ok,true);assert.equal(calls[0].acct,'replacement-token');assert.equal(calls[0].profile.gold,777);
 }finally{mock.timers.reset();}
});
test('real old in-flight response cannot update replacement stored profile or token',async()=>{
 const pv=await setup();try{let finish;const held=new Promise(r=>finish=r);reply=async body=>{await held;return ack(body)};const flight=pv.saveProfile(pv.cleanProfile({gold:1255,levels:{hull:1}}),{now:true});await settle();assert.equal(calls.length,1);assert.equal(calls[0].acct,'old-token');install('replacement-token','b',777);const raw=data.get(save),token=data.get(account);finish();const r=await flight;assert.equal(r.status,409);assert.equal(data.get(save),raw);assert.equal(data.get(account),token);assert.equal(window.PFP_ACCT.hasAccountRecovery(),true);}finally{mock.timers.reset();}
});
test('actual guest signup rotates key only after successful response, then same account save works',async()=>{
 mock.timers.reset();mock.timers.enable({apis:['Date','setTimeout'],now:100000});data.clear();calls.length=0;data.set(dk,'g'.repeat(32));data.set(save,JSON.stringify({profiles:{device:{gold:321,levels:{hull:1},stats:{kills:2}}}}));
 reply=body=>body.action==='acct_set'?{ok:true,status:200,json:async()=>({ok:true,rotated:true,token:'newly-registered-token',name:'Captain',expires_at:expires()})}:body.action==='dev_sync'?{ok:true,status:200,json:async()=>({gold:body.profile.gold,levels:body.profile.levels,stats:body.profile.stats,rev:1})}:ack(body);
 try{const pv=await import('../js/pvpSave.js?account-fence='+ ++seq);await pv.ownerReady;const r=await pv.acctSetPassword('fake-test-pw','Captain');assert.equal(r.ok,true);const setup=calls.find(q=>q.action==='acct_set');assert.ok(setup.newdk);assert.equal(setup.dk,'g'.repeat(32));assert.equal(data.get(dk),setup.newdk);assert.equal(JSON.parse(data.get(account)).token,'newly-registered-token');const saveResult=await pv.saveProfile(pv.cleanProfile({gold:322}),{now:true});assert.equal(saveResult.ok,true);assert.equal(calls.at(-1).acct,'newly-registered-token');assert.equal(calls.at(-1).profile.gold,322);}finally{mock.timers.reset();}
});
test('actual guest login preserves prior snapshot; old page freezes and fresh account page syncs',async()=>{
 mock.timers.reset();mock.timers.enable({apis:['Date','setTimeout'],now:100000});data.clear();calls.length=0;data.set(dk,'g'.repeat(32));const guest=JSON.stringify({profiles:{device:{gold:321,levels:{hull:1}}}});data.set(save,guest);reply=body=>body.action==='acct_login'?{ok:true,status:200,json:async()=>({ok:true,token:'fresh-account-token',name:'Captain',expires_at:expires(),profile:{gold:987,levels:{hull:2}}})}:ack(body);
 try{const pv=await import('../js/pvpSave.js?account-fence='+ ++seq);await pv.ownerReady;assert.equal((await pv.acctLogin('Captain','fake-test-pw')).ok,true);assert.equal(JSON.parse(data.get('pfp_acct_guest_v1')).save,guest);assert.equal((await pv.saveProfile(pv.cleanProfile({gold:321}),{now:true})).frozen,true);assert.equal(calls.length,1);const fresh=await import('../js/pvpSave.js?account-fence='+ ++seq);await fresh.ownerReady;assert.equal(fresh.readDevice().gold,987);assert.equal((await fresh.saveProfile(fresh.cleanProfile({gold:988}),{now:true})).ok,true);assert.equal(calls.at(-1).acct,'fresh-account-token');assert.equal(calls.at(-1).profile.gold,988);}finally{mock.timers.reset();}
});
