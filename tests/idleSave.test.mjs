import test,{mock} from 'node:test';
import assert from 'node:assert/strict';
import './helpers/threeRegister.mjs';
import {fakeDom} from './helpers/fakeDom.mjs';
fakeDom();
globalThis.Image=class{set src(v){queueMicrotask(()=>this.onerror?.())}};
const data=new Map(),calls=[],events=[];
const dk='pfp_pvp_dk_v1',wallet='pfp_pvp_session_v1',account='pfp_acct_v1',save='pfp_pvp_save_v1';
globalThis.localStorage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)};
globalThis.dispatchEvent=e=>{events.push(e.type);return true;};
const settle=async()=>{for(let n=0;n<3;n++)await new Promise(setImmediate)};
const expiry=()=>new Date(Date.now()+3600000).toISOString();
let reply,seq=0;
function acknowledgment(r,patch={}){
 const p=r.profile;
 const ack={version:1,owner:false,gold:p.gold,rev:p.rev,prestige:p.prestige,levels:p.levels,stats:p.stats,skin:p.skins.equipped,gear:p.gear,...patch};
 return {ok:true,status:200,json:async()=>({ok:true,owner:false,gold:ack.gold,rev:ack.rev,prestige:ack.prestige,behind:0,profile:p,owned:{skins:p.skins.owned,gear:p.gearOwned},syncAck:ack})};
}
globalThis.fetch=async(_,opts)=>{const r=JSON.parse(opts.body);calls.push(r);return reply(r)};
async function setup(mode){
 mock.timers.reset();mock.timers.enable({apis:['Date','setTimeout'],now:100000});
 data.clear();calls.length=0;events.length=0;data.set(dk,'a'.repeat(32));
 if(mode==='wallet')data.set(wallet,JSON.stringify({wallet:'synthetic',token:'test-token',expires_at:expiry()}));
 if(mode==='account'||mode==='group')data.set(account,JSON.stringify({name:'QA',token:'account-token',owner:mode==='group',expires_at:expiry()}));
 reply=r=>acknowledgment(r);
 const pv=await import('../js/pvpSave.js?idle-case='+ ++seq);await pv.ownerReady;
 return pv;
}
const tick=async(ms)=>{mock.timers.tick(ms);await settle()};
const actions=a=>calls.filter(r=>r.action===a);
test('confirmed unchanged ordinary device skips only periodic ticks, retains exact stored snapshot, bounded periodic refresh',async()=>{
 const pv=await setup();const p=pv.cleanProfile({gold:123,levels:{hull:2},gear:{},rev:3,stats:{}});
 await pv.saveProfile(p,{now:true});
 assert.equal(actions('dev_sync').length,1);assert.equal(calls[0].syncAck,1);
 const initial=data.get(save);
 await tick(10000);const idle=await pv.saveProfile(p,{background:true});assert.equal(idle.idle,true);
 assert.equal(actions('dev_sync').length,1);assert.equal(data.get(save),initial);
 await tick(10000);const due=await pv.saveProfile(p,{background:true});assert.notEqual(due.idle,true);
 await tick(14999);assert.equal(actions('dev_sync').length,1);
 await tick(1);assert.equal(actions('dev_sync').length,2);
 assert.equal(actions('dev_sync')[1].profile.gold,123);
 mock.timers.reset();
});
test('wallet exact ack suppresses idle but not user-triggered, immediate or keepalive writes',async()=>{
 const pv=await setup('wallet');const p=pv.cleanProfile({gold:300,rev:2,gear:{}});
 await pv.saveProfile(p,{now:true});
 assert.equal(actions('save').length,1);assert.equal(calls[0].syncAck,1);
 await tick(10000);assert.equal((await pv.saveProfile(p,{background:true})).idle,true);
 await pv.saveProfile(p,{});await tick(3000);assert.equal(actions('save').length,2);
 await pv.saveProfile(p,{now:true,background:true});assert.equal(actions('save').length,3);
 await pv.saveProfile(p,{keepalive:true,background:true});assert.equal(actions('save').length,4);
 mock.timers.reset();
});
test('deployed v137 wallet legacy full profile echo works; absent, partial or owner legacy responses never skip',async()=>{
 for(const variant of ['exact','partial','owner','wrong-rev','malformed-ack']){
  const pv=await setup('wallet'),p=pv.cleanProfile({gold:300,rev:2,gear:{}});
  reply=r=>({ok:true,status:200,json:async()=>{
   const j={profile:structuredClone(r.profile),rev:r.profile.rev,prestige:r.profile.prestige};
   if(variant==='partial')delete j.profile.levels;
   if(variant==='owner')j.owner=true;
   if(variant==='wrong-rev')j.rev++;
   if(variant==='malformed-ack')j.syncAck={version:1};
   return j;
  }});
  await pv.saveProfile(p,{now:true});await tick(10000);
  assert.equal((await pv.saveProfile(p,{background:true})).idle===true,variant==='exact',variant);
 }
 mock.timers.reset();
});
test('wallet transition cancels stale timer: no old-token new-snapshot request',async()=>{
 const pv=await setup('wallet'),old=pv.cleanProfile({gold:300,rev:2,gear:{}}),fresh=pv.cleanProfile({gold:777,rev:4,gear:{}});
 reply=r=>({ok:true,status:200,json:async()=>({profile:r.profile,rev:r.profile.rev,prestige:r.profile.prestige})});
 await pv.saveProfile(old,{background:true});
 data.set(wallet,JSON.stringify({wallet:'other',token:'other-token',expires_at:expiry()}));
 await pv.saveProfile(fresh,{background:true});
 await tick(3000);assert.equal(actions('save').length,1);
 assert.equal(actions('save')[0].token,'other-token');assert.equal(actions('save')[0].profile.gold,777);
 assert.equal(pv.readDevice().gold,777);
 mock.timers.reset();
});
test('stale wallet timer is canceled without new save, including signout to ordinary device',async()=>{
 const pv=await setup('wallet'),p=pv.cleanProfile({gold:300,rev:2});
 await pv.saveProfile(p,{background:true});
 data.delete(wallet);await tick(3000);
 assert.equal(actions('save').length,0);assert.equal(pv.readDevice().gold,300);
 const fresh=pv.cleanProfile({gold:88,rev:0});await pv.saveProfile(fresh,{now:true});
 assert.equal(actions('dev_sync').length,1);assert.equal(actions('dev_sync')[0].profile.gold,88);
 mock.timers.reset();
});
test('old wallet in-flight success or 401 cannot adopt prestige/shop receipt or clear replacement session',async()=>{
 for(const status of [200,401]){
  const pv=await setup('wallet'),old=pv.cleanProfile({gold:300,rev:2}),fresh=pv.cleanProfile({gold:777,rev:4});
  let release;reply=r=>r.token==='test-token'?new Promise(resolve=>{release=resolve}):acknowledgment(r);
  const oldFlight=pv.saveProfile(old,{now:true});await settle();assert.equal(actions('save').length,1);
  data.set(wallet,JSON.stringify({wallet:'other',token:'other-token',expires_at:expiry()}));
  const freshFlight=await pv.saveProfile(fresh,{now:true});assert.equal(freshFlight.ok,true);
  const before=events.length;release({ok:status===200,status,json:async()=>({profile:old,rev:2,prestige:99,owned:{skins:['old-leak'],gear:[]},error:'signed out'})});
  const result=await oldFlight;assert.equal(result.error,'identity_changed');assert.equal(result.status,409);
  assert.equal(JSON.parse(data.get(wallet)).token,'other-token');assert.equal(pv.readDevice().gold,777);
  assert.equal(pv.readDevice().prestige,0);assert.equal(events.length,before);
 }
 mock.timers.reset();
});
test('any changed gold, tier, stats, gear, skin, revision or prestige sends ordinary save, no skipped edit',async()=>{
 const pv=await setup();let p=pv.cleanProfile({gold:200,rev:2});
 await pv.saveProfile(p,{now:true});
 for(const edit of [p=>({...p,gold:p.gold+1}),p=>({...p,levels:{...p.levels,hull:1}}),p=>({...p,stats:{...p.stats,batteryHits:1}}),p=>({...p,gear:{...p.gear,hatColor:1}}),p=>({...p,rev:p.rev+1}),p=>({...p,prestige:1})]){
  p=pv.cleanProfile(edit(p));const r=await pv.saveProfile(p,{background:true});assert.notEqual(r.idle,true);
  await tick(15000);assert.equal(actions('dev_sync').at(-1).profile.gold,p.gold);
 }
 assert.equal(actions('dev_sync').length,7);
 mock.timers.reset();
});
test('deferred gold, unacknowledged levels and stats, seed, old server, and error never suppress retry',async()=>{
 for(const variant of ['deferred','levels','stats','seed','old','error']){
  const pv=await setup();const p=pv.cleanProfile({gold:55,levels:{hull:2},stats:{botKills:1}});
  reply=r=>{
    if(variant==='error')return {ok:false,status:503,json:async()=>({error:'offline'})};
    const res=acknowledgment(r,variant==='deferred'?{gold:1}:variant==='levels'?{levels:{...p.levels,hull:0}}:variant==='stats'?{stats:{...p.stats,botKills:0}}:{});
    const orig=res.json;return {...res,json:async()=>{const j=await orig();if(variant==='deferred')j.behind=54;if(variant==='old')delete j.syncAck;if(variant==='seed')j.seeded=true;return j}};
  };
  await pv.saveProfile(p,{now:true});
  await tick(10000);
  assert.notEqual((await pv.saveProfile(p,{background:true})).idle,true,variant);
  await tick(15000);assert.equal(actions('dev_sync').length,2,variant);
 }
 mock.timers.reset();
});
test('deferred server credit response with newer rev reconciles local credit and does not reuse old ack',async()=>{
 const pv=await setup();const p=pv.cleanProfile({gold:55,rev:1});await pv.saveProfile(p,{now:true});
 await tick(10000);assert.equal((await pv.saveProfile(p,{background:true})).idle,true);
 reply=r=>acknowledgment(r,{gold:85,rev:2});
 await tick(10000);await pv.saveProfile(p,{background:true});await tick(15000);
 assert.equal(pv.readDevice().gold,85);assert.equal(pv.readDevice().rev,2);
 assert.notEqual((await pv.saveProfile(pv.readDevice(),{background:true})).idle,true);
 mock.timers.reset();
});
test('other tab stored edit, wallet link/token changes and expired session invalidate local skip',async()=>{
 const pv=await setup();let p=pv.cleanProfile({gold:55,rev:1});await pv.saveProfile(p,{now:true});
 const snap=JSON.parse(data.get(save));snap.profiles.device.gold=77;data.set(save,JSON.stringify(snap));
 // Existing save behavior remains ordinary, not pretending previous ack applies.
 assert.notEqual((await pv.saveProfile(p,{background:true})).idle,true);await tick(15000);
 data.set(wallet,JSON.stringify({wallet:'synthetic',token:'new-token',expires_at:expiry()}));
 await pv.saveProfile(p,{now:true});assert.equal(actions('save').length,1);
 data.set(wallet,JSON.stringify({wallet:'synthetic',token:'different-token',expires_at:expiry()}));
 assert.notEqual((await pv.saveProfile(p,{background:true})).idle,true);
 await tick(3000);assert.equal(actions('save').length,2);
 data.set(wallet,JSON.stringify({wallet:'synthetic',token:'different-token',expires_at:new Date(Date.now()-1).toISOString()}));
 assert.notEqual((await pv.saveProfile(p,{background:true})).idle,true);
 mock.timers.reset();
});
test('account and owner group periodic paths retain original scheduling and no acknowledgment request',async()=>{
 const pv=await setup('account'),p=pv.cleanProfile({gold:100});
 reply=r=>({ok:true,status:200,json:async()=>({ok:true,acct:{gold:100,pend:0,levels:p.levels,stats:p.stats}})});
 await pv.saveProfile(p,{now:true});await pv.saveProfile(p,{background:true});await tick(10000);
 assert.equal(actions('acct_sync').length,2);assert.ok(actions('acct_sync').every(r=>r.syncAck===undefined));
 const g=await setup('group'),gp=g.cleanProfile({gold:100});
 reply=r=>({ok:true,status:200,json:async()=>({gold:100,levels:gp.levels,seeded:true})});
 await g.loadProfile();assert.equal(g.groupActive(),true);
 await g.saveProfile(gp,{background:true});await tick(3000);
 await g.saveProfile(gp,{background:true});await tick(3000);
 assert.equal(actions('group_sync').length,3);assert.ok(actions('group_sync').every(r=>r.syncAck===undefined));
 mock.timers.reset();
});
