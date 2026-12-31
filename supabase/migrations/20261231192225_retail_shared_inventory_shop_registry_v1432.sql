-- FiveM-style shared retail registry. Standard pvp_inv stackable inventory,
-- standard pvp_isl_move server Booty ledger; no material enrollment or broad
-- save writer replacement. This candidate defaults OFF.
create schema pfp_retail;
revoke all on schema pfp_retail from public,anon,authenticated,service_role;
create table pfp_retail.control(id boolean primary key default true check(id),enabled boolean not null default false);
insert into pfp_retail.control default values;
create table pfp_retail.items(item text primary key,sku text unique not null,price int not null check(price between 1 and 100000),stack boolean not null default true);
insert into pfp_retail.items(item,sku,price)
 select 'val:ship_'||split_part(sku,':',2),sku,price from pfp_materials_v1.catalog;
create table pfp_retail.shops(id text primary key,building text not null,x numeric not null,z numeric not null,r numeric not null check(r>0),items text[] not null);
insert into pfp_retail.shops
 select 'ship_parts_'||r.category,'ship_store',r.x,r.z,.85,
   array(select item from pfp_retail.items where split_part(sku,':',1)=r.category order by item)
 from (values('timber',-7.43,-3.18),('canvas',7.43,-3.18),('fittings',-8.20,-1.06),('yard',8.20,-1.06)) r(category,x,z);
create table pfp_retail.receipts(player_id text not null,request_id uuid not null,raw_id text not null,op jsonb not null,result jsonb not null,created_at timestamptz not null default now(),primary key(player_id,request_id));
alter table pfp_retail.control enable row level security;
alter table pfp_retail.items enable row level security;
alter table pfp_retail.shops enable row level security;
alter table pfp_retail.receipts enable row level security;
revoke all on all tables in schema pfp_retail from public,anon,authenticated,service_role;

-- Authentication is the existing device/wallet proof verified by the Edge.
-- Identity is rechecked under the existing profile/device locks; no migration
-- or token revocation. Paid rack proximity is normal client UX, not trusted
-- pose evidence; the server validates the exact shop's stock and price.
create function public.pfp_retail_order_v1(p_raw text,p_pid text,p_proof text,p_req uuid,p_op jsonb,p_gold int,p_rev int)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare g int;rv int:=0;lv jsonb;lane text;own bool;d public.pvp_acct_devices%rowtype;
 prev pfp_retail.receipts;it pfp_retail.items;qty int;price int;next_level int;v_track text;kind text;line record;part record;need int;have int;cost int;res jsonb;mv jsonb;item_key text;
