import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
const {PGlite}=await import(process.env.PFP_PGLITE||'@electric-sql/pglite');
const migrations=new URL('../../supabase/migrations/',import.meta.url);
const r=p=>readFileSync(new URL(p,migrations),'utf8');
const original=r('055_island_goods_in_inventory.sql').split('CREATE OR REPLACE FUNCTION public.pvp_isl_sell')[1].split('commit;')[0];
const migration=readdirSync(migrations).find(f=>f.endsWith('_tavern_rum_premium.sql'));
const db=new PGlite();
await db.exec("create role anon; create role authenticated; create role service_role;"+
"create table pvp_isl_prices(item text, shop text check(shop in ('fish','antiques','rum')),price int,primary key(item,shop));"+
"insert into pvp_isl_prices values ('isl:cottage_spiced_rum','rum',140),('isl:reserve_spiced_rum','rum',175),('isl:cottage_spiced_rum','antiques',110),('isl:reserve_spiced_rum','antiques',135);"+
"create table pvp_admin_presence(pid text,mode text,room text,updated_at timestamptz,x real,z real);"+
"create table pvp_inv(player_id text,item text,source text,qty int);"+
"insert into pvp_inv values ('p','isl:cottage_spiced_rum','earned',9),('p','isl:reserve_spiced_rum','earned',4);"+
"create table fixture_ledger(req text primary key,pid text,item text,delta int);"+
"create function pvp_flag(text) returns boolean language sql as $$select true$$;"+
"create function pvp_main(text) returns text language sql as $$select $1$$;"+
"create function pvp_isl_lock(text) returns void language sql as $$select null::void$$;"+
"create function pvp_isl_goods_json(text) returns jsonb language sql as $$select coalesce(jsonb_object_agg(item,qty),'{}') from pvp_inv where player_id=$1$$;"+
"create function pvp_isl_replay(text,text,text,text,int) returns jsonb language sql as $$select case when pid=$1 and item=$4 and delta=$5 then jsonb_build_object('ok',true,'delta',delta,'retry',true) else jsonb_build_object('ok',false) end from fixture_ledger where req=$2$$;"+
"create function pvp_isl_move(text,int,text,text,text) returns jsonb language sql as $$insert into fixture_ledger values ($3,$1,$5,$2) returning jsonb_build_object('ok',true,'delta',delta)$$;"+
"create function pvp_inv_take(text,text,int,text,text) returns void language sql as $$update pvp_inv set qty=qty-$3 where player_id=$1 and item=$2$$;"+
'CREATE OR REPLACE FUNCTION public.pvp_isl_sell'+original+
"revoke all on function pvp_isl_sell(text,text,integer,text,text) from public,anon,authenticated;grant execute on function pvp_isl_sell(text,text,integer,text,text) to service_role;");
await db.exec(r(migration));
const q=async(s,p=[]) => (await db.query(s,p)).rows;
const sale=async(shop,req,item='cottage_spiced_rum',qty=1)=>(await q("select pvp_isl_sell('p',$1,$2,$3,$4) r",['isl:'+item,qty,shop,req]))[0].r;
const pulse=async(mode,x=275,z=188,age=0)=>q("insert into pvp_admin_presence values('p',$1,'Harbor #1',clock_timestamp()-$4::int*interval '1 second',$2,$3)",[mode,x,z,age]);
assert.equal((await sale('tavern','absent')).ok,false);
await pulse('foot',275,188,40);assert.equal((await sale('tavern','stale')).ok,false);
await pulse('foot',220,188);assert.equal((await sale('tavern','far')).ok,false);
await pulse('sea');assert.equal((await sale('tavern','sea')).ok,false);
assert.equal((await sale('rum','imports')).delta,140);
assert.equal((await sale('antiques','trader')).delta,110);
await pulse('foot');assert.equal((await sale('tavern','bar','cottage_spiced_rum',2)).delta,350);
assert.equal((await sale('tavern','reserve','reserve_spiced_rum',2)).delta,440);
await pulse('foot',220,188);
const replay=await sale('tavern','bar','cottage_spiced_rum',2);
assert.equal(replay.retry,true);
assert.equal((await q('select count(*)::int n from fixture_ledger'))[0].n,4);
assert.equal((await q("select qty from pvp_inv where item='isl:cottage_spiced_rum'"))[0].qty,5);
assert.equal((await q("select has_function_privilege('anon','pvp_isl_sell(text,text,integer,text,text)','EXECUTE') x"))[0].x,false);
await db.close();
console.log('12 isolated SQL checks passed: proximity, original prices, premium, replay, stock, permissions.');
