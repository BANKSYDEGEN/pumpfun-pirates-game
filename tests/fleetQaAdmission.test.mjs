import test from 'node:test';
import assert from 'node:assert/strict';
import {createFleetHarborNet,fleetTopic} from '../js/transport.js';
import {Room} from '../js/net.js';
import {myAt} from '../js/friends.js';
import {fleetQaAction} from '../supabase/functions/pvp/fleetQa.ts';
import {parseTopic} from '../supabase/functions/pvp/security.ts';
import {createHash} from 'node:crypto';
const epoch='10000000-2000-3000-4000-500000000000',epoch2='10000000-2000-3000-4000-600000000000',seat='fleetnet0123456789abcdef';
const reply=e=>({state:'play',copy:2,n:2,s:0,berth_v2:true,lease_ok:true,berth:'B10',fleet_admission:{protocol:1,copy:2,epoch:e,requires_all_clients:true,admission_locked_until_empty:true,legacy_spectators_excluded:true,prefix:'pfp-harbor'}});
const t=fleetTopic(2,epoch);
test('epoch topic is separate from normal Harbor and cannot be minted by old parser',()=>{
 assert.equal(parseTopic(t),null);assert.equal(parseTopic('pfp-harbor-2').kind,'harbor');assert.equal(parseTopic('pfp-harbor-friend-2').kind,'harbor');assert.equal(fleetTopic(0,epoch),null);assert.equal(fleetTopic(2,'not-an-epoch'),null);
});
test('fleet transport rejects legacy response; strict topic and exact Harbor seat sent; stale generation refresh rejected',async()=>{
 let r={state:'play',copy:2},token=null,opened,requests=[];
 const hb=createFleetHarborNet({myId:'fleetnet',callFleet:async(a,b)=>{
   requests.push([a,b]);return a==='fleet_admit_v4'?r:token;
 },openFleet:async(topic,net,cfg,ticket,required)=>{opened={topic,net,cfg,ticket,required};return {close(){this.closed=true}}}});
 assert.equal(hb.prefix,'pfp-harbor');assert.equal(hb.setPrefix('pfp-harbor'),'pfp-harbor');
 assert.equal((await hb.call('beat',{seat,revision:1})).state,'error');await assert.rejects(()=>hb.openRoom(2));
 r=reply(epoch);await hb.call('beat',{seat,revision:2});token={private:true,topic:t,jwt:'bad.test.token'};await hb.openRoom(2);
 assert.equal(opened.required,true);assert.equal(opened.topic,t);assert.equal(await opened.ticket('pfp-harbor-2'),null);
 token={private:true,topic:t,jwt:'bad.test.token'};assert.equal((await opened.ticket(t)).jwt,'bad.test.token');
 assert.equal(requests.at(-1)[1].seat,seat);
 r=reply(epoch2);await hb.call('beat',{seat,revision:3});
 assert.equal(await opened.ticket(t),null);assert.equal((await hb.call('spec',{seat})).state,'error');
 await hb.call('leave',{seat});await assert.rejects(()=>hb.openRoom(2));
});
test('strict Room never connects or falls back if token missing or private join refused; legacy behavior unchanged',async()=>{
 const calls=[];
 class Fake extends Room {async _connect(jwt){calls.push(jwt);if(jwt)throw new Error('join refused: fixture');return this}}
 const no=new Fake(t,{requirePrivate:true,ticket:async()=>null});await assert.rejects(()=>no.connect(),/private ticket required/);assert.deepEqual(calls,[]);
 const denied=new Fake(t,{requirePrivate:true,ticket:async()=>({jwt:'a.b.c'})});await assert.rejects(()=>denied.connect(),/join refused/);assert.deepEqual(calls,['a.b.c']);
 const expired=new Fake(t,{requirePrivate:true,ticket:async()=>null});expired.open=true;expired.isPrivate=true;await expired.refresh();assert(expired.closed);assert(!expired.open);
 const old=new Fake('pfp-harbor-2',{ticket:async()=>({jwt:'a.b.c'})});await old.connect();assert.deepEqual(calls,['a.b.c','a.b.c',null]);
});
const request={action:'fleet_ticket_v4',prefix:'pfp-harbor',net:'fleetnet',seat,copy:2,epoch,topic:t};
const mk=(extra={})=>{const calls=[];const c={enabled:true,secret:'synthetic-staging-key',whoAmI:async()=>({pid:'test-player'}),json:(s,b)=>Response.json(b,{status:s}),sha256:async s=>createHash('sha256').update(s).digest('hex'),db:{rpc:async(n,args)=>{calls.push([n,args]);return {data:n==='pvp_fleet_v4'?reply(epoch):true}}},...extra};return {c,calls}};
test('Edge requires deployment switch, authenticated seat, exact topic; only correct private token minted, no public kill ledger writes',async()=>{
 for(const [ctx,body,status] of [[mk({enabled:false}),request,404],[mk({secret:''}),request,404],[mk({whoAmI:async()=>null}),request,401],[mk(),{...request,seat:'wrongseat12345'},400],[mk(),{...request,topic:'pfp-harbor-2'},400]]){
  assert.equal((await fleetQaAction(ctx.c,body)).status,status);assert.equal(ctx.calls.length,0);
 }
 const ctx=mk();const response=await fleetQaAction(ctx.c,request),result=await response.json(), claims=JSON.parse(Buffer.from(result.jwt.split('.')[1],'base64url').toString('utf8'));
 assert.equal(response.status,200);assert.equal(result.private,true);assert.equal(claims.pfp_topic,t);assert.equal(claims.exp-claims.iat,25);assert.deepEqual(ctx.calls.map(s=>s[0]),['pvp_rl_hit','pvp_fleet_ticket_v4']);
 const denied=mk({db:{rpc:async(n)=>({data:n==='pvp_rl_hit'})}});assert.equal((await fleetQaAction(denied.c,request)).status,403);
 const admit=mk();let r=await fleetQaAction(admit.c,{...request,action:'fleet_admit_v4',op:'beat',revision:1,intent:'spawn'});
 assert.equal(r.status,200);assert.equal(admit.calls[0][0],'pvp_fleet_v4');assert.equal(admit.calls[0][1].p_pid,'test-player');
});
test('friend presence keeps ordinary Harbor copy and private codes unchanged; test cohort is not a legacy join destination',()=>{
 const pv={active:true,where:'harbor',harborInfo:()=>({prefix:'pfp-harbor',copy:2,fleetCapable:true})},g={mode:'pvp',state:'playing'};
 assert.deepEqual(myAt(pv,g),{w:'harbor',prefix:'pfp-harbor',copy:2,fleetProtocol:1,protocol:1});pv.harborInfo=()=>({prefix:'pfp-harbor-friend',copy:3});assert.deepEqual(myAt(pv,g),{w:'harbor',prefix:'pfp-harbor-friend',copy:3});
});

