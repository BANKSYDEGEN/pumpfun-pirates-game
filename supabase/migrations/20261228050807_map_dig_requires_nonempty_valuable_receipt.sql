-- Replace exact deployed pvp_map_dig_inv body (live md5 d056b085879f81083db51de09ed77e9e).
-- Prevent a consumed chart without at least one valid item. Does not modify existing rows.
begin;
do $$ begin if not exists(select 1 from pg_proc where oid='public.pvp_map_dig_inv(text,uuid,text,boolean,jsonb,text,boolean,text)'::regprocedure and md5(prosrc)='d056b085879f81083db51de09ed77e9e') then raise exception 'chest RPC source changed; stop and rebase'; end if; end $$;
CREATE OR REPLACE FUNCTION public.pvp_map_dig_inv(p_player text, p_map uuid, p_spot text, p_holder boolean, p_items jsonb, p_cosmetic text, p_crew boolean, p_dup text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare pid text := public.pvp_main(p_player); m pvp_maps; last timestamptz; today integer; e jsonb; n integer := 0; got jsonb := '[]'::jsonb; dup boolean := false; valuables integer := 0;
begin
  select * into m from pvp_maps where id = p_map for update;
  if not found or m.player_id <> pid then return jsonb_build_object('ok', false, 'why', 'not your map'); end if;
  if m.dug_at is not null then return jsonb_build_object('ok', false, 'why', 'already dug'); end if;
  if m.spot <> p_spot then return jsonb_build_object('ok', false, 'why', 'wrong spot'); end if;
  if m.created_at > now() - interval '30 seconds' then return jsonb_build_object('ok', false, 'why', 'too soon'); end if;
  select max(dug_at), count(*) filter (where dug_at > now() - interval '24 hours') into last, today from pvp_maps where player_id = pid and dug_at is not null;
  if last is not null and last > now() - interval '20 seconds' then return jsonb_build_object('ok', false, 'why', 'slow down'); end if;
  if today >= 25 then return jsonb_build_object('ok', false, 'why', 'daily dig limit'); end if;
  -- Do not consume a chart unless at least one actual valid valuable will be granted.
  -- Optional weapon drops remain catalog-screened exactly as before.
  if jsonb_typeof(p_items) is distinct from 'array' then return jsonb_build_object('ok', false, 'why', 'loot unavailable'); end if;
  for e in select * from jsonb_array_elements(p_items) loop
    if jsonb_typeof(e) = 'object' and (e->>'item') ~ '^(val|wpn):' and (e->>'qty') ~ '^([1-9]|10)$'
      and exists (select 1 from pvp_inv_prices where item = e->>'item' and shop = 'antiques') then
      got := got || jsonb_build_array(jsonb_build_object('item',e->>'item','qty',(e->>'qty')::int));
      if (e->>'item') like 'val:%' then valuables := valuables + (e->>'qty')::int; end if;
    end if;
  end loop;
  if valuables <= 0 then return jsonb_build_object('ok', false, 'why', 'loot unavailable'); end if;
  update pvp_maps set dug_at = now(), gold = 0, holder = p_holder where id = m.id;
  for e in select * from jsonb_array_elements(got) loop
    perform pvp_inv_add(pid, e->>'item', (e->>'qty')::int, 'chest', 'dig', m.id::text);
  end loop;
  if p_cosmetic is not null and p_cosmetic ~ '^gear:[a-z]{2,10}:[a-z0-9_]{2,24}$' and not public.pvp_is_owner(pid) then
    insert into pvp_owned (player_id, item, source, price) values (pid, p_cosmetic, 'grant', 0) on conflict (player_id, item) do nothing;
    get diagnostics n = row_count; dup := n = 0;
    if dup and p_dup ~ '^dup:[a-z]{2,10}:[a-z0-9_]{2,24}:(common|uncommon|rare|epic|legendary)$' then
      perform pvp_inv_add(pid, p_dup, 1, 'chest', 'dig_dup', m.id::text);
      got := got || jsonb_build_array(jsonb_build_object('item',p_dup,'qty',1));
    end if;
    insert into pvp_map_loot (map_id, player_id, item, crew, dup, dup_gold) values (m.id, pid, p_cosmetic, coalesce(p_crew, false), dup, 0) on conflict (map_id) do nothing;
  end if;
  return jsonb_build_object('ok', true, 'gold', 0, 'tier', m.tier, 'items', got, 'item', p_cosmetic, 'crew', coalesce(p_crew, false), 'dup', dup, 'dup_item', case when dup then p_dup end);
end $function$;
revoke all on function public.pvp_map_dig_inv(text,uuid,text,boolean,jsonb,text,boolean,text) from public, anon, authenticated;
grant execute on function public.pvp_map_dig_inv(text,uuid,text,boolean,jsonb,text,boolean,text) to service_role;
commit;
