// Isolated PGlite test, no production writes. PFP_PGLITE can point to a pinned installation.
import {readFileSync,readdirSync} from 'node:fs';
import assert from 'node:assert/strict';
const {PGlite}=await import(process.env.PFP_PGLITE||'@electric-sql/pglite');
const d=new PGlite(),q=async(s)=>(await d.query(s)).rows;
try{
 await d.exec(`create role anon;create role authenticated;create role service_role bypassrls;
 create table public.pvp_admin_presence(net_id text primary key,pid text not null);
 alter table public.pvp_admin_presence enable row level security;
 revoke all on public.pvp_admin_presence from public,anon,authenticated;
 grant select,update on public.pvp_admin_presence to service_role;
 insert into public.pvp_admin_presence values('before00','existing');`);
 const dir=new URL('../../supabase/migrations/',import.meta.url);
 const fs=readdirSync(dir).filter(x=>x.endsWith('_nft_holder_aura.sql'));assert.equal(fs.length,1);
 await d.exec(readFileSync(new URL(fs[0],dir),'utf8'));
 assert.deepEqual(await q('select * from public.pvp_admin_presence'),[{net_id:'before00',pid:'existing',nft_aura_wallet:null,nft_aura_holder:null,nft_aura_until:null}]);
 const acl=await q("select relrowsecurity as rls, has_table_privilege('anon','public.pvp_admin_presence','select') anon,has_table_privilege('authenticated','public.pvp_admin_presence','select') auth,has_table_privilege('service_role','public.pvp_admin_presence','update') service from pg_class where oid='public.pvp_admin_presence'::regclass");
 assert.deepEqual(acl,[{rls:true,anon:false,auth:false,service:true}]);
 await assert.rejects(q("update pvp_admin_presence set nft_aura_wallet='invalid'"));
 console.log('PASS isolated PostgreSQL: nullable-only migration, unchanged prior row and RLS/ACL, malformed wallet rejected.');
}finally{await d.close();}