test('modern friend destinations include exact copy/compatibility; old clients never receive joinable modern room',async()=>{
 const {friendAction}=await import('../supabase/functions/pvp/friends.ts');
 const {joinPlan}=await import('../js/friends.js');
 let calls=[];
 const db={rpc:async(n,o)=>{calls.push(n);if(n==='pvp_rl_hit')return {data:true};if(n==='pvp_friend_seen')return {data:null};
 if(n==='pvp_friend_op')return {data:{ok:true,me:'Me',friends:[{n:'Old',on:true,w:'harbor',prefix:'pfp-harbor',copy:1,room_n:1},{n:'New',on:true,w:'harbor',prefix:'pfp-harbor-friend',copy:2,room_n:2}]}};
 if(n==='pvp_fleet_lookup_many_v4')return {data:{'pfp-harbor:1':0,'pfp-harbor-friend:2':1}};
 throw Error(n);}};
 const c={db,whoAmI:async()=>({pid:'fixture'}),json:(s,o)=>Response.json(o,{status:s}),fleetEnabled:true};
 const old=await (await friendAction(c,'fr_list',{at:{w:'harbor',prefix:'pfp-harbor',copy:1}})).json();
 assert.equal(joinPlan(old.friends[0]).ok,true);assert.equal(joinPlan(old.friends[1]).ok,false);
 const modern=await (await friendAction(c,'fr_list',{at:{w:'harbor',prefix:'pfp-harbor',copy:1,fleetProtocol:1}})).json();
 assert.deepEqual(joinPlan(modern.friends[0]).server,{kind:'pick',arg:1,copy:1,protocol:0});
 assert.deepEqual(joinPlan(modern.friends[1]).server,{kind:'own',arg:'FRIEND',copy:2,protocol:1});
 calls=[];await friendAction({...c,fleetEnabled:false},'fr_list',{at:{w:'harbor',prefix:'pfp-harbor',copy:1}});assert(!calls.includes('pvp_fleet_lookup_many_v4'));
});
test('ledger room only issued for separately enabled public fleet, never for private code',async()=>{
 const room='f1:2:'+epoch.replaceAll('-','');
 const ctx=mk({ledgerEnabled:true,ipHash:'fixture-ip',db:{rpc:async(n,args)=>({data:n==='pvp_fleet_match_v4'?room:true})}});
 let r=await fleetQaAction(ctx.c,request);assert.equal((await r.json()).ledgerRoom,room);
 r=await fleetQaAction(ctx.c,{...request,prefix:'pfp-harbor-private'});assert.equal((await r.json()).ledgerRoom,null);
});

test('explicit opaque public mode never uses old topic or masquerades as private; wrong seat denied by service route',async()=>{
 const topic='pfp-fleet-cap-'+'a'.repeat(64);let opened;
 const ctx=mk({secret:'',capabilityPublic:true,db:{rpc:async(n)=>({data:n==='pvp_fleet_capability_v4'?topic:true})}});
 const res=await fleetQaAction(ctx.c,request),body=await res.json();assert.equal(res.status,200);assert.equal(body.private,false);assert.equal(body.transport,'capability-public');assert.equal(body.topic,topic);assert.equal(body.jwt,undefined);assert.equal(body.ledgerRoom,null);
 const invalid=mk({secret:'',capabilityPublic:true,db:{rpc:async(n)=>({data:n==='pvp_rl_hit'})}});assert.equal((await fleetQaAction(invalid.c,request)).status,403);
 const hb=createFleetHarborNet({myId:'fleetnet',callFleet:async(a,b)=>a==='fleet_admit_v4'?reply(epoch):body,
 openFleet:async(topic,net,cfg,ticket,required)=>{opened={topic,ticket,required};return {close(){this.closed=true}}}});
 await hb.call('beat',{seat,revision:1});const link=await hb.openRoom(2);
 assert.deepEqual(opened,{topic,ticket:null,required:false});assert.equal(link.fleetTransport,'capability-public');link.close();
 assert.equal(parseTopic(topic),null);
});
