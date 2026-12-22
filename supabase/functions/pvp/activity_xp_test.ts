// Isolated Edge dispatcher tests. No live identity, credentials or RPCs.
import { readFileSync } from "node:fs";
import { equal, deepEqual } from "node:assert/strict";
import { test } from "node:test";
import { ACTIVITY_XP, earnedActivityXp } from "./xp.ts";
import { islandAction } from "./island.ts";
import { deepTreasureAction } from "./deepTreasure.ts";
const pid="dev:"+"a".repeat(24);
const enc="c1111111-1111-4111-8111-111111111111";
const req="fixture_req01";
const who={pid,raw:pid,wallet:null,owner:false};
function fake(routes: Record<string,unknown>={}, xpEnabled=true) {
  const calls: [string, any][]=[];
  const seen = new Set<string>();
  const db={ async rpc(name:string,b:any) {
    calls.push([name,b]);
    if (name in routes) return { data:routes[name] };
    if(name==="pvp_rl_hit") return {data:true};
    if(name==="pvp_xp_award") {
      const key = [b.p_player,b.p_source,b.p_event_id].join("/");
      const duplicate = seen.has(key); seen.add(key);
      return {data:{ok:true,duplicate,awarded_xp:duplicate?0:b.p_amount}};
    }
    throw new Error("Unexpected SQL call "+name);
  }};
  const ctx={db,xpEnabled,whoAmI:async()=>who,json:(status:number,body:unknown)=>new Response(JSON.stringify(body),{status}),
    ownedSet:async()=>new Set<string>(),getGear:async()=>null};
  return {ctx,calls};
}
test("feature flag, malformed receipts, and replays are no-ops; amount and caps are fixed server-side",async()=>{
  const f=fake();
  deepEqual(await earnedActivityXp(f.ctx,pid,"fish_landed",enc,{ok:false}),{});
  deepEqual(await earnedActivityXp(f.ctx,pid,"fish_landed",enc,{ok:true,retry:true}),{});
  deepEqual(await earnedActivityXp(f.ctx,pid,"fish_landed","client_id",{ok:true}),{});
  deepEqual(await earnedActivityXp({...f.ctx,xpEnabled:false},pid,"fish_landed",enc,{ok:true}),{});
  deepEqual(f.calls,[]);
  deepEqual(await earnedActivityXp(f.ctx,pid,"fish_landed",enc,{ok:true}),{xpEarned:10});
  deepEqual(f.calls.map(c=>c[0]),["pvp_rl_hit","pvp_xp_award"]);
  equal(f.calls[0][1].p_max,ACTIVITY_XP.fish_landed.max);
  equal(f.calls[1][1].p_amount,10);
  deepEqual(await earnedActivityXp(f.ctx,pid,"fish_landed",enc,{ok:true}),{});
  const capped=fake({pvp_rl_hit:false});
  deepEqual(await earnedActivityXp(capped.ctx,pid,"fish_landed",enc,{ok:true}),{});
  equal(capped.calls.length,1);
});
test("deep salvage uses committed server receipt, rejects unsuccessful claims and prevents old receipt backfill",async()=>{
  const receipt="dt_"+"b".repeat(32);
  for(const [d,xp] of [[{ok:true,site:"deep_blackwake",receipt,nextClaimAt:999},100],
      [{ok:true,site:"deep_blackwake",receipt,retry:true,nextClaimAt:999},undefined],
      [{ok:false,error:"out of air"},undefined]] as const) {
    const f=fake({pvp_deep_treasure_claim:d});
    const r=await deepTreasureAction(f.ctx,"deep_treasure_claim",{site:"deep_blackwake",reqId:req,xpEarned:9999});
    equal((await r.json()).xpEarned,xp);
    equal(f.calls.some(c=>c[0]==="pvp_xp_award"),xp!==undefined);
    if(xp)equal(f.calls.at(-1)?.[1].p_event_id,receipt);
  }
});
test("only CTF captures, defeated patrols and committed rum sales award fixed XP",async()=>{
  const room={net_id:"aaaaaa",x:1096,y:72,z:-94,ground:true,alive:true,reqId:req};
  const ctf={...room,op:"capture",match:enc};
  const pat={...room,spawn:0,encounter:enc,enemyX:1097,enemyZ:-94,weapon:"sword",damage:19};
  const rum={item:"isl:cottage_spiced_rum",qty:1,shop:"tavern",reqId:req};
  const cases = [
    ["isl_ctf",ctf,"pvp_ctf_op",{ok:true,capture:true,delta:100},50,req],
    ["isl_ctf",ctf,"pvp_ctf_op",{ok:true,capture:true,delta:100,retry:true},undefined,req],
    ["isl_ctf",{...ctf,op:"leave"},"pvp_ctf_op",{ok:true,delta:0},undefined,req],
    ["isl_patrol_hit",pat,"pvp_patrol_op",{ok:true,dead:false,hp:25},undefined,enc],
    ["isl_patrol_hit",pat,"pvp_patrol_op",{ok:true,dead:true,delta:50,receipt:enc},25,enc],
    ["isl_patrol_hit",pat,"pvp_patrol_op",{ok:true,dead:true,delta:50,receipt:enc,retry:true},undefined,enc],
    ["isl_sell",rum,"pvp_isl_sell",{ok:true,sold:1,delta:175,item:rum.item},30,req],
    ["isl_sell",rum,"pvp_isl_sell",{ok:true,sold:1,delta:175,item:rum.item,retry:true},undefined,req],
    ["isl_sell",{...rum,shop:"rum"},"pvp_isl_sell",{ok:true,sold:1,delta:140,item:rum.item},undefined,req],
    ["isl_crate",{reqId:req,tier:"standard",run:"fixture_crate"},"pvp_isl_crate",{ok:true,delta:100},undefined,req],
  ] as const;
  for(const [action,args,rpc,body,wants,event] of cases) {
    const f=fake({[rpc]:body});
    const r=await islandAction(f.ctx,action,{...args,xpEarned:99999,playerId:"dev:untrusted"});
    equal(r.status,200,action);
    equal((await r.json()).xpEarned,wants,action);
    const award=f.calls.find(c=>c[0]==="pvp_xp_award")?.[1];
    equal(award?.p_event_id,wants===undefined?undefined:event,action);
    if(award) equal(award.p_player,pid);
  }
});
test("XP gate refusal leaves an otherwise valid game receipt intact",async()=>{
  const f=fake({pvp_ctf_op:{ok:true,capture:true,delta:100,gold:500},pvp_rl_hit:false});
  const r=await islandAction(f.ctx,"isl_ctf",{op:"capture",match:enc,net_id:"aaaaaa",reqId:req});
  deepEqual(await r.json(),{ok:true,capture:true,delta:100,gold:500,owner:false});
});

