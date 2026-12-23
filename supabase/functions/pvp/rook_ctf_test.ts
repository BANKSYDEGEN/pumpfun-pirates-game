// Isolated dispatcher fixture, no production calls.
import { islandAction } from "./island.ts";
const match="a1111111-1111-4111-8111-111111111111";
const msg={op:"join",net_id:"aaaaaa",seat:"aaaaaaacbdef1234567890",team:"red",x:1126.66,y:72.5,z:-288,ground:true,alive:true};
const state={match,phase:"live",side:"red",score:{red:1,blue:0}};
const equal=(a:unknown,b:unknown)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw new Error(JSON.stringify({a,b}));};
function fixture(data:any,who:any={pid:"dev:test",raw:"dev:test",wallet:null,owner:false}){
 const calls:any[]=[],mirrors:any[]=[];
 return{calls,mirrors,ctx:{db:{rpc:async(fn:string,args:any)=>{calls.push({fn,args});return{data,error:null};}},
 whoAmI:async()=>who,json:(status:number,b:any)=>new Response(JSON.stringify(b),{status}),acctBump:async(_db:any,raw:string,delta:number)=>{mirrors.push([raw,delta]);}}};
}
Deno.test("CTF identity and malformed operation gate",async()=>{
 const f=fixture({},null);equal((await islandAction(f.ctx,"isl_ctf",msg)).status,401);equal(f.calls.length,0);
 for(const bad of [{op:"grant"},{net_id:"short"},{seat:"aaaaaawrong"},{team:"green"},{op:"take",match:"bad"},{op:"capture",match,reqId:"short"}]){
   const g=fixture({});equal((await islandAction(g.ctx,"isl_ctf",{...msg,...bad})).status,400);equal(g.calls.length,0);
 }
});
Deno.test("CTF forwards authoritative player and does not forward arbitrary money",async()=>{
 const f=fixture({ok:true,state});
 equal((await islandAction(f.ctx,"isl_ctf",{...msg,pid:"dev:other",delta:9999,amount:9999})).status,200);
 equal(f.calls,[{fn:"pvp_ctf_op_v2",args:{p_player:"dev:test",p_op:"join",p_net:"aaaaaa",p_seat:"aaaaaaacbdef1234567890",p_team:"red",p_match:null,p_req:null,p_x:1126.66,p_y:72.5,p_z:-288,p_ground:true,p_alive:true}}]);
 equal(f.mirrors,[]);
});
Deno.test("Yellow is valid for joining and picking up a flag",async()=>{
 for(const op of ["join","take"]){
  const f=fixture({ok:true,state});
  const res=await islandAction(f.ctx,"isl_ctf",{...msg,op,match,team:"yellow",x:975.38,y:161.28,z:438});
  equal(res.status,200);equal(f.calls[0].args.p_team,"yellow");
  equal(f.calls[0].args.p_op,op);
 }
});
Deno.test("CTF stateful gameplay refusal preserves state body",async()=>{
 const f=fixture({ok:false,error:"return your flag first",state});
 const res=await islandAction(f.ctx,"isl_ctf",{...msg,op:"capture",match,reqId:"test_0001"});
 equal(res.status,200);equal(await res.json(),{ok:false,error:"return your flag first",state});equal(f.mirrors,[]);
});
Deno.test("CTF capture mirror and replay only once; wallet/owner not mirrored",async()=>{
 const body={...msg,op:"capture",match,reqId:"test_0002"};
 const r={ok:true,capture:true,delta:100,gold:1100,rev:6,owner:false,match,state};
 let f=fixture(r);equal(await(await islandAction(f.ctx,"isl_ctf",body)).json(),r);equal(f.mirrors,[["dev:test",100]]);
 f=fixture({...r,retry:true,gold:1200,rev:8});equal((await(await islandAction(f.ctx,"isl_ctf",body)).json()).gold,1200);equal(f.mirrors,[]);
 f=fixture({...r,owner:true},{pid:"owner",raw:"dev:test",wallet:null,owner:true});await islandAction(f.ctx,"isl_ctf",body);equal(f.mirrors,[]);
 f=fixture(r,{pid:"wallet:W",raw:"wallet:W",wallet:"W",owner:false});await islandAction(f.ctx,"isl_ctf",body);equal(f.mirrors,[]);
});
