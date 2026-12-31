import {readFileSync} from 'node:fs';
import {createAccountPageGuard,accountRecoveryCopy} from '../js/localProgressExport.js';
const source=readFileSync(new URL('../js/pvpSave.js',import.meta.url),'utf8');
const block='const accountWriteGuard=createAccountPageGuard(localStorage);'+source.split('const accountWriteGuard=createAccountPageGuard(localStorage);',2)[1].split('function acct()',2)[0];
const flush='function acctFlush('+source.split('function acctFlush(',2)[1].split('async function acctSyncNow',2)[0];
const SOURCE="\nconst {localStorage,sessionStorage,store,tab,replace,acctRaw,opts,calls,incShop,incWrite,fakeApi,getStats}=stubs;\nconst DEVICE_KEY='pfp_pvp_save_v1',ACCT_KEY='pfp_acct_v1',GUEST_KEY='pfp_acct_guest_v1',PVP_FN_URL='mock',BUILD_VERSION='v1397',UPGRADES=[{id:'hull'}],PVP_SKIN_TIERS=[],PVP_UNLOCK_SKINS=[],GEAR_SLOTS={};\nlet acctPending={...initial,levels:{...initial.levels},stats:{...initial.stats}},acctTimer=0,acctHeld=0,acctFrozen=false,legacyLogoutSyncing=false,devChain=opts.devWait??Promise.resolve();\nconst acct=()=>opts.expired?null:JSON.parse(localStorage.getItem(ACCT_KEY)||'null');\nconst ls={get:k=>localStorage.getItem(k),set:(k,v)=>store.set(k,v)};\nconst deviceKey=()=>localStorage.getItem('pfp_pvp_dk_v1');\nconst readDevice=()=>JSON.parse(store.get('profile'));\nconst writeDevice=p=>{incWrite();store.set('profile',JSON.stringify(p));return true;};\nlet req=0;const reqId=()=>String(++req).padStart(24,'a');\nconst api=(a,b,o)=>fakeApi(b,o),takeShop=incShop,legacyLogoutPresent=()=>false,cleanProfile=x=>x,dispatchEvent=()=>{},CustomEvent=class{},Event=class{},setTimeout=()=>1,clearTimeout=()=>{};\n"+block+flush+"\nconst acctDrop=()=>preserveAccountRecovery(lastAccountSave||readDevice());\nreturn {flush:acctFlush,pending:()=>acctPending,flight:()=>acctFlightBody,recovery:recoveryReference,replace,acctRaw,store,calls,getStats,queue:p=>{acctPending=p}};\n";

