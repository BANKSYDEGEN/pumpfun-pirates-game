-- [uniqname] BANKSY t2819u: "why can I keep making banksy accounts? Thought we made it so other people can't use same username".
-- One name = one pirate, now compared by a KEY: lower case, trimmed, accents / look-alike letters (Cyrillic, 0->o, 1->i, l->i, 4->a,
-- @->a, $->s ...) folded, and every space / punctuation mark dropped. So "Banksy", "BANKSY ", "B.a.n.k.s.y", "BANKSΥ" are one name.
-- The BANKSY family (any name whose key holds banksy / bankzy / banksie: Banksy 2, BanksyDegen, xBanksyx ...) is RESERVED for the
-- owner's own ids (pvp_name_owners, server-only). Existing names are never renamed or deleted; exact duplicates that already exist
-- stay grandfathered (their owner may keep re-using their own name); every new claim / rename / board row goes through this rule.
create or replace function public.pvp_name_key(p text) returns text language sql immutable parallel safe set search_path = public as $$
  select regexp_replace(translate(lower(btrim(coalesce(p, ''))), 'áàâäãåāéèêëēíìîïīóòôöõøōúùûüūýÿñçßаеорсхукмтнвіјѕ013457@|!$l', 'aaaaaaaeeeeeiiiiiooooooouuuuuyyncsaeopcxykmthbijsoieastaiisi'), '[^a-z0-9]', '', 'g');
$$;

create table if not exists public.pvp_name_owners (id text primary key, note text, created_at timestamptz not null default now());
alter table public.pvp_name_owners enable row level security;
revoke all on public.pvp_name_owners from public, anon, authenticated;
insert into public.pvp_name_owners (id, note) values
  ('dev:e191a32e15abea4f14355121', 'BANKSYDEGEN (owner main)'),
  ('dev:c53da939472a7ae23f6dd873', 'banksy alias device (v85 merge)'),
  ('dev:15d779a5d1b426591c71332d', 'BANKSY'),
  ('dev:38e7d25d0ca10edf0231cf6d', 'Banksy 2')
  on conflict (id) do nothing;
-- the owner's own Waves wallet (its BANKSYDEGEN score rows); looked up, never written out here
insert into public.pvp_name_owners (id, note)
  select distinct 'wallet:' || wallet, 'owner Waves wallet (BANKSYDEGEN scores)' from public.scores where name = 'BANKSYDEGEN' and wallet is not null
  on conflict (id) do nothing;

-- true = the name is in the reserved owner family and this caller is NOT one of the owner's ids
create or replace function public.pvp_name_reserved(p_name text, p_player text, p_wallet text) returns boolean
language sql stable security definer set search_path = public as $$
  select pvp_name_key(p_name) ~ '(banksy|bankzy|banksie)'
    and not exists (select 1 from pvp_name_owners o where o.id in (coalesce(p_player, ''), coalesce(pvp_main(p_player), ''), 'wallet:' || coalesce(p_wallet, '')));
$$;
revoke all on function public.pvp_name_reserved(text, text, text) from public, anon, authenticated;

create or replace function public.pvp_name_free(p_name text, p_player text, p_wallet text)
 returns boolean language sql stable security definer set search_path to 'public' as $function$
  with n as (select pvp_name_key(p_name) as v, lower(btrim(coalesce(p_name, ''))) as raw), me as (select pvp_main(p_player) as id)
  select (select raw from n) = '' or (not pvp_name_reserved(p_name, p_player, p_wallet) and (
       (select v from n) = ''
    -- my own current name (also a grandfathered duplicate) stays mine
    or exists (select 1 from pvp_players p, n, me where p.id = me.id and lower(btrim(p.name)) = n.raw)
    or exists (select 1 from pvp_accounts c, n, me where c.main = me.id and lower(btrim(c.name)) = n.raw)
    or (
    not exists (select 1 from pvp_accounts c, n, me where pvp_name_key(c.name) = n.v and c.main is distinct from me.id
        and not exists (select 1 from pvp_links k where k.wallet = me.id and pvp_main(k.dev) = c.main))
    and not exists (
      select 1 from pvp_players p, n, me where pvp_name_key(p.name) = n.v and p.id is distinct from me.id
        and not exists (select 1 from pvp_links k where (k.dev = p.id and k.wallet = me.id) or (k.dev = me.id and k.wallet = p.id) or (k.wallet = me.id and pvp_main(k.dev) = p.id))
        and not (p_wallet is not null and p.id = 'wallet:' || p_wallet))
    and not exists (
      select 1 from scores s, n, me where pvp_name_key(s.name) = n.v and s.wallet is distinct from p_wallet
        and s.wallet is distinct from (case when me.id like 'wallet:%' then substr(me.id, 8) end))
  )));
$function$;
revoke all on function public.pvp_name_free(text, text, text) from public, anon, authenticated;

-- board rows: a taken name never lands. A brand-new row gets a short suffix; a reserved (BANKSY family) name becomes PIRATE #xxxx.
create or replace function public.pvp_players_name_guard() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' and lower(btrim(new.name)) = lower(btrim(old.name)) then return new; end if;
  if pvp_name_free(new.name, new.id, case when new.id like 'wallet:%' then substr(new.id, 8) end) then return new; end if;
  if tg_op = 'UPDATE' then new.name := old.name;
  elsif pvp_name_reserved(new.name, new.id, null) then new.name := 'PIRATE #' || right(new.id, 4);
  else new.name := left(btrim(new.name), 14) || ' #' || right(new.id, 4); end if;
  return new;
end $$;

-- [uniqname] also honor the owner-rights list (pvp_owner_ids, v614) so a future owner device is never blocked from its own name
create or replace function public.pvp_name_reserved(p_name text, p_player text, p_wallet text) returns boolean
language sql stable security definer set search_path = public as $$
  select pvp_name_key(p_name) ~ '(banksy|bankzy|banksie)'
    and not exists (select 1 from pvp_name_owners o where o.id in (coalesce(p_player, ''), coalesce(pvp_main(p_player), ''), 'wallet:' || coalesce(p_wallet, '')))
    and not exists (select 1 from pvp_owner_ids o where o.id in (coalesce(p_player, ''), coalesce(pvp_main(p_player), ''), 'wallet:' || coalesce(p_wallet, '')));
$$;
revoke all on function public.pvp_name_reserved(text, text, text) from public, anon, authenticated;
