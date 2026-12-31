import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {friendAutoJoinMode,initialFriendHarbor,populatedPublicHarbor,pickAutoJoin,joinPlan} from '../js/friends.js';
const source=readFileSync(new URL('../js/pvp.js',import.meta.url),'utf8');
const section=(a,b)=>source.slice(source.indexOf(a),source.indexOf(b,source.indexOf(a)));
const f=(o={})=>({n:'Mate',on:true,w:'harbor',code:'',copy:4,room_n:1,cap:8,full:false,protocol:1,...o});
test('unset friend preference favors accepted same-protocol public friends, explicit OFF preserved',async()=>{
 assert.equal(friendAutoJoinMode({getItem:()=>null}),'public');assert.equal(friendAutoJoinMode({getItem:()=> '0'}),'off');assert.equal(friendAutoJoinMode({getItem:()=> '1'}),'all');
 const lookup=async()=>({ok:true,protocol:1});
 assert.deepEqual(await initialFriendHarbor({friends:[f(),f({copy:3,code:'PRIVATE',room_n:7}),f({copy:2,protocol:0,room_n:6})],mode:'public',protocol:1,lookup}),{prefix:'pfp-harbor',copy:4,protocol:1});
 assert.equal(await initialFriendHarbor({friends:[f()],mode:'off',protocol:1,lookup}),null);
 assert.equal(await initialFriendHarbor({friends:[f()],mode:'all',protocol:1,lookup,prefix:'pfp-harbor-private'}),null);
 assert.equal(await initialFriendHarbor({friends:[f()],mode:'public',protocol:1,lookup:async()=>({ok:true,protocol:0})}),null);
 assert.equal(await initialFriendHarbor({friends:[f()],mode:'public',protocol:1,lookup:async()=>null}),null);
 assert.deepEqual(await initialFriendHarbor({friends:[f({protocol:0})],mode:'all',protocol:1,lookup:async()=>({ok:true,protocol:0})}),{prefix:'pfp-harbor',copy:4,protocol:0});
});
test('same copy number in incompatible protocol is not already with friend; stay with a friend in full room',()=>{
 assert.equal(joinPlan(f(),{w:'harbor',prefix:'pfp-harbor',copy:4,protocol:0}).ok,true);
 assert.equal(pickAutoJoin([f({full:true,room_n:8}),f({copy:6})],{w:'harbor',prefix:'pfp-harbor',copy:4,protocol:1}),null);
});
const prepare=section('  async function prepareBerth(','  function sameArrivalBerth(');
const make=new Function('h','populatedPublicHarbor',`
 let spawnBerthPlan=null,firstBerthSea=false,leaseWanted=null,leaseV2=false,confirmedBerth=null,preparedResume=null,leaseRevision=0,hbSeatId='seat-a';
 let prefix=h.prefix||'pfp-harbor',protocol=1;
 const fleetQa=true,QS=new URLSearchParams();
 const HB_CAP=null,name='Fixture',hb={copy:0,wantCopy:0,gen:0};
 const hbNet={get prefix(){return prefix},get protocol(){return protocol},setPrefix(v){prefix=v},setProtocol(v){protocol=v},
 status:async()=>h.status??{ok:true,enabled:true},lookup:async(p,c)=>{h.calls.push(['lookup',p,c]);return {ok:true,protocol:h.lookup??1};},call:async(op,o)=>{h.calls.push([op,o.wantCopy,prefix,protocol]);return {state:'play',copy:h.assigned??o.wantCopy??1,berth_v2:true,lease_ok:true,berth:'B1'};}};
 const readPublicHarborDirectory=async()=>h.directory??null;
 const friendAutoJoinMode=()=>h.mode??'public',invApi=async(a,b)=>{h.calls.push([a,b]);return h.list??{ok:true,friends:h.friends||[]};},captureInventoryOwner=()=>{const id=h.owner;return ()=>id===h.owner;};
 const applyHarborSeat=r=>{hb.copy=r.copy}; 
 ${prepare}
 return {prepare:prepareBerth,hb,plan:()=>spawnBerthPlan,seat(){hbSeatId='seat-b';hb.gen++}};
`);
test('actual prepareBerth requests friends copy before first spawn; no second seat',async()=>{
 const h={calls:[],friends:[f()]},a=make(h,populatedPublicHarbor);await a.prepare();
 assert.deepEqual(h.calls,[['fr_list',{at:{fleetProtocol:1}}],['lookup','pfp-harbor',4],['beat',4,'pfp-harbor',1]]);
 assert.equal(a.hb.copy,4);assert.equal(a.plan().copy,4);
});
test('actual prepareBerth honors OFF, private server and resume; unavailable friend falls back to ordinary safe auto',async()=>{
 for(const [h,resume,expected] of [[{calls:[],mode:'off',friends:[f()]},null,null],[{calls:[],prefix:'pfp-harbor-own',friends:[f()]},null,null],[{calls:[],friends:[f()],mode:'off'},{prefix:'pfp-harbor',copy:2},null],[{calls:[],lookup:0,friends:[f()]},null,null]]){
   const a=make(h,populatedPublicHarbor);await a.prepare(resume);assert.equal(h.calls.at(-1)[1],expected);
   if(h.mode==='off'||h.prefix)assert.ok(!h.calls.some(x=>x[0]==='fr_list'));
 }
});
const switchSource=section('  async function switchServer(plan)','  const serverPicker =');
const mkSwitch=new Function('h',`
 let active=true,where='harbor',spec={on:false},lob={state:'harbor'},fleetQa=true,hbSeatId='old';
 let pfx='pfp-harbor',protocol=1;
 const hb={copy:1,n:1,s:0,gen:0,beatAt:0,copies:[],wantCopy:0},room={open:true};
 const hbNet={get prefix(){return pfx},get protocol(){return protocol},setPrefix(v){pfx=v},setProtocol(v){protocol=v},status:async()=>({ok:true,enabled:true}),lookup:async()=>({ok:true,protocol:1})};
 const K={banner:(...x)=>h.banners.push(x)},esc=x=>x,markInput=()=>{},harborUi=()=>{},hud=()=>{},netGate={ok(){}},serverLabel=({copy})=>'HARBOR #'+copy;
 const hbLeave=()=>{hb.gen++;hbSeatId='new';hb.copy=0;return Promise.resolve();};
 const hbTick=()=>new Promise(r=>{h.reply=()=>{hb.copy=h.assigned??0;hb.n=h.n??1;r(h.blocked?{leaseBlocked:true}:{copy:hb.copy});};});
 ${switchSource}
 return {switchServer,hb};
`);
const plan={ok:true,prefix:'pfp-harbor',label:'HARBOR #4',wantCopy:4};
test('actual friend switch waits for actual admission; mismatch is never success',async()=>{
 const h={assigned:2,banners:[]},a=mkSwitch(h);let done=false;const p=a.switchServer(plan).then(r=>{done=true;return r;});
 await new Promise(r=>setImmediate(r));assert.equal(done,false);assert.equal(h.banners.length,0);h.reply();const result=await p;assert.equal(result.ok,false);assert.match(result.why,/Joined HARBOR #2 instead/);
});
test('actual confirmed copy succeeds; occupied prior berth gives explicit action instead of false multiplayer success',async()=>{
 for(const blocked of [false,true]){const h={assigned:4,blocked,banners:[]},a=mkSwitch(h);const p=a.switchServer(plan);await new Promise(r=>setImmediate(r));h.reply();const result=await p;assert.equal(result.ok,!blocked);if(blocked)assert.match(result.why,/Undock/);else assert.equal(result.copy,4);}
});

test('public match packs fullest compatible room, tie favors friends, never private or full',async()=>{
 const d={ok:true,cap:8,pirates:17,copies:[[1,2],[2,7],[3,8]]};
 const lookup=async(p,c)=>({ok:true,protocol:1});
 assert.deepEqual(await populatedPublicHarbor({directory:d,friends:[f({copy:1,room_n:2})],mode:'all',lookup}),{prefix:'pfp-harbor',copy:2,protocol:1});
 assert.equal((await populatedPublicHarbor({directory:{...d,copies:[[1,7],[2,7]]},friends:[f({copy:2,room_n:7})],mode:'public',lookup})).copy,2);
 assert.equal((await populatedPublicHarbor({directory:d,mode:'off',lookup:async(p,c)=>({ok:true,protocol:c===2?0:1})})).copy,1);
 assert.equal(await populatedPublicHarbor({directory:{...d,copies:[[3,8]]},mode:'all',friends:[f({copy:1,code:'OWN'})],lookup}),null);
});
test('actual fresh entry selects most populated even when friends disabled and a public resume is empty',async()=>{
 const h={calls:[],mode:'off',directory:{ok:true,cap:8,pirates:7,copies:[[5,7]]}};
 const a=make(h,populatedPublicHarbor);await a.prepare({prefix:'pfp-harbor',copy:2});
 assert.deepEqual(h.calls,[['lookup','pfp-harbor',5],['beat',5,'pfp-harbor',1]]);
});
