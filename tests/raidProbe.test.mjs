import test from 'node:test';import assert from 'node:assert/strict';import {createRaidProbe,validRaidProbe} from '../js/dock/raidProbe.js';
const good={ok:true,certified:true,roleAccepted:true,scopeAccepted:true,noLease:true,inputDenied:true,roleStatus:200,inputStatus:200};
test('strict inert receipt cannot report certification if any check missing',()=>{assert(validRaidProbe(good));for(const k of Object.keys(good))assert(!validRaidProbe({...good,[k]:false}),k);assert(!validRaidProbe({ok:true}));});
test('explicit owner proof only, no auto requests, does not start/enable',async()=>{let allowed=false,identity='captain',calls=[],r=createRaidProbe({allowed:()=>allowed,identity:()=>{const x=identity;return ()=>x===identity},call:async a=>{calls.push(a);return a==='admin_status'?{ok:true,owner:true}:good}});
 assert.deepEqual(calls,[]);assert(!await r.run());assert.deepEqual(calls,[]);allowed=true;assert(await r.run());assert.deepEqual(calls,['admin_status','admin_raid_role_probe_v1']);assert(r.state().verified);identity='new';assert(!r.state().verified);r.clear();assert.equal(r.state().result,null);
});
test('server denies owner and stale identity cannot persist response',async()=>{let id='A',allow=true,gate=true,recv,calls=[];const p=createRaidProbe({allowed:()=>allow,identity:()=>{const a=id;return ()=>a===id},call:async a=>{calls.push(a);return a==='admin_status'?{ok:true,owner:gate}:new Promise(r=>recv=r)}});
 gate=false;assert(!await p.run());assert.deepEqual(calls,['admin_status']);gate=true;const f=p.run();await Promise.resolve();id='B';recv(good);assert(!await f);assert(!p.state().verified);
});
