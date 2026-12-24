-- Additive, no writer or table policy changes. The Edge worldOf filter remains authoritative.
create function public.pvp_world_projection_v1()
returns table(pieces json, updated_at timestamptz)
language sql stable security invoker set search_path = ''
as $$
  select coalesce((
    select json_object_agg(e.key, e.value order by e.ord)
    from jsonb_each(case when jsonb_typeof(t.pieces) = 'object' then t.pieces else '{}'::jsonb end) with ordinality e(key, value, ord)
    where e.key like '!%'
  ), '{}'::json), t.updated_at
  from public.pvp_terrain t
  where t.id = 'island';
$$;
revoke all on function public.pvp_world_projection_v1() from public, anon, authenticated, service_role;
grant execute on function public.pvp_world_projection_v1() to service_role;