begin
 if not exists(select 1 from pfp_retail.control where enabled) then return jsonb_build_object('ok',false,'why','shop_closed');end if;
 if p_req is null or jsonb_typeof(p_op) is distinct from 'object' or p_pid is null or p_pid is distinct from public.pvp_main(p_raw)
 or p_gold is null or p_gold not between 0 and 10000000 or p_rev is null or p_rev<0 then return jsonb_build_object('ok',false,'why','bad_request');end if;
 perform public.pvp_isl_lock(p_pid);
 own:=p_pid=public.pvp_inv_owner();
 lane:=case when own then 'group' when p_pid like 'wallet:%' then 'wallet' else 'dev' end;
 if lane='group' then select gold,upgrades into g,lv from public.pvp_group_saves where main=p_pid for update;
 elsif lane='wallet' then select gold,shop_rev,upgrades into g,rv,lv from public.pvp_profiles where id=p_pid for update;
 else select gold,shop_rev,upgrades into g,rv,lv from public.pvp_dev_profiles where id=p_pid for update;end if;
 if not found then return jsonb_build_object('ok',false,'why','no_save');end if;
 if pfp_materials_v1.canonical(p_raw,p_pid,p_proof) is distinct from p_pid then return jsonb_build_object('ok',false,'why','identity');end if;
 if exists(select 1 from pfp_materials_v1.enrollment where player_id=p_pid) then return jsonb_build_object('ok',false,'why','protected_account');end if;
 if p_raw like 'dev:%' and p_proof is not null then
  select * into d from public.pvp_acct_devices where dev=p_raw and main=p_pid and token_hash=p_proof and expires_at>clock_timestamp() for update;
  if not found then return jsonb_build_object('ok',false,'why','identity');end if;
 end if;
 select * into prev from pfp_retail.receipts where player_id=p_pid and request_id=p_req;
 if found then
  if prev.raw_id<>p_raw or prev.op<>p_op then return jsonb_build_object('ok',false,'why','request_conflict');end if;
  return prev.result||jsonb_build_object('retry',true,'currentGold',g,'currentRev',rv,'currentLevels',lv);
 end if;
 if g<>p_gold or (not own and rv<>p_rev) then return jsonb_build_object('ok',false,'why','stale_save','gold',g,'rev',rv);end if;
 if d.dev is not null and (d.last->>'gold')::bigint is distinct from g::bigint then return jsonb_build_object('ok',false,'why','account_save_pending');end if;
 kind:=p_op->>'op';
 if kind='buy' then
  if coalesce(p_op->>'qty','') !~ '^[0-9]{1,4}$' or coalesce(p_op->>'unitPrice','') !~ '^[0-9]{1,6}$' then return jsonb_build_object('ok',false,'why','quantity');end if;
  qty:=(p_op->>'qty')::int;
  select i.* into it from pfp_retail.items i join pfp_retail.shops s on i.item=any(s.items) where s.id=p_op->>'shop' and i.item=p_op->>'item';
  if not found or qty not between 1 and 9999 or (p_op->>'unitPrice')::int<>it.price then return jsonb_build_object('ok',false,'why','not_for_sale');end if;
  price:=qty*it.price;
  if price>g then return jsonb_build_object('ok',false,'why','not_enough_gold');end if;
  select coalesce(sum(s.qty),0) into have from (select v.qty from public.pvp_inv v where v.player_id=p_pid and v.item=it.item for update) s;
  if have+qty>10000 then return jsonb_build_object('ok',false,'why','inventory_full');end if;
  mv:=public.pvp_isl_move(p_pid,-price,'retail:'||p_req::text,'retail_purchase',it.item||':'||qty,null);
  if not coalesce((mv->>'ok')::bool,false) or coalesce((mv->>'retry')::bool,false) then raise exception 'retail debit refused' using errcode='23514';end if;
  g:=(mv->>'gold')::int;rv:=(mv->>'rev')::int;
  if d.dev is not null then
   update public.pvp_acct_devices set last=jsonb_set(last,'{gold}',to_jsonb(g),true),last_at=greatest(clock_timestamp(),last_at+interval '1 microsecond') where dev=p_raw;
  end if;
  perform public.pvp_inv_add(p_pid,it.item,qty,'carry_buy','retail_buy',p_req::text);
  res:=jsonb_build_object('ok',true,'requestId',p_req,'op',kind,'item',it.item,'qty',qty,'price',price,'gold',g,'rev',rv,'owner',own,'levels',lv);
 elsif kind='install' then
  v_track:=p_op->>'track';
  if not exists(select 1 from pfp_materials_v1.tracks t where t.track=v_track) or coalesce(p_op->>'level','') !~ '^[0-8]$' then return jsonb_build_object('ok',false,'why','bad_tier');end if;
  next_level:=(p_op->>'level')::int+1;
  if coalesce((lv->>v_track)::int,0)<>next_level-1 or not exists(select 1 from pfp_materials_v1.recipe r where r.track=v_track and r.tier=next_level) then return jsonb_build_object('ok',false,'why','stale_tier');end if;
  -- Lock and verify ALL required normal bag stacks before consuming any.
  for line in select r.qty,i.item from pfp_materials_v1.recipe r join pfp_retail.items i on i.sku=r.sku where r.track=v_track and r.tier=next_level order by i.item loop
   select coalesce(sum(v.qty),0) into have from (select v.qty from public.pvp_inv v where v.player_id=p_pid and v.item=line.item and v.source in('carry_buy','find','chest') for update) v;
   if have<line.qty then return jsonb_build_object('ok',false,'why','missing_supplies');end if;
  end loop;
  for line in select r.qty,i.item from pfp_materials_v1.recipe r join pfp_retail.items i on i.sku=r.sku where r.track=v_track and r.tier=next_level order by i.item loop
   need:=line.qty;
   for part in select v.source,v.qty from public.pvp_inv v where v.player_id=p_pid and v.item=line.item and v.source in('carry_buy','find','chest') order by v.source loop
    exit when need=0;cost:=least(need,part.qty);
    if cost=part.qty then delete from public.pvp_inv v where v.player_id=p_pid and v.item=line.item and v.source=part.source;
    else update public.pvp_inv v set qty=v.qty-cost,updated_at=clock_timestamp() where v.player_id=p_pid and v.item=line.item and v.source=part.source;end if;
    insert into public.pvp_inv_log(player_id,item,delta,source,why,ref) values(p_pid,line.item,-cost,part.source,'retail_install',p_req::text);
    need:=need-cost;
   end loop;
   if need<>0 then raise exception 'retail install inventory changed' using errcode='23514';end if;
  end loop;
  lv:=jsonb_set(lv,array[v_track],to_jsonb(next_level),true);
  if own then update public.pvp_group_saves set upgrades=lv,updated_at=clock_timestamp() where main=p_pid;
  elsif lane='wallet' then rv:=rv+1;update public.pvp_profiles set upgrades=lv,shop_rev=rv,updated_at=clock_timestamp() where id=p_pid;
  else rv:=rv+1;update public.pvp_dev_profiles set upgrades=lv,shop_rev=rv,updated_at=clock_timestamp() where id=p_pid;end if;
  res:=jsonb_build_object('ok',true,'requestId',p_req,'op',kind,'track',v_track,'level',next_level,'price',0,'gold',g,'rev',rv,'owner',own,'levels',lv);
 else return jsonb_build_object('ok',false,'why','bad_operation');end if;
 insert into pfp_retail.receipts values(p_pid,p_req,p_raw,p_op,res,now());
 return res||jsonb_build_object('retry',false,'currentGold',g,'currentRev',rv,'currentLevels',lv);