test("one XP award per landed dock/pole ticket, never for a bite, retry or instant-fish",async()=>{
  const secret="local-fixture-not-a-real-key";
  const deno=(globalThis as any).Deno;
  const previous=deno?.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (deno) deno.env.set("SUPABASE_SERVICE_ROLE_KEY",secret);
  else (globalThis as any).Deno={env:{get:(k:string)=>k==="SUPABASE_SERVICE_ROLE_KEY"?secret:undefined}};
  try {
    const { inventoryAction,signFishTicket }=await import("./inventory.ts");
    const f=fake({
      pvp_fish_catch:{ok:true,item:"fish:minnow"},
      pvp_inv_gun_drop:{items:[]},
    });
    const seen=new Set<string>();
    const db={...f.ctx.db,from(table:string){
      if(table==="pvp_inv_once") return {insert:async({k}:{k:string})=>{
        if(seen.has(k)) return {error:{code:"23505"}};
        seen.add(k); return {error:null};
      }};
      if(table==="pvp_flags") return {select:()=>({eq:()=>({limit:async()=>({data:[{on_:true}]})})})};
      if(table==="pvp_scuba_state") return {select:()=>({eq:()=>({maybeSingle:async()=>({data:null})})})};
      throw new Error("Unexpected table "+table);
    }};
    const ctx={...f.ctx,db,mapSpots:[],boostsOf:async()=>({}),
      ownedSet:async()=>new Set(["gear:rod:fishing_pole"]),getGear:async()=>({rod:"fishing_pole"})};
    const awards=()=>f.calls.filter(c=>c[0]==="pvp_xp_award").length;
    const bite=await inventoryAction(ctx,"inv_fish_bite",{});
    equal(bite.status,200);
    equal(awards(),0);
    for (const m of ["dock","pole"] as const) {
      const ticket=await signFishTicket(secret,{p:pid,f:"fish:minnow",cm:10,n:crypto.randomUUID(),at:Date.now()-1500,m,
        ...(m==="pole"?{z:"river",pf:"canoe"}:{})});
      const body={mode:m,ticket,xpEarned:50000};
      const r=await inventoryAction(ctx,"inv_fish_land",body);
      equal(r.status,200);
      equal((await r.json()).xpEarned,10);
      const replay=await inventoryAction(ctx,"inv_fish_land",body);
      equal(replay.status,409);
      equal((await replay.json()).xpEarned,undefined);
    }
    equal(awards(),2);
    await inventoryAction(ctx,"inv_fish",{});
    equal(awards(),2);
  } finally {
    if (deno) { if(previous===undefined) deno.env.delete("SUPABASE_SERVICE_ROLE_KEY"); else deno.env.set("SUPABASE_SERVICE_ROLE_KEY",previous); }
    else delete (globalThis as any).Deno;
  }
});

test("live Edge routes use the same deployment XP flag, not request-provided settings",()=>{
  const source=readFileSync(new URL("./index.ts",import.meta.url),"utf8");
  for(const hook of ["inventoryAction","islandAction","deepTreasureAction"]){
    equal(source.includes(hook + "({ db, xpEnabled: isXpEnabled(), whoAmI,"), true, hook);
  }
});
