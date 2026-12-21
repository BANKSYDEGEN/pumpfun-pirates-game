// No production writes: test the actual Edge action dispatcher with a controlled RPC response.
import { islandAction } from "./island.ts";
const enc="a1111111-1111-4111-8111-111111111111";
const msg={spawn:0,x:1096,z:-94,net_id:"aaaaaa",reqId:"fixture_req01"};
const hit={...msg,encounter:enc,enemyX:1097,enemyZ:-94,weapon:"sword",damage:19};
const equal=(a: unknown,b: unknown)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw new Error(JSON.stringify({a,b}));};
function fixture(data:any, who:any={pid:"dev:test",raw:"dev:test",wallet:null,owner:false}) {
  const calls:any[]=[]; const mirrors:any[]=[];
  return {calls,mirrors,ctx:{db:{rpc:async(fn:string,args:any)=>{calls.push({fn,args});return{data,error:null};}},
    whoAmI:async()=>who,json:(status:number,b:any)=>new Response(JSON.stringify(b),{status}),
    acctBump:async(_db:any,raw:string,delta:number)=>{mirrors.push([raw,delta]);}}};
}
Deno.test("patrol start validates identity, spawn, request ID and finite coordinates before RPC",async()=>{
  const unauth=fixture({},null); let r=await islandAction(unauth.ctx,"isl_patrol_start",msg);equal(r.status,401);equal(unauth.calls.length,0);
  for(const bad of [{spawn:40},{spawn:"0"},{reqId:"short"},{x:null},{z:Infinity},{net_id:"bad"}]) {
    const f=fixture({}); r=await islandAction(f.ctx,"isl_patrol_start",{...msg,...bad});equal(r.status,400);equal(f.calls.length,0);
  }
});
Deno.test("start forwards only the authenticated player and fixed slot; payload cannot request money",async()=>{
  const f=fixture({ok:true,encounter:enc,hp:45,dead:false});
  const r=await islandAction(f.ctx,"isl_patrol_start",{...msg,pid:"dev:other",gold:1e7,delta:1e7});
  equal(r.status,200);equal((await r.json()).hp,45);
  equal(f.calls,[{fn:"pvp_patrol_op",args:{p_player:"dev:test",p_op:"start",p_spawn:0,p_req:msg.reqId,p_x:1096,p_z:-94,p_net:"aaaaaa",p_encounter:null,p_enemy_x:null,p_enemy_z:null,p_weapon:null,p_damage:null}}]);
  equal(f.mirrors,[]);
});
Deno.test("hit malformed damage/encounter/weapon/coordinate are rejected",async()=>{
  for (const bad of [{damage:1},{damage:45},{damage:19.5},{encounter:"bad"},{weapon:"cannon"},{enemyX:null}]) {
    const f=fixture({});const r=await islandAction(f.ctx,"isl_patrol_hit",{...hit,...bad});
    equal(r.status,400);equal(f.calls.length,0);
  }
});
Deno.test("expected cooldown and cadence are 200 state replies, not lost error bodies",async()=>{
  for (const why of ["respawn cooldown","hit cadence"]) {
    const f=fixture({ok:false,why,hp:26,left_s:0.5,encounter:enc});
    const r=await islandAction(f.ctx,why==="respawn cooldown"?"isl_patrol_start":"isl_patrol_hit",why==="respawn cooldown"?msg:hit);
    equal(r.status,200);equal(await r.json(),{ok:false,error:why,hp:26,encounter:enc,left_s:0.5});equal(f.mirrors,[]);
  }
});
Deno.test("partial hit returns server HP with no credit; committed kill mirrors exactly once, replay and owner do not mirror",async()=>{
  let f=fixture({ok:true,encounter:enc,hp:26,dead:false,delta:0});
  let r=await islandAction(f.ctx,"isl_patrol_hit",hit); equal(r.status,200);equal((await r.json()).hp,26);equal(f.mirrors,[]);
  const final={ok:true,encounter:enc,hp:0,dead:true,delta:50,gold:500,rev:8,owner:false,receipt:enc};
  f=fixture(final);r=await islandAction(f.ctx,"isl_patrol_hit",hit);equal(await r.json(),final);equal(f.mirrors,[["dev:test",50]]);
  f=fixture({...final,retry:true,gold:600,rev:9});r=await islandAction(f.ctx,"isl_patrol_hit",hit);equal((await r.json()).gold,600);equal(f.mirrors,[]);
  f=fixture({...final,owner:true}, {pid:"owner",raw:"dev:test",wallet:null,owner:true});r=await islandAction(f.ctx,"isl_patrol_hit",hit);equal((await r.json()).owner,true);equal(f.mirrors,[]);
  f=fixture(final, {pid:"wallet:W",raw:"wallet:W",wallet:"W",owner:false});r=await islandAction(f.ctx,"isl_patrol_hit",hit);equal((await r.json()).delta,50);equal(f.mirrors,[]);
});