end $$;
revoke all on function public.pfp_retail_order_v1(text,text,text,uuid,jsonb,int,int) from public,anon,authenticated,service_role;

-- A generic registry state response; the normal pvp_inv bag still owns stock.
create function public.pfp_retail_state_v1(p_raw text,p_pid text,p_proof text,p_req uuid default null)
returns jsonb language plpgsql security definer set search_path=pg_catalog as $$
declare g int;rv int:=0;lv jsonb;own bool;rec pfp_retail.receipts;active bool;
begin
 if pfp_materials_v1.canonical(p_raw,p_pid,p_proof) is distinct from p_pid or p_pid is null then return jsonb_build_object('ok',false,'why','identity');end if;
 select enabled into active from pfp_retail.control;
 own:=p_pid=public.pvp_inv_owner();
 if own then select gold,upgrades into g,lv from public.pvp_group_saves where main=p_pid;
 elsif p_pid like 'wallet:%' then select gold,shop_rev,upgrades into g,rv,lv from public.pvp_profiles where id=p_pid;
 else select gold,shop_rev,upgrades into g,rv,lv from public.pvp_dev_profiles where id=p_pid;end if;
 if not found then return jsonb_build_object('ok',false,'why','no_save');end if;
 if p_req is not null then
  select * into rec from pfp_retail.receipts where player_id=p_pid and request_id=p_req and raw_id=p_raw;
  if not found then return jsonb_build_object('ok',false,'why','receipt_missing');end if;
  return rec.result||jsonb_build_object('retry',true,'currentGold',g,'currentRev',rv,'currentLevels',lv);
 end if;
 return jsonb_build_object('ok',true,'enabled',active,'gold',g,'rev',rv,'levels',lv,'owner',own,
  'stock',coalesce((select jsonb_object_agg(i.item,coalesce(s.qty,0)) from pfp_retail.items i left join (select item,sum(qty)::int qty from public.pvp_inv where player_id=p_pid and source in('carry_buy','chest','find') group by item) s on s.item=i.item),'{}'::jsonb),
  'items',(select jsonb_agg(to_jsonb(i) order by i.item) from pfp_retail.items i),
  'shops',(select jsonb_agg(to_jsonb(s) order by s.id) from pfp_retail.shops s));
end $$;
revoke all on function public.pfp_retail_state_v1(text,text,text,uuid) from public,anon,authenticated,service_role;
-- Activate only this new regular inventory checkout. All older experimental
-- materials enrollment/stock/preparation flags remain OFF. No existing save
-- writer, player row, account membership or old Edge function is replaced.
grant execute on function public.pfp_retail_order_v1(text,text,text,uuid,jsonb,int,int), public.pfp_retail_state_v1(text,text,text,uuid) to service_role;
update pfp_retail.control set enabled=true where id=true;
