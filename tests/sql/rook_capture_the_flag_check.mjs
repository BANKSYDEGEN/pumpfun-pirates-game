// Isolated PostgreSQL fixture, no external writes. Set PFP_PGLITE to PGlite dist/index.js,
// optionally PFP_LIVE_GOLD_SQL to a read-only capture of deployed SQL helper definitions.
import {readdirSync,readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const {PGlite}=await import(process.env.PFP_PGLITE||'@electric-sql/pglite');
const db=new PGlite(),q=async(s,p=[])=>(await db.query(s,p)).rows,read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const dir=new URL('../../supabase/migrations/',import.meta.url),mig=s=>{const m=readdirSync(dir).filter(n=>n.endsWith(s+'.sql'));assert.equal(m.length,1);return readFileSync(new URL(m[0],dir),'utf8');};
const old=read('../../supabase/migrations/053_island_money_makers.sql'),current=read('../../supabase/migrations/20261218050000_syncfix_gold_credits.sql');
const goldMove=current.slice(current.indexOf('CREATE OR REPLACE FUNCTION public.pvp_isl_move'),current.indexOf('CREATE OR REPLACE FUNCTION public.pvp_waves_claim'));
const helperSql=old.slice(old.indexOf('create or replace function public.pvp_isl_today'),old.indexOf('-- ---------- 1. WANTED'));
const ledgerSql=old.slice(old.indexOf('create table if not exists public.pvp_isl_ledger'),old.indexOf('create or replace function public.pvp_isl_today'));
await db.exec(`
create role anon;create role authenticated;create role service_role bypassrls;
create function pvp_main(p_id text) returns text language sql stable as $$select p_id$$;
create function pvp_inv_owner() returns text language sql stable as $$select 'owner'::text$$;
create function pvp_flag(p_k text) returns boolean language sql stable as $$select true$$;
create function pvp_rl_hit(p_key text,p_window_s integer,p_max integer) returns boolean language sql as $$ select true $$;
create table pvp_profiles(id text primary key,gold integer not null,shop_rev integer not null);
create table pvp_dev_profiles(id text primary key,gold integer not null,shop_rev integer not null);
create table pvp_group_saves(main text primary key,gold integer not null default 0,updated_at timestamptz default now(),save jsonb default '{}');
create table pvp_admin_presence(net_id text primary key,pid text not null,name text,room text,mode text,x real,y real,z real,updated_at timestamptz not null default now());
create table pvp_harbor_seats(seat text primary key,prefix text,copy integer,state text,seen timestamptz);
create table pvp_admin_controls(target_pid text primary key,frozen boolean,expires_at timestamptz);
create table pvp_inv_equip(player_id text,slot text,item text,primary key(player_id,slot));
`+ledgerSql+helperSql+goldMove);
await db.exec(mig('_roaming_pilly_rewards'));
if(process.env.PFP_LIVE_GOLD_SQL) await db.exec(readFileSync(process.env.PFP_LIVE_GOLD_SQL,'utf8'));
await db.exec(mig('_rook_capture_the_flag'));
await q("insert into pvp_ctf_matches(room) values('pfp-harbor:1')");
await q("insert into pvp_ctf_flags(match_id,side) select id,side from pvp_ctf_matches cross join (values ('red'),('blue')) f(side)");
await db.exec(mig('_skull_peak_rook'));

const Y=[975.38,161.28,438],YE=[978.66,144,432];
const R=[1123.38,89.78,-282],B=[412.62,34.18,-230],RE=[1126.66,72.5,-288],BE=[409.34,16.9,-224];
const net=p=>p.toLowerCase().replace(/[^a-z0-9]/g,'').padEnd(6,'0');
const players=['A','B','C','D','E','F','G','H','I','J','K','L','M','owner','wallet:W'];
for(const p of players){if(p==='owner')await q("insert into pvp_group_saves(main,gold,save)values($1,1000,'{\"gold\":1000}')",[p]);else await q('insert into '+(p.startsWith('wallet:')?'pvp_profiles':'pvp_dev_profiles')+' values($1,1000,5)',[p]);}
async function presence(p,pos,room='Harbor #1',mode='foot'){await q('insert into pvp_harbor_seats values($1,$2,$3,$4,now()) on conflict(seat)do update set copy=excluded.copy,seen=now()',[net(p)+'acbdef1234567890','pfp-harbor',Number(room.split('#')[1]),'play']);await q('insert into pvp_admin_presence values($1,$2,$2,$3,$4,$5,$6,$7,now()) on conflict(net_id)do update set room=excluded.room,mode=excluded.mode,x=excluded.x,y=excluded.y,z=excluded.z,updated_at=now()',[net(p),p,room,mode,...pos]);}
async function op(p,action='state',{team=null,match=null,req=null,pos=null,ground=true,alive=true,room='Harbor #1',mode='foot',pulse=true,seatOverride=null}={}){
 if(pos&&pulse)await presence(p,pos,room,mode);
 const [x,y,z]=pos||[null,null,null];
 return (await q('select public.pvp_ctf_op_v2($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) r',[p,action,net(p),seatOverride??net(p)+'acbdef1234567890',team,match,req,x,y,z,ground,alive]))[0].r;
}
let n=0;const ck=(v,m)=>{assert.ok(v,m);console.log('PASS',++n,m);},s=r=>r.state;
const join=(p,team='red',pos=team==='red'?RE:BE,room='Harbor #1')=>op(p,'join',{team,pos,room});
const balance=async p=>(await q('select gold,shop_rev from pvp_dev_profiles where id=$1 union all select gold,shop_rev from pvp_profiles where id=$1',[p]))[0];
async function mockStep(p,pos,seconds=5){await q("update pvp_ctf_members set pos_at=clock_timestamp()-($2::text||' seconds')::interval where player_id=$1",[p,seconds]);return op(p,'state',{pos});}
async function travel(p,from,to,{backdate=true}={}){
 const steps=Math.ceil(Math.hypot(to[0]-from[0],to[2]-from[2])/45);
 for(let i=1;i<=steps;i++){
  const pos=from.map((a,j)=>a+(to[j]-a)*i/steps);
  // Choose a safe corridor north of the sanctuary; fixtures are synthetic
  // position samples representing legal walking, not production geometry.
  if(i<steps)pos[2]-=30*Math.sin(Math.PI*i/steps);
  await mockStep(p,pos,5);
 }
 if(backdate)await q("update pvp_ctf_flags set journey_at=clock_timestamp()-interval '90 seconds' where holder=$1",[p]);
}
const ledger=async()=>(await q("select count(*)::int n from pvp_isl_ledger where kind='ctf_capture'"))[0].n;
for(const table of ['pvp_ctf_matches','pvp_ctf_members','pvp_ctf_flags']){
 ck((await q('select relrowsecurity from pg_class where oid=$1::regclass',[table]))[0].relrowsecurity,table+' RLS');
 ck(!(await q("select has_table_privilege('anon',$1,'select') x",[table]))[0].x,table+' anon cannot read');
}
ck(!(await q("select has_function_privilege('authenticated','pvp_ctf_op_v2(text,text,text,text,text,uuid,text,double precision,double precision,double precision,boolean,boolean)','execute') x"))[0].x,'authenticated cannot call RPC');
ck((await q('select pvp_ctf_near(\'red\',$1,$2,$3,false) x',R))[0].x,'Red exact deck pad');
for (const [p,entry,ok] of [[Y,false,true],[YE,true,true],[YE,false,false],[[967.38,161.28,402],false,false],[[970.66,144,396],true,false]]) {
 ck((await q("select pvp_ctf_near('yellow',$1,$2,$3,$4) x",[...p,entry]))[0].x===ok,'Yellow peak interaction '+p);
}
ck(!(await q("select pvp_ctf_near('red',$1,72.5,$2,false) x",[R[0],R[2]]))[0].x,'cannot capture from directly below pad');
await presence('M',RE);ck(!(await op('M','join',{team:'red',pos:RE,pulse:false,seatOverride:net('M')+'bbbbbbbbbbbbbbbb'})).ok,'wrong exact session seat is refused');
await presence('M',RE);await q("delete from pvp_harbor_seats where seat=$1",[net('M')+'acbdef1234567890']);
let unauthorized=await op('M','join',{team:'red',pos:RE,pulse:false});ck(!unauthorized.ok,'authenticated presence without admitted seat cannot join');
await presence('M',RE);await q("update pvp_harbor_seats set prefix='pfp-harbor-private' where seat=$1",[net('M')+'acbdef1234567890']);
let privateMatch=await op('M','join',{team:'red',pos:RE,pulse:false});ck(privateMatch.ok&&privateMatch.state.room==='pfp-harbor-private:1','private Harbor prefix is a separate match');
let deadJoin=await op('A','join',{team:'red',pos:RE,alive:false});ck(!deadJoin.ok,'dead player cannot join');
let a=await join('A','red',[0,1,0]);ck(!a.ok,'remote join refused');
a=await join('A');let match=s(a).match;ck(a.ok&&s(a).phase==='queue'&&s(a).side==='red'&&s(a).ready,'one player queues ready');
let b=await join('B','blue',BE,'Harbor #2');ck(b.ok&&s(b).phase==='queue'&&s(b).match!==match,'Harbor copy isolation');
let c=await join('C','red',RE);ck(!c.ok&&s(c).phase==='queue'&&s(c).counts.blue===0,'same-color queue cannot choose the opponent');
let r=await op('A','take',{team:'blue',match,pos:B});ck(!r.ok,'no flag before opponent');
c=await join('C','blue',BE);ck(c.ok&&s(c).ready&&!s(c).waiting&&s(c).phase==='live','second Rook starts the match');
ck(!(await join('D','yellow',YE)).ok,'Yellow cannot join Red vs Blue');
let d=await join('D','red');ck(d.ok&&s(d).counts.red===2&&s(d).counts.blue===1,'2v1 legal');
let e=await join('E','red');ck(e.ok&&s(e).side==='blue'&&s(e).counts.red===2&&s(e).counts.blue===2&&!s(e).ready,'next player makes 2v2 even at Red rook');
e=await op('E','state',{pos:BE});ck(s(e).ready,'mid-match opposite assignment checks in');
r=await op('A','take',{team:'blue',match,pos:[B[0],16.9,B[2]]});ck(!r.ok,'enemy flag cannot be taken below deck');
r=await op('A','take',{team:'blue',match,pos:B});ck(r.ok&&s(r).flags.blue.state==='held'&&s(r).flags.blue.holder===net('A'),'valid enemy pad grants flag');
r=await op('D','take',{team:'blue',match,pos:B});ck(!r.ok,'second holder refused');
await q("update pvp_ctf_members set pos_at=clock_timestamp()-interval '5 seconds' where player_id='A'");
const drop=[B[0]+8,20,B[2]-20];r=await op('A','ko',{match,pos:drop,alive:false});ck(r.ok&&s(r).flags.blue.state==='dropped'&&s(r).flags.blue.x===drop[0],'death drops flag at sampled ground');
r=await op('D','take',{team:'blue',match,pos:drop});ck(r.ok&&s(r).flags.blue.holder===net('D'),'attacking teammate can recover dropped flag');
await q("update pvp_ctf_members set pos_at=clock_timestamp()-interval '5 seconds' where player_id='D'");
r=await op('D','ko',{match,pos:drop,alive:false});ck(s(r).flags.blue.state==='dropped','second carrier death drops');
r=await op('C','take',{team:'blue',match,pos:drop});ck(r.ok&&s(r).flags.blue.state==='home','defender returns own flag');
r=await op('A','take',{team:'blue',match,pos:B});ck(r.ok,'retake reset flag');
r=await op('A','capture',{match,req:'teleport_001',pos:R});ck(!r.ok&&s(r).flags.blue.state==='dropped','teleport while carrying drops flag instead of paying');
ck(await ledger()===0,'invalid actions mint nothing');
await q("update pvp_ctf_flags set drop_until=clock_timestamp()-interval '1 second' where match_id=$1 and side='blue'",[match]);
r=await op('A','state',{pos:B});ck(s(r).flags.blue.state==='home','abandoned drop times out');
r=await op('A','take',{team:'blue',match,pos:B});ck(r.ok,'retake after automatic return');
await travel('A',B,R,{backdate:false});
r=await op('A','capture',{match,req:'too_soon001',pos:R});ck(!r.ok&&r.error.includes('journey'),'minimum valid journey time enforced');
// Travel was simulated by backdating only the prior position timestamp in each leg.
await q("update pvp_ctf_flags set journey_at=clock_timestamp()-interval '90 seconds' where match_id=$1 and holder='A'",[match]);
r=await op('C','take',{team:'red',match,pos:R});ck(r.ok,'both teams can hold opposing flags concurrently');
r=await op('A','capture',{match,req:'own_away_001',pos:R});ck(!r.ok&&r.error.includes('return your flag'),'cannot score until own flag returned');
r=await op('C','ko',{match,pos:R,alive:false});ck(s(r).flags.red.state==='dropped','defender flag drops at home pad');
r=await op('A','take',{team:'red',match,pos:R});ck(r.ok&&s(r).flags.red.state==='home','carrier can return own flag');
r=await op('A','capture',{match,req:'capture_001',pos:R});ck(r.ok&&r.capture&&r.delta===100&&r.gold===1100&&r.rev===6&&s(r).score.red===1,'capture pays 100 once and increments red');
r=await op('A','capture',{match,req:'capture_001',pos:R});ck(r.ok&&r.retry&&r.gold===1100&&await ledger()===1,'same capture receipt idempotent');
await q("update pvp_dev_profiles set gold=gold-25,shop_rev=shop_rev+1 where id='A'");
r=await op('A','capture',{match,req:'capture_001',pos:R});ck(r.retry&&r.gold===1075&&r.rev===7,'receipt replay returns current gold/rev');
for(let i=2;i<=3;i++){r=await op('A','take',{team:'blue',match,pos:B});assert.ok(r.ok,JSON.stringify(r));await travel('A',B,R);r=await op('A','capture',{match,req:'capture_00'+i,pos:R});assert.ok(r.ok,JSON.stringify(r));}
ck(s(r).phase==='finished'&&s(r).winner==='red'&&s(r).score.red===3&&await ledger()===3,'first to 3 finishes round');
r=await join('F');ck(!r.ok&&r.error==='round finished','short result display preserves winner');
await q("update pvp_ctf_matches set ended_at=clock_timestamp()-interval '9 seconds' where id=$1",[match]);
r=await join('F');match=s(r).match;ck(r.ok&&s(r).phase==='queue'&&s(r).score.red===0,'new round clean after finish');
r=await join('G','blue');ck(r.ok&&s(r).phase==='live','new round starts');
for(const [player,side] of [['H','red'],['I','blue'],['J','red'],['K','blue'],['L','red'],['owner','blue']]){r=await join(player,side);assert.ok(r.ok,JSON.stringify(r));}
ck(s(r).counts.red===4&&s(r).counts.blue===4,'all eight slots available');
r=await join('wallet:W','red');ck(!r.ok&&r.error==='both teams full','ninth player rejected');
r=await op('G','leave',{match});ck(r.ok&&s(r).counts.blue===3,'explicit leave removes one seat');
r=await op('I','leave',{match});ck(s(r).paused&&s(r).counts.blue===2,'departure imbalance pauses');
r=await op('F','take',{team:'blue',match,pos:B});ck(!r.ok&&r.error.includes('unbalanced'),'paused flag interaction blocked');
r=await join('wallet:W','red');ck(r.ok&&s(r).side==='blue'&&!s(r).paused,'new player auto fills smaller team and resumes');
await q("update pvp_ctf_members set seen_at=clock_timestamp()-interval '20 seconds' where player_id='K'");
r=await op('F','state',{pos:R});ck(s(r).counts.blue===3,'brief disconnect stays counted');
await q("update pvp_ctf_members set seen_at=clock_timestamp()-interval '51 seconds' where player_id='K'");
r=await op('F','state',{pos:R});ck(s(r).counts.blue===2&&s(r).paused,'timeout removes member, pauses active match');
await op('owner','leave',{match});r=await op('wallet:W','leave',{match});ck(s(r).phase==='finished'&&s(r).winner==='red'&&s(r).reason.includes('Blue team left'),'last team leave ends with reason');
ck(await ledger()===3,'leave/forfeit pays nothing');
const yellowPlayer='N',other='O',spare='P';
for(const p of [yellowPlayer,other,spare])await q('insert into pvp_dev_profiles values($1,1000,5)',[p]);
const testRoom='Harbor #3';
const action=(p,verb,opts)=>op(p,verb,{room:testRoom,...opts});
const start=async(p,side,pos)=>join(p,side,pos,testRoom);
r=await start(other,'yellow',YE);ck(r.ok&&s(r).phase==='queue'&&s(r).counts.yellow===1,'Yellow activates first');
await action(other,'leave',{match:s(r).match});
r=await start(other,'red',RE);
ck(Object.keys(s(r).flags).join()==='red','abandoned waiting color released');
r=await start(yellowPlayer,'yellow',Y);match=s(r).match;
ck(r.ok&&s(r).phase==='live'&&s(r).side==='yellow'&&!s(r).flags.blue,'Yellow can start second from deck');
ck(!(await start(spare,'blue',BE)).ok,'Blue cannot join Red vs Yellow');
r=await action(yellowPlayer,'take',{team:'blue',pos:R,match});ck(!r.ok,'inactive flag ID cannot substitute for Red');
r=await action(other,'take',{team:'yellow',pos:[Y[0],YE[1],Y[2]],match});ck(!r.ok,'cannot steal Yellow from below');
r=await action(other,'take',{team:'yellow',pos:Y,match});ck(r.ok&&s(r).flags.yellow.holder===net(other),'Yellow can be stolen');
r=await action(other,'ko',{pos:Y,match,alive:false});ck(s(r).flags.yellow.state==='dropped','Yellow drops on KO');
r=await action(yellowPlayer,'take',{team:'yellow',pos:Y,match});ck(r.ok&&s(r).flags.yellow.state==='home','Yellow returns home');
for(let i=1;i<=3;i++){
 r=await action(yellowPlayer,'take',{team:'red',pos:R,match});assert.ok(r.ok,JSON.stringify(r));
 const steps=20;
 for(let j=1;j<=steps;j++){
  const pos=R.map((a,k)=>a+(Y[k]-a)*j/steps);
  await q("update pvp_ctf_members set pos_at=clock_timestamp()-interval '5 seconds' where player_id=$1",[yellowPlayer]);
  await action(yellowPlayer,'state',{pos});
 }
 await q("update pvp_ctf_flags set journey_at=clock_timestamp()-interval '90 seconds' where holder=$1",[yellowPlayer]);
 r=await action(yellowPlayer,'capture',{pos:Y,match,req:'yellow_00'+i});
 ck(r.ok&&r.capture&&s(r).score.yellow===i&&r.gold===1000+i*100,'Yellow scores '+i);
}
ck(s(r).winner==='yellow'&&s(r).phase==='finished'&&await ledger()===6,'Yellow wins at three');
await q("update pvp_ctf_matches set ended_at=clock_timestamp()-interval '9 seconds' where id=$1",[match]);
r=await start(yellowPlayer,'yellow',YE);match=s(r).match;
r=await start(other,'blue',BE);
ck(r.ok&&!s(r).flags.red&&s(r).score.yellow===0&&s(r).phase==='live','Blue vs Yellow after Red vs Yellow');
ck(!(await start(spare,'red',RE)).ok,'Red locked out this round');
for(let i=0;i<6;i++){
 const p='extra'+i;
 r=await start(p,i%2?'blue':'yellow',i%2?BE:YE);assert.ok(r.ok,JSON.stringify(r));
}
ck(s(r).counts.yellow===4&&s(r).counts.blue===4&&!s(r).counts.red,'Yellow and Blue can both reach four');
ck(!(await start(spare,'yellow',YE)).ok,'Yellow cap enforced');
await db.close();console.log('PASS',n,'CTF SQL checks');
