-- Server-owned card and dice state. Never publish this relation to Realtime.
begin;
create table if not exists public.pvp_doubloon_rooms (
  station text primary key,
  revision bigint not null default 0,
  body jsonb,
  constraint doubloon_station_check check (station in
    ('club_draw_1','club_draw_2','club_bess','club_tap','casino_blackjack_2','casino_dice_2'))
);
alter table public.pvp_doubloon_rooms enable row level security;
revoke all on public.pvp_doubloon_rooms from public, anon, authenticated;
grant select, update on public.pvp_doubloon_rooms to service_role;
insert into public.pvp_doubloon_rooms(station) values
 ('club_draw_1'),('club_draw_2'),('club_bess'),('club_tap'),('casino_blackjack_2'),('casino_dice_2')
 on conflict (station) do nothing;
commit;
