begin;
-- [unify] BANKSY t3051u: "Make it all one, save the wallet to the profile don't make wallet the profile."
alter table public.pvp_players add column if not exists wallet text;
create unique index if not exists pvp_players_wallet_uq on public.pvp_players (wallet) where wallet is not null;
alter table public.pvp_links add column if not exists profile text;

-- identity: owner alias, then live account login, then a linked device's unified profile, then a wallet id -> the profile that
-- saved that wallet, else the id itself.
create or replace function public.pvp_main(p_id text) returns text language sql stable security definer set search_path = public as $$
  with b as (
    select coalesce((select main from pvp_alias where dev = p_id),
                    (select main from pvp_acct_devices where dev = p_id and expires_at > now()),
                    p_id) as id)
  select coalesce(
    (select l.profile from pvp_links l, b where l.dev = b.id and l.profile is not null),
    (select p.id from pvp_players p, b where b.id like 'wallet:%' and p.wallet = substr(b.id, 8) and p.id like 'dev:%' limit 1),
    (select id from b));
$$;

-- merge helper: copy the wallet-keyed rows of p_w onto the unified profile p_p (union; on a clash keep the larger qty /
-- the profile's own row). Old wallet rows stay in place as a backup.
create or replace function public.pvp_unify_copy(p_w text, p_p text) returns void language plpgsql security definer set search_path = public as $$
begin
  insert into pvp_owned (player_id, item, source, price, uses_left, created_at)
    select p_p, item, source, price, uses_left, created_at from pvp_owned where player_id = p_w on conflict (player_id, item) do nothing;
  -- parrots can only have one holder row: move them; other stacks are copied (union)
  update pvp_inv set player_id = p_p where player_id = p_w and item like 'par:%'
    and not exists (select 1 from pvp_inv d where d.item = pvp_inv.item and d.player_id = p_p);
  insert into pvp_inv (player_id, item, source, qty, updated_at)
    select p_p, item, source, qty, updated_at from pvp_inv where player_id = p_w and item not like 'par:%'
    on conflict (player_id, item, source) do update set qty = greatest(pvp_inv.qty, excluded.qty);
  insert into pvp_inv_equip (player_id, slot, item)
    select p_p, slot, item from pvp_inv_equip w where w.player_id = p_w
      and not exists (select 1 from pvp_inv_equip d where d.player_id = p_p and d.slot = w.slot)
    on conflict do nothing;
  insert into pvp_inv_once (player_id, k, created_at)
    select p_p, k, created_at from pvp_inv_once where player_id = p_w on conflict do nothing;
  insert into pvp_houses (player_id, cottage_id, tier, slots, purchased_at)
    select p_p, cottage_id, tier, slots, purchased_at from pvp_houses where player_id = p_w on conflict (player_id, cottage_id) do nothing;
  insert into pvp_house_storage (player_id, cottage_id, slot, item, qty, meta, updated_at)
    select p_p, cottage_id, slot, item, qty, meta, updated_at from pvp_house_storage where player_id = p_w on conflict do nothing;
  insert into pvp_isl_timers (player_id, kind, slot, started_at, meta)
    select p_p, kind, slot, started_at, meta from pvp_isl_timers w where w.player_id = p_w
    on conflict (player_id, kind, slot) do update set started_at = least(pvp_isl_timers.started_at, excluded.started_at);
  insert into pvp_map_state (player_id, boss_seen, kill_seen, updated_at)
    select p_p, boss_seen, kill_seen, updated_at from pvp_map_state where player_id = p_w
    on conflict (player_id) do update set boss_seen = greatest(pvp_map_state.boss_seen, excluded.boss_seen), kill_seen = greatest(pvp_map_state.kill_seen, excluded.kill_seen);
  insert into pvp_prestige (player_id, level, log, updated_at)
    select p_p, level, log, updated_at from pvp_prestige where player_id = p_w
    on conflict (player_id) do update set level = greatest(pvp_prestige.level, excluded.level), log = case when excluded.level > pvp_prestige.level then excluded.log else pvp_prestige.log end;
  insert into pvp_pets (player_id, pet, name, xp, updated)
    select p_p, pet, name, xp, updated from pvp_pets where player_id = p_w
    on conflict (player_id, pet) do update set xp = greatest(pvp_pets.xp, excluded.xp);
  insert into pvp_companions (player_id, pet, out, price, created)
    select p_p, pet, out, price, created from pvp_companions where player_id = p_w on conflict do nothing;
  insert into pvp_parrot_equipped (player_id, id)
    select p_p, id from pvp_parrot_equipped where player_id = p_w on conflict do nothing;
  -- maps / guns: move (unique ids; copies would duplicate undug maps). Backup holds the originals.
  update pvp_maps set player_id = p_p where player_id = p_w;
  update pvp_map_loot set player_id = p_p where player_id = p_w;
  update pvp_gun_inst set player_id = p_p where player_id = p_w;
  -- history / identity rows (no clash possible or harmless duplicates)
  update pvp_purchases set player_id = p_p where player_id = p_w;
  update pvp_kills set killer_id = p_p where killer_id = p_w and victim_id <> p_p;
  update pvp_kills set victim_id = p_p where victim_id = p_w and killer_id <> p_p;
  insert into pvp_identities (player_id, first_seen)
    select p_p, first_seen from pvp_identities where player_id = p_w
    on conflict (player_id) do update set first_seen = least(pvp_identities.first_seen, excluded.first_seen);
  insert into pvp_airdrop (player_id, wallet, name, writes, created_at, updated_at, verified, verified_at)
    select p_p, wallet, name, writes, created_at, updated_at, verified, verified_at from pvp_airdrop w where w.player_id = p_w
      and not exists (select 1 from pvp_airdrop d where d.player_id = p_p) on conflict do nothing;
  insert into pvp_friends (a, b, created)
    select least(case when a = p_w then p_p else a end, case when b = p_w then p_p else b end), greatest(case when a = p_w then p_p else a end, case when b = p_w then p_p else b end), created from pvp_friends f where (a = p_w or b = p_w)
      and (case when f.a = p_w then p_p else f.a end) <> (case when f.b = p_w then p_p else f.b end)
      and not exists (select 1 from pvp_friends d where (d.a = case when f.a = p_w then p_p else f.a end and d.b = case when f.b = p_w then p_p else f.b end)
        or (d.b = case when f.a = p_w then p_p else f.a end and d.a = case when f.b = p_w then p_p else f.b end));
end $$;
revoke all on function public.pvp_unify_copy(text, text) from public, anon, authenticated;

-- name checks: a profile's saved wallet counts as its own (its old wallet board row + its Waves scores)
create or replace function public.pvp_name_free(p_name text, p_player text, p_wallet text)
 returns boolean language sql stable security definer set search_path to 'public' as $function$
  with n as (select pvp_name_key(p_name) as v, lower(btrim(coalesce(p_name, ''))) as raw), me as (select pvp_main(p_player) as id),
  mw as (select coalesce(p_wallet, (select p.wallet from pvp_players p, me where p.id = me.id), (case when me.id like 'wallet:%' then substr(me.id, 8) end)) as w from me)
  select (select raw from n) = '' or (not pvp_name_reserved(p_name, p_player, p_wallet) and (
       (select v from n) = ''
    or exists (select 1 from pvp_players p, n, me where p.id = me.id and lower(btrim(p.name)) = n.raw)
    or exists (select 1 from pvp_accounts c, n, me where c.main = me.id and lower(btrim(c.name)) = n.raw)
    or (
    not exists (select 1 from pvp_accounts c, n, me where pvp_name_key(c.name) = n.v and c.main is distinct from me.id
        and not exists (select 1 from pvp_links k where k.wallet = me.id and pvp_main(k.dev) = c.main))
    and not exists (
      select 1 from pvp_players p, n, me, mw where pvp_name_key(p.name) = n.v and p.id is distinct from me.id
        and not exists (select 1 from pvp_links k where (k.dev = p.id and k.wallet = me.id) or (k.dev = me.id and k.wallet = p.id) or (k.wallet = me.id and pvp_main(k.dev) = p.id))
        and not (mw.w is not null and p.id = 'wallet:' || mw.w))
    and not exists (
      select 1 from scores s, n, mw where pvp_name_key(s.name) = n.v and s.wallet is distinct from mw.w)
  )));
$function$;

create or replace function public.pvp_rename(p_player text, p_name text)
 returns jsonb language plpgsql security definer set search_path to 'public' as $function$
declare nm text := left(btrim(regexp_replace(coalesce(p_name, ''), '[[:cntrl:]<>&"`\\]', '', 'g')), 20); n int; w text;
begin
  if p_player !~ '^(wallet:[1-9A-HJ-NP-Za-km-z]{32,44}|dev:[0-9a-f]{24})$' then return jsonb_build_object('ok', false, 'why', 'bad id'); end if;
  p_player := pvp_main(p_player);
  if char_length(nm) < 1 then return jsonb_build_object('ok', false, 'why', 'empty name'); end if;
  if exists (select 1 from pvp_alias a where a.main = p_player) then
    if exists (select 1 from pvp_players p where p.id = p_player and lower(btrim(p.name)) = lower(nm)) then
      select name into nm from pvp_players where id = p_player; return jsonb_build_object('ok', true, 'name', nm, 'rows', 0); end if;
    return jsonb_build_object('ok', false, 'why', 'name taken');
  end if;
  if not pvp_name_free(nm, p_player, case when p_player like 'wallet:%' then substr(p_player, 8) end) then
    return jsonb_build_object('ok', false, 'why', 'name taken');
  end if;
  update pvp_players set name = nm where id = p_player; get diagnostics n = row_count;
  update pvp_players set name = nm where id in (select dev from pvp_links where wallet = p_player) or id in (select dev from pvp_links where profile = p_player);
  update pvp_players set name = nm where id in (select 'wallet:' || p.wallet from pvp_players p where p.id = p_player and p.wallet is not null);
  update pvp_airdrop set name = nm where player_id = p_player;
  return jsonb_build_object('ok', true, 'name', nm, 'rows', n);
end $function$;

-- holder daily gold goes to the unified profile that saved this wallet (old wallet save only if none)
create or replace function public.pvp_holder_claim(p_wallet text, p_gold integer)
 returns jsonb language plpgsql security definer set search_path to 'public' as $function$
declare d date := (now() at time zone 'America/Indiana/Indianapolis')::date; g bigint; pid text;
begin
  insert into pvp_holder_claims (wallet, day, gold) values (p_wallet, d, p_gold) on conflict do nothing;
  if not found then return jsonb_build_object('ok', false, 'day', d, 'why', 'already claimed today'); end if;
  select id into pid from pvp_players where wallet = p_wallet and id like 'dev:%' limit 1;
  if pid is not null then
    insert into pvp_dev_profiles (id) values (pid) on conflict (id) do nothing;
    update pvp_dev_profiles set gold = least(10000000, gold + p_gold) where id = pid returning gold into g;
  else
    update pvp_profiles set gold = gold + p_gold where id = 'wallet:' || p_wallet returning gold into g;
  end if;
  return jsonb_build_object('ok', true, 'day', d, 'gold', g);
end $function$;

-- LINK WALLET = save the wallet on a profile. Never creates a wallet-keyed profile.
--  * wallet already saved on a profile -> this device plays as that profile (pvp_links.profile)
--  * otherwise -> the wallet is saved on this device's profile (its account / unified profile if it has one)
create or replace function public.pvp_link_device(p_dev text, p_wallet text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare l pvp_links; tgt text; owner_prof text; nm text;
begin
  if p_dev !~ '^dev:[0-9a-f]{24}$' or p_wallet !~ '^wallet:[1-9A-HJ-NP-Za-km-z]{32,44}$' then return jsonb_build_object('ok', false, 'why', 'bad id'); end if;
  select * into l from pvp_links where dev = p_dev;
  if found and l.wallet <> p_wallet then return jsonb_build_object('ok', false, 'why', 'device linked to another wallet'); end if;
  tgt := pvp_main(p_dev);
  if tgt like 'wallet:%' then tgt := p_dev; end if;
  select id into owner_prof from pvp_players where wallet = substr(p_wallet, 8) and id like 'dev:%' limit 1;
  if owner_prof is not null and owner_prof <> tgt then
    -- the wallet belongs to another profile: this device joins it (only if this device has no different wallet saved)
    if exists (select 1 from pvp_players where id = tgt and wallet is not null and wallet <> substr(p_wallet, 8)) then
      return jsonb_build_object('ok', false, 'why', 'device linked to another wallet'); end if;
    insert into pvp_links (dev, wallet, merged, profile) values (p_dev, p_wallet, true, owner_prof)
      on conflict (dev) do update set profile = excluded.profile, merged = true;
    return jsonb_build_object('ok', true, 'profile', owner_prof, 'joined', true, 'merged', true);
  end if;
  if exists (select 1 from pvp_players where id = tgt and wallet is not null and wallet <> substr(p_wallet, 8)) then
    return jsonb_build_object('ok', false, 'why', 'profile has another wallet'); end if;
  select name into nm from pvp_players where id = tgt;
  if nm is null then insert into pvp_players (id, name, wallet) values (tgt, 'PIRATE', substr(p_wallet, 8));
  else update pvp_players set wallet = substr(p_wallet, 8) where id = tgt and wallet is null; end if;
  if not found or l.dev is null then
    insert into pvp_links (dev, wallet, merged, profile) values (p_dev, p_wallet, true, case when tgt <> p_dev then tgt end)
      on conflict (dev) do update set merged = true;
  end if;
  return jsonb_build_object('ok', true, 'profile', tgt, 'joined', false, 'merged', true);
end $$;


create or replace function public.pvp_players_name_guard() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' and lower(btrim(new.name)) = lower(btrim(old.name)) then return new; end if;
  if pvp_name_free(new.name, new.id, case when new.id like 'wallet:%' then substr(new.id, 8) else new.wallet end) then return new; end if;
  if tg_op = 'UPDATE' then new.name := old.name;
  elsif pvp_name_reserved(new.name, new.id, null) then new.name := 'PIRATE #' || right(new.id, 4);
  else new.name := left(btrim(new.name), 14) || ' #' || right(new.id, 4); end if;
  return new;
end $$;

-- ===== data merge =====
-- Capt Crude: profile = dev:bd6dd25b5553887cefb2f820 (main linked device); wallet FapCDR8dhAnzzZ2PM4zq9ULiPNY1X4pkEKtWLZr7ghyf
update pvp_dev_profiles d set gold = w.gold, upgrades = w.upgrades, skin = coalesce(w.skins->>'equipped', d.skin), gear = coalesce(w.gear, d.gear),
  kills = w.kills, deaths = w.deaths, bot_kills = w.bot_kills, harbor_kills = w.harbor_kills, boss_kills = w.boss_kills, battery_hits = w.battery_hits,
  shop_rev = greatest(d.shop_rev, w.shop_rev), updated_at = now()
  from pvp_profiles w where d.id = 'dev:bd6dd25b5553887cefb2f820' and w.id = 'wallet:FapCDR8dhAnzzZ2PM4zq9ULiPNY1X4pkEKtWLZr7ghyf';
select pvp_unify_copy('wallet:FapCDR8dhAnzzZ2PM4zq9ULiPNY1X4pkEKtWLZr7ghyf', 'dev:bd6dd25b5553887cefb2f820');
update pvp_players set wallet = 'FapCDR8dhAnzzZ2PM4zq9ULiPNY1X4pkEKtWLZr7ghyf' where id = 'dev:bd6dd25b5553887cefb2f820';
update pvp_players set name = 'Capt Crude' where id = 'dev:bd6dd25b5553887cefb2f820';
update pvp_links set profile = 'dev:bd6dd25b5553887cefb2f820', merged = true where dev in ('dev:bd6dd25b5553887cefb2f820', 'dev:6cfd92ed8be469a4d45895f7');

-- CAPT. #224: profile = dev:9c9e018fa6bb7669eb75649e; both saves empty
select pvp_unify_copy('wallet:GX7EB8tszdbEyQ36BLHy7V2gSaZMZpMDcxUviiGS3pie', 'dev:9c9e018fa6bb7669eb75649e');
update pvp_players set wallet = 'GX7EB8tszdbEyQ36BLHy7V2gSaZMZpMDcxUviiGS3pie' where id = 'dev:9c9e018fa6bb7669eb75649e';
update pvp_links set profile = 'dev:9c9e018fa6bb7669eb75649e' where dev = 'dev:9c9e018fa6bb7669eb75649e';
commit;