import assert from 'node:assert/strict';
const initial={gold:1234,levels:{hull:1},stats:{kills:2},v:1};
function fixture(opts={}){
 const store=new Map(),tab=new Map(),localStorage={getItem:k=>store.get(k)??null,setItem:(k,v)=>{if(opts.full)throw Error('quota');store.set(k,v)}},sessionStorage={getItem:k=>tab.get(k)??null,setItem:(k,v)=>tab.set(k,v)};
 const acctRaw=(token,expires='future')=>JSON.stringify({token,expires_at:expires});
 const replace=(token,dk,profile)=>{store.set('pfp_acct_v1',acctRaw(token));store.set('pfp_pvp_dk_v1',dk);if(profile){store.set('profile',JSON.stringify(profile));store.set('pfp_pvp_save_v1',JSON.stringify({profiles:{device:profile}}));}};
 replace('old-token','old-device',initial);
 let calls=[],shops=0,writes=0,tries=0;const stubs={localStorage,sessionStorage,store,tab,replace,acctRaw,opts,calls,
  incShop:()=>shops++,incWrite:()=>writes++,getStats:()=>({shops,writes}),
  fakeApi:async(b,o)=>{calls.push(JSON.parse(JSON.stringify(b)));tries++;if(opts.waitResponse)await opts.waitResponse;if(opts.loseFirst&&tries===1)throw Error('lost response');if(opts.denied){let e=Error('unauthorized');e.status=401;throw e;}if(opts.reply)return opts.reply(b);return {acct:{gold:b.profile.gold+10,pend:0,levels:{hull:2},stats:{kills:b.profile.stats.kills+1}}};}};
 const code=new Function('stubs','initial','createAccountPageGuard','accountRecoveryCopy', SOURCE);
 return code(stubs,initial,createAccountPageGuard,accountRecoveryCopy);
}
let release;
let wait=new Promise(r=>release=r),a=fixture({devWait:wait});let f=a.flush();a.replace('new-token','new-device',{...initial,gold:777});release();let r=await f;
assert.equal(r.status,409);assert.equal(a.calls.length,0);assert.equal(a.pending().gold,1234);assert.equal(a.recovery().snapshots[0].profile.gold,1234);assert.equal(a.store.get('profile'),JSON.stringify({...initial,gold:777}));
console.log('old queued account held devChain, scope replaced: no HTTP, pending retained, original-only archive');
let done;wait=new Promise(r=>done=r);a=fixture({waitResponse:wait});f=a.flush();await Promise.resolve();await Promise.resolve();assert.equal(a.calls.length,1);a.replace('new-token','new-device',{...initial,gold:777});done();r=await f;
assert.equal(r.status,409);assert.equal(a.flight().gold,1234);assert.equal(a.getStats().shops,0);assert.equal(a.getStats().writes,0);assert.equal(a.recovery().snapshots[0].profile.gold,1234);console.log('old in-flight response: no replacement identity adoption; flight archived');
let resolveSame;wait=new Promise(r=>resolveSame=r);a=fixture({waitResponse:wait});f=a.flush();await Promise.resolve();await Promise.resolve();a.store.set('pfp_acct_v1',a.acctRaw('old-token','renewed'));a.queue({...initial,gold:1240});resolveSame();r=await f;
assert.equal(r.ok,true);assert.equal(a.pending().gold,1250);assert.equal(a.flight(),null);assert.equal(a.getStats().shops,1);assert.equal(a.getStats().writes,1);console.log('same token renewal: drift reconciles later queued body');
a=fixture({loseFirst:true});r=await a.flush();assert.equal(r.ok,false);assert.equal(a.pending().gold,1234);r=await a.flush();assert.equal(r.ok,true);assert.equal(a.calls.length,2);assert.equal(a.calls[0].profile.gold,a.calls[1].profile.gold);assert.equal(a.pending(),null);console.log('same-scope lost response: retries exact old body; success');
a=fixture({expired:true});r=await a.flush();assert.equal(r.status,401);assert.equal(a.pending().gold,1234);assert.equal(a.calls.length,0);assert.equal(a.recovery().snapshots[0].profile.gold,1234);console.log('expired account: no fallback/no drop, pending retained and archived');
a=fixture({denied:true,full:true});r=await a.flush();assert.equal(r.status,401);assert.equal(a.pending().gold,1234);assert.equal(a.flight().gold,1234);assert.equal(a.recovery().snapshots[0].profile.gold,1234);assert.equal(a.getStats().writes,0);console.log('401 + quota failure: no destructive restore, in-memory old copy kept');

a=fixture();a.queue(null);a.replace('new-token','new-device',{...initial,gold:777});r=await a.flush();assert.equal(r.status,409);assert.equal(a.calls.length,0);assert.equal(a.recovery().snapshots[0].profile.gold,1234);console.log('stale page before first save: original loaded profile captured, no replacement snapshot');


a=fixture({reply:b=>({rev:8,acct:{gold:b.profile.gold,pend:0,levels:b.profile.levels,stats:b.profile.stats}})});
r=await a.flush();assert.equal(r.ok,true);assert.equal(JSON.parse(a.store.get('profile')).rev,8);assert.equal(JSON.parse(a.store.get('profile')).gold,1234);
console.log('canonical revision only: fresh account device persists actual rev rather than staying zero');
let releaseRevision;wait=new Promise(resolve=>releaseRevision=resolve);
a=fixture({waitResponse:wait,reply:b=>({rev:8,acct:{gold:b.profile.gold,pend:0,levels:b.profile.levels,stats:b.profile.stats}})});
f=a.flush();await Promise.resolve();await Promise.resolve();a.queue({...initial,gold:1240,rev:9});
a.store.set('profile',JSON.stringify({...initial,gold:1240,rev:9}));releaseRevision();r=await f;
assert.equal(r.ok,true);assert.equal(a.pending().rev,9);assert.equal(a.pending().gold,1240);assert.equal(JSON.parse(a.store.get('profile')).rev,9);
console.log('delayed receipt cannot lower revision or overwrite later earnings');
