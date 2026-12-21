// Execute with PFP_PGLITE=/path/to/@electric-sql/pglite/dist/index.js
// Optional PFP_LIVE_GOLD_SQL points to read-only captured production helper definitions.
import {readdirSync,readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {SAFE_POLY,pointInPoly} from '../../js/island/safeZones.js';
const { PGlite } = await import(process.env.PFP_PGLITE || '@electric-sql/pglite');
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const db=new PGlite();
const q=async(s,p=[]) => (await db.query(s,p)).rows;
const migrations=new URL('../../supabase/migrations/',import.meta.url);
const matches=readdirSync(migrations).filter(n=>/^\d+_roaming_pilly_rewards\.sql$/.test(n));
assert.equal(matches.length,1,'one roaming Pilly migration');
const migration=readFileSync(new URL(matches[0],migrations),'utf8');
const old=read('../../supabase/migrations/053_island_money_makers.sql');
const current=read('../../supabase/migrations/20261218050000_syncfix_gold_credits.sql');
const goldMove=current.slice(current.indexOf('CREATE OR REPLACE FUNCTION public.pvp_isl_move'),current.indexOf('CREATE OR REPLACE FUNCTION public.pvp_waves_claim'));
const helperSql=old.slice(old.indexOf('create or replace function public.pvp_isl_today'),old.indexOf('-- ---------- 1. WANTED'));
const ledgerSql=old.slice(old.indexOf('create table if not exists public.pvp_isl_ledger'),old.indexOf('create or replace function public.pvp_isl_today'));
const STUB=`
create role anon; create role authenticated; create role service_role bypassrls;
create function pvp_main(p_id text) returns text language sql stable as $$ select p_id $$;
create function pvp_inv_owner() returns text language sql immutable as $$ select 'owner'::text $$;
create function pvp_flag(p_k text) returns boolean language sql stable as $$ select true $$;
create function pvp_rl_hit(p_key text,p_window_s integer,p_max integer) returns boolean language sql as $$ select true $$;
create table pvp_profiles(id text primary key,gold integer not null,shop_rev integer not null);
create table pvp_dev_profiles(id text primary key,gold integer not null,shop_rev integer not null);
create table pvp_group_saves(main text primary key,gold integer not null default 0,updated_at timestamptz default now(),save jsonb default '{}');
create table pvp_admin_presence(net_id text primary key,pid text not null,name text,room text,mode text,x real,y real,z real,updated_at timestamptz not null default now());
create table pvp_admin_controls(target_pid text primary key,frozen boolean,expires_at timestamptz);
create table pvp_inv_equip(player_id text not null,slot text not null,item text not null,primary key(player_id,slot));
insert into pvp_dev_profiles values ('A',1000,3),('B',500,7);
insert into pvp_profiles values ('wallet:W',500,9);
insert into pvp_group_saves values('owner',750,now(),'{"gold":750}');
insert into pvp_inv_equip values('A','sword','wpn:sword:rapier:legendary'),('owner','sword','wpn:sword:bone:legendary');
insert into pvp_admin_presence values ('aaaaaa','A','A','Harbor #1','foot',1096,5,-94,now()),('bbbbbb','B','B','Harbor #2','foot',1096,5,-94,now()),('oooooo','owner','Owner','Harbor #1','foot',1096,5,-94,now()),('wwwwww','wallet:W','W','Harbor #1','foot',1096,5,-94,now());
`;
await db.exec(STUB+ledgerSql+helperSql+goldMove);
if(process.env.PFP_LIVE_GOLD_SQL) await db.exec(readFileSync(process.env.PFP_LIVE_GOLD_SQL,'utf8'));
await db.exec(migration);
await db.exec("grant usage on schema public to service_role; grant select,insert,update,delete on all tables in schema public to service_role; grant execute on all functions in schema public to service_role;");

const r=async (p,op='start',spawn=0,req='request_01',x=1096,z=-94,net=null,enc=null,enemyX=null,enemyZ=null,weapon=null,damage=null) =>
 (await q('select public.pvp_patrol_op($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) r',[p,op,spawn,req,x,z,net,enc,enemyX,enemyZ,weapon,damage]))[0].r;
const start=(p,spawn=0,req='start_req01',x=1096,z=-94,net=null)=>r(p,'start',spawn,req,x,z,net);
const hit=(p,enc,req,opts={})=>r(p,'hit',opts.spawn??0,req,opts.x??1096,opts.z??-94,opts.net??null,enc,opts.enemyX??1097,opts.enemyZ??-94,opts.weapon??'sword',opts.damage??21);
const backtime=async (p,sec=1) => q("update pvp_patrol_encounters set last_hit_at=now()-($2::text||' seconds')::interval where player_id=$1",[p,sec]);
const bal=async p=>(await q("select gold,shop_rev from pvp_dev_profiles where id=$1 union all select gold,shop_rev from pvp_profiles where id=$1",[p]))[0];
const ledger=async ()=>(await q("select count(*)::int n from pvp_isl_ledger where kind='patrol_kill'"))[0].n;
let n=0; const check=(ok,label)=>{assert.ok(ok,label);console.log('PASS',++n,label)};
check((await q("select relrowsecurity from pg_class where oid='public.pvp_patrol_encounters'::regclass"))[0].relrowsecurity,'encounter RLS enabled');
check(!(await q("select has_function_privilege('anon','public.pvp_patrol_op(text,text,integer,text,double precision,double precision,text,uuid,double precision,double precision,text,integer)','execute') a"))[0].a,'anon cannot call RPC');
check(!(await q("select has_table_privilege('authenticated','public.pvp_patrol_encounters','select') a"))[0].a,'authenticated cannot read encounters');
check((await q("select has_function_privilege('service_role','public.pvp_patrol_op(text,text,integer,text,double precision,double precision,text,uuid,double precision,double precision,text,integer)','execute') a"))[0].a,'service role may call RPC');
// Exact sanctuary predicate compared against same client poly.
const pts=[[-500,-100],[0,0],[206,-244],...SAFE_POLY.filter((_,i)=>i%13===0).map(([x,z])=>[x+0.25,z+0.3])];
for(const [x,z] of pts) assert.equal((await q('select pvp_patrol_safe($1,$2) a',[x,z]))[0].a,pointInPoly(x,z));
check(true,'server/client sanctuary polygon agrees');
check(!(await start('A',40)).ok,'out-of-range spawn rejected');
check(!(await start('missing')).ok,'missing presence rejected');
check(!(await start('A',0,'start_req01',1096,-94,'bbbbbb')).ok,'another player heartbeat cannot authorize');
check(!(await start('A',0,'start_req01',390,50)).ok,'outside site rejected');
await q("update pvp_admin_presence set mode='sea' where pid='A'");
check(!(await start('A')).ok,'sea presence rejected');
await q("update pvp_admin_presence set mode='foot',updated_at=now()-interval '2 minutes' where pid='A'");
check(!(await start('A')).ok,'stale presence rejected');
await q("update pvp_admin_presence set updated_at=now(),x=0,z=0 where pid='A'");
check(!(await start('A')).ok,'remote presence rejected');
await q("update pvp_admin_presence set updated_at=now(),x=1096,z=-94 where pid='A'");
let s=await start('A'); check(s.ok&&s.hp===45&&s.encounter,'valid fresh encounter');
let id=s.encounter;
check((await start('A',0,'start_rejoin')).encounter===id,'rejoin retains UUID');
check(!(await hit('A','00000000-0000-0000-0000-000000000001','fake_hit001')).ok,'forged encounter rejected');
check(!(await hit('B',id,'theft0001')).ok,'other identity cannot hit encounter');
check(!(await hit('A',id,'fake_damage',{damage:100})).ok,'arbitrary damage rejected');
check(!(await hit('A',id,'fake_range',{enemyX:1126})).ok,'enemy outside leash rejected');
check(!(await hit('A',id,'fake_sword',{enemyX:1115})).ok,'sword range enforced');
check((await ledger())===0&&(await bal('A')).gold===1000,'bad calls do not mint');
let a=await hit('A',id,'valid_hit_01');check(a.ok&&a.hp===24&&a.delta===0,'first hit uses stored legendary cap and no payout');
let replay=await hit('A',id,'valid_hit_01');check(replay.ok&&replay.retry&&replay.hp===24,'same attack request cannot damage twice');
let fast=await hit('A',id,'valid_hit_02');check(!fast.ok&&fast.why==='hit cadence'&&fast.left_s>0&&fast.hp===24,'hit cadence distinct and preserves HP');
await backtime('A');a=await hit('A',id,'valid_hit_02');check(a.ok&&a.hp===3&&a.delta===0,'second valid attack');
check((await start('A',0,'start_reenter')).hp===3,'start retains damage');
await backtime('A'); a=await hit('A',id,'valid_hit_03');
check(a.ok&&a.hp===0&&a.dead&&a.delta===50&&a.gold===1050&&a.rev===4&&a.receipt===id,'third hit pays fixed 50 through live revision path');
check((await bal('A')).gold===1050&&(await ledger())===1,'single payout persisted');
replay=await hit('A',id,'valid_hit_03');check(replay.ok&&replay.retry&&replay.delta===50,'fatal retry returns original receipt');
replay=await hit('A',id,'new_request');check(replay.ok&&replay.retry&&(await ledger())===1,'different request cannot repay same encounter');
check(!(await hit('A',id,'wrong_spawn',{spawn:1})).ok,'receipt bound to spawn');
await q("update pvp_dev_profiles set gold=gold-100,shop_rev=shop_rev+1 where id='A'");
replay=await hit('A',id,'valid_hit_03');check(replay.retry&&replay.gold===950&&replay.rev===5,'retry returns current balance/rev after later purchase');

const cooldown=await start('A'); check(!cooldown.ok&&cooldown.why==='respawn cooldown'&&cooldown.left_s>0,'48s respawn enforced');
await q("update pvp_patrol_encounters set killed_at=now()-interval '49 seconds',last_hit_at=now()-interval '49 seconds' where player_id='A'");
s=await start('A'); check(s.ok&&s.encounter!==id&&s.hp===45,'fresh UUID after cooldown');
check((await hit('A',id,'old_retry')).retry&&(await ledger())===1,'old fatal retry still cannot pay after respawn');
let s2=await start('B');let b=await hit('B',s2.encounter,'B_hit_001');check(b.hp===26,'common damage report capped by saved equipment');
await backtime('B');await hit('B',s2.encounter,'B_hit_002');await backtime('B');b=await hit('B',s2.encounter,'B_hit_003');
check(b.ok&&b.gold===550&&b.delta===50&&b.rev===8,'second player independent encounter and revision');
for(const [p,expected] of [['owner',800],['wallet:W',550]]) {
 let st=await start(p);for(let i=0;i<3;i++){if(i)await backtime(p);a=await hit(p,st.encounter,'hit_abc_'+i)}
 check(a.ok&&a.gold===expected&&a.delta===50,'fixed reward for '+p);
 if(p==='owner') check(a.owner===true&&(await q("select save->>'gold' as g from pvp_group_saves where main='owner'"))[0].g==='800','owner shared balance and save mirrored');
}
check((await ledger())===4,'one receipt each in durable ledger');
await q("update pvp_group_saves set gold=gold+75,save=jsonb_set(save,'{gold}','875') where main='owner'");
let ownerId=(await q("select encounter from pvp_patrol_encounters where player_id='owner' and spawn_id=0"))[0].encounter;
await db.exec("set role service_role");
replay=await hit('owner',ownerId,'owner_retry');check(replay.ok&&replay.retry&&replay.gold===875&&replay.owner,'service role retry reads current owner balance');
await db.exec("reset role");

await db.close();
console.log('PASS',n,'SQL checks');
