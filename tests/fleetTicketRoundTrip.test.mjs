import test from 'node:test';
import assert from 'node:assert/strict';
import {fleetQaAction} from '../supabase/functions/pvp/fleetQa.ts';
const epoch='10000000-2000-3000-4000-500000000000',seat='fleetnet0123456789abcdef',topic='pfp-fleet-cap-'+'a'.repeat(64);
const req={action:'fleet_ticket_v4',prefix:'pfp-harbor',net:'fleetnet',seat,copy:2,epoch,topic:'pfp-fleet1-2-'+epoch};
const expected={p_pid:'test-player',p_net:'fleetnet',p_seat:seat,p_prefix:'pfp-harbor',p_copy:2,p_epoch:epoch};
function ctx({cap=topic,rate=true,delay=0,secret='',publicMode=true,allowed=true}={}){
 const calls=[],c={enabled:true,secret,capabilityPublic:publicMode,whoAmI:async()=>allowed?{pid:'test-player'}:null,json:(s,b)=>Response.json(b,{status:s}),sha256:async()=>('0'.repeat(64)),db:{rpc:async(n,a)=>{calls.push([n,a]);if(delay)await new Promise(r=>setTimeout(r,delay));return {data:n==='pvp_rl_hit'?rate:n==='pvp_fleet_capability_v4'?cap:n==='pvp_fleet_ticket_v4'?true:null};}}};
 return{c,calls};
}
test('public capability reuses existing atomic exact-seat predicate in one lookup after rate guard; private still mandatory ticket',async()=>{
 const x=ctx(),r=await fleetQaAction(x.c,req),body=await r.json();
 assert.equal(r.status,200);assert.equal(body.topic,topic);assert.equal(body.private,false);assert.deepEqual(x.calls.map(x=>x[0]),['pvp_rl_hit','pvp_fleet_capability_v4']);assert.deepEqual(x.calls[1][1],expected);
 for(const cap of [null,false,'pfp-harbor-2']){const d=ctx({cap});assert.equal((await fleetQaAction(d.c,req)).status,403);assert.deepEqual(d.calls.map(x=>x[0]),['pvp_rl_hit','pvp_fleet_capability_v4']);}
 const limited=ctx({rate:false});assert.equal((await fleetQaAction(limited.c,req)).status,429);assert.equal(limited.calls.length,1);
 const denied=ctx({allowed:false});assert.equal((await fleetQaAction(denied.c,req)).status,401);assert.equal(denied.calls.length,0);
 const wrong=ctx();assert.equal((await fleetQaAction(wrong.c,{...req,topic:'pfp-fleet-cap-'+'b'.repeat(64)})).status,403);assert.equal(wrong.calls.length,2);
 const privateMode=ctx({secret:'synthetic-fixture',publicMode:false});assert.equal((await fleetQaAction(privateMode.c,req)).status,200);assert.deepEqual(privateMode.calls.map(x=>x[0]),['pvp_rl_hit','pvp_fleet_ticket_v4']);
});
test('with controlled 36ms DB RTT the redundant sequential call removal saves one RTT',async()=>{
 const delay=36,baseline=[],fast=[];for(let i=0;i<5;i++){
  let t=performance.now();await new Promise(r=>setTimeout(r,delay));await new Promise(r=>setTimeout(r,delay));await new Promise(r=>setTimeout(r,delay));baseline.push(performance.now()-t);
  const x=ctx({delay});t=performance.now();assert.equal((await fleetQaAction(x.c,req)).status,200);fast.push(performance.now()-t);
 }
 const med=a=>a.sort((x,y)=>x-y)[2],b=med(baseline),f=med(fast);console.log({fixtureRtt:delay,baselineMs:b,candidateMs:f,savedMs:b-f});assert.ok(b-f>delay*.6);
});
