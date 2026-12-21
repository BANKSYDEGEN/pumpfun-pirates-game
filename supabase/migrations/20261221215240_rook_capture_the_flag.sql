-- Rook Capture the Flag: one current match per Harbor copy; atomic team slots,
-- flag state, scoring and fixed Booty receipt. No existing table/function or
-- player data is changed. Position is authenticated but client-reported.
begin;
create table public.pvp_ctf_matches(
 room text primary key check(room~'^pfp-harbor(-[a-z0-9]{2,12})?:[1-9][0-9]*$'),
 id uuid not null unique default gen_random_uuid(),
 phase text not null default 'queue' check(phase in ('queue','live','finished')),
 red_score integer not null default 0 check(red_score between 0 and 3),
 blue_score integer not null default 0 check(blue_score between 0 and 3),
 winner text check(winner in ('red','blue')),
 reason text,
 created_at timestamptz not null default now(),
 started_at timestamptz,
 ended_at timestamptz,
 paused_at timestamptz
);
create table public.pvp_ctf_members(
 player_id text primary key,
 match_id uuid not null references public.pvp_ctf_matches(id) on delete cascade,
 side text not null check(side in ('red','blue')),
 net_id text not null check(net_id~'^[a-z0-9]{6,20}$'),
 name text not null default 'PIRATE',
 ready boolean not null default false,
 seen_at timestamptz not null default now(),
 x double precision, y double precision, z double precision,
 pos_at timestamptz,
 valid_ground boolean not null default false
);
create index pvp_ctf_members_match on public.pvp_ctf_members(match_id,side);
create table public.pvp_ctf_flags(
 match_id uuid not null references public.pvp_ctf_matches(id) on delete cascade,
 side text not null check(side in ('red','blue')),
 state text not null default 'home' check(state in ('home','held','dropped')),
 holder text references public.pvp_ctf_members(player_id) on delete restrict,
 x double precision, y double precision, z double precision,
 journey_at timestamptz,
 drop_until timestamptz,
 primary key(match_id,side),
 check((state='held')=(holder is not null)),
 check((state='dropped')=(drop_until is not null))
);
alter table public.pvp_ctf_matches enable row level security;
alter table public.pvp_ctf_members enable row level security;
alter table public.pvp_ctf_flags enable row level security;
revoke all on public.pvp_ctf_matches,public.pvp_ctf_members,public.pvp_ctf_flags from public,anon,authenticated;
grant select,insert,update,delete on public.pvp_ctf_matches,public.pvp_ctf_members,public.pvp_ctf_flags to service_role;

-- Rook entry and deck pad in Harbor frame. Exact roostSite.js + coast.js.
create function public.pvp_ctf_near(p_side text,p_x double precision,p_y double precision,p_z double precision,p_entry boolean default false)
returns boolean language sql immutable strict security invoker set search_path=public,pg_temp as $$
 select case p_side when 'red' then
   ((p_x-1123.38)^2+(p_z+282)^2<=2.5^2 and abs(p_y-89.78)<=1.15)
   or (p_entry and (p_x-1126.66)^2+(p_z+288)^2<=4^2 and abs(p_y-72.5)<=2.0)
 when 'blue' then
   ((p_x-412.62)^2+(p_z+230)^2<=2.5^2 and abs(p_y-34.18)<=1.15)
   or (p_entry and (p_x-409.34)^2+(p_z+224)^2<=4^2 and abs(p_y-16.9)<=2.0)
 else false end
$$;
-- Previously sampled playable foot ground. Never invent a drop with invalid
-- coordinates or in the Safe Zone. Actual floor/water telemetry is client-fed;
-- the exact base pads above additionally require their authored deck height.
create function public.pvp_ctf_ground(p_x double precision,p_y double precision,p_z double precision)
returns boolean language sql immutable strict security invoker set search_path=public,pg_temp as $$
 select p_x between 100 and 1590 and p_z between -850 and 900 and p_y between 0 and 180
   and not public.pvp_patrol_safe(p_x-890,p_z-150)
$$;
create function public.pvp_ctf_drop(p_match uuid,p_player text,p_when timestamptz,p_use_ground boolean)
returns void language plpgsql security invoker set search_path=public,pg_temp as $$
declare m public.pvp_ctf_members%rowtype; good boolean:=false;
begin
 select * into m from public.pvp_ctf_members where player_id=p_player and match_id=p_match;
 if found then good:=p_use_ground and m.valid_ground and coalesce(public.pvp_ctf_ground(m.x,m.y,m.z),false); end if;
 update public.pvp_ctf_flags set holder=null,
    state=case when good then 'dropped' else 'home' end,
    x=case when good then m.x end,y=case when good then m.y end,z=case when good then m.z end,
    drop_until=case when good then p_when+interval '60 seconds' end,
    journey_at=case when good then journey_at end
   where match_id=p_match and holder=p_player;
end $$;
create function public.pvp_ctf_view(p_room text,p_player text)
returns jsonb language plpgsql security invoker set search_path=public,pg_temp as $$
declare g public.pvp_ctf_matches%rowtype; red_n integer; blue_n integer; red_ready integer; blue_ready integer; mine text; is_ready boolean:=false; members jsonb; flags jsonb;
begin
 select * into g from public.pvp_ctf_matches where room=p_room;
 if not found then return jsonb_build_object('room',p_room,'match',null,'phase','queue','score',jsonb_build_object('red',0,'blue',0),'counts',jsonb_build_object('red',0,'blue',0),'side',null,'ready',false,'players','[]'::jsonb,'flags',jsonb_build_object('red',jsonb_build_object('state','home'),'blue',jsonb_build_object('state','home'))); end if;
 select count(*) filter(where side='red'),count(*) filter(where side='blue'),count(*) filter(where side='red' and ready),count(*) filter(where side='blue' and ready) into red_n,blue_n,red_ready,blue_ready from public.pvp_ctf_members where match_id=g.id;
 select side,ready into mine,is_ready from public.pvp_ctf_members where match_id=g.id and player_id=p_player;
 select coalesce(jsonb_agg(jsonb_build_object('net',net_id,'side',side,'name',name,'ready',ready) order by side,net_id),'[]'::jsonb) into members
 from public.pvp_ctf_members where match_id=g.id;
 select coalesce(jsonb_object_agg(f.side,jsonb_build_object('state',f.state,'holder',m.net_id,'x',f.x,'y',f.y,'z',f.z,
  'returnIn',case when f.drop_until is not null then greatest(0,ceil(extract(epoch from f.drop_until-clock_timestamp()))) end)),'{}'::jsonb) into flags
 from public.pvp_ctf_flags f left join public.pvp_ctf_members m on m.player_id=f.holder where f.match_id=g.id;
 return jsonb_build_object('room',p_room,'match',g.id,'phase',g.phase,'paused',g.paused_at is not null and g.phase='live','waiting',g.phase='live' and (red_ready=0 or blue_ready=0),'side',mine,'ready',coalesce(is_ready,false),
    'score',jsonb_build_object('red',g.red_score,'blue',g.blue_score),'counts',jsonb_build_object('red',red_n,'blue',blue_n),
    'readyCounts',jsonb_build_object('red',red_ready,'blue',blue_ready),'players',members,'flags',flags,'winner',g.winner,'reason',g.reason,
    'restartIn',case when g.ended_at is not null then greatest(0,ceil(extract(epoch from g.ended_at+interval '8 seconds'-clock_timestamp()))) end);
end $$;

create function public.pvp_ctf_op(
 p_player text,p_op text,p_net text,p_team text default null,p_match uuid default null,p_req text default null,
 p_x double precision default null,p_y double precision default null,p_z double precision default null,
 p_ground boolean default false,p_alive boolean default true
) returns jsonb language plpgsql security invoker set search_path=public,pg_temp as $$
declare v_pid text:=public.pvp_main(p_player); n timestamptz:=clock_timestamp();
 pr public.pvp_admin_presence%rowtype; g public.pvp_ctf_matches%rowtype; me public.pvp_ctf_members%rowtype; m public.pvp_ctf_members%rowtype;
 ownflag public.pvp_ctf_flags%rowtype; enemyflag public.pvp_ctf_flags%rowtype;
 v_room text; v_seen_room text; red_n integer; blue_n integer; enemy text; valid_pos boolean:=false; v_ground boolean:=false;
 age double precision; dt double precision; reach double precision; movement_ok boolean:=true;
 mv jsonb; payout_req text; why text; assigned text; current_gold integer; current_rev integer:=0; take_counts boolean;
begin
 if v_pid is null or p_op is null or p_op not in ('state','join','leave','take','capture','ko')
   or p_net is null or p_net !~ '^[a-z0-9]{6,20}$'
   or (p_op='join' and (p_team is null or p_team not in ('red','blue')))
   or (p_op in ('take','capture','ko','leave') and p_match is null)
   or (p_op='take' and (p_team is null or p_team not in ('red','blue')))
   or (p_op='capture' and (p_req is null or p_req !~ '^[A-Za-z0-9_:-]{8,64}$'))
 then return jsonb_build_object('ok',false,'error','bad request'); end if;
 perform pg_advisory_xact_lock(hashtextextended('pvp_ctf_player:'||v_pid,0));
 -- Exactly-once capture replay before requiring current membership. Use fresh
 -- absolute balance rather than an older ledger balance, including owner pot.
 if p_op='capture' then
   payout_req:='ctf:'||p_req;
   mv:=public.pvp_isl_replay(v_pid,payout_req,'ctf_capture',p_match::text,100);
   if mv is not null then
     if not coalesce((mv->>'ok')::boolean,false) then return jsonb_build_object('ok',false,'error','request id reused'); end if;
     if v_pid=public.pvp_inv_owner() then select gold into current_gold from public.pvp_group_saves where main=v_pid for update;
     elsif v_pid like 'wallet:%' then select gold,shop_rev into current_gold,current_rev from public.pvp_profiles where id=v_pid for update;
     else select gold,shop_rev into current_gold,current_rev from public.pvp_dev_profiles where id=v_pid for update; end if;
     mv:=mv-'gold'-'rev';
     if current_gold is not null then mv:=mv||jsonb_build_object('gold',current_gold,'rev',coalesce(current_rev,0)); end if;
     return mv||jsonb_build_object('capture',true,'match',p_match);
   end if;
 end if;
 if not public.pvp_flag('island_gold') then return jsonb_build_object('ok',false,'error','closed'); end if;
 if not public.pvp_rl_hit('ctf:'||v_pid,60,90) then return jsonb_build_object('ok',false,'error','slow down'); end if;
 select * into pr from public.pvp_admin_presence where pid=v_pid and net_id=p_net;
 if found and pr.room~'^Harbor #[1-9][0-9]*$' and extract(epoch from n-pr.updated_at) between -1 and 45 then
   -- The live admission seat distinguishes public/private prefixes and copy.
   -- Position remains client-reported; no seat means no gameplay authority.
   select h.prefix||':'||h.copy into v_seen_room from public.pvp_harbor_seats h
     where h.state='play' and h.seen>n-interval '20 seconds'
       and left(h.seat,length(p_net))=p_net and length(h.seat) between length(p_net)+4 and length(p_net)+8
       and h.copy::text=substring(pr.room from 9)
       and h.prefix~'^pfp-harbor(-[a-z0-9]{2,12})?$'
     order by h.seen desc limit 1;
   age:=greatest(0,extract(epoch from n-pr.updated_at)); v_room:=v_seen_room;
   if v_seen_room is not null and pr.mode='foot' and p_x is not null and p_y is not null and p_z is not null
     and pr.x is not null and pr.y is not null and pr.z is not null
     and abs(p_x)<=2000 and abs(p_z)<=2000 and p_y between -5 and 180
     and (p_x-pr.x)^2+(p_z-pr.z)^2<=least(300,25+12*age)^2 and abs(p_y-pr.y)<=25+4*age
   then valid_pos:=true; v_ground:=coalesce(p_ground,false) and coalesce(public.pvp_ctf_ground(p_x,p_y,p_z),false); end if;
 else pr:=null; end if;
 -- An existing membership determines its actual room. A change of
 -- Harbor copy is a leave, not a way to play two matches simultaneously.
 select * into me from public.pvp_ctf_members where player_id=v_pid;
 if found then select room into v_room from public.pvp_ctf_matches where id=me.match_id; end if;
 if v_room is null then return jsonb_build_object('ok',false,'error','waiting for Harbor presence'); end if;
 perform pg_advisory_xact_lock(hashtextextended('pvp_ctf_room:'||v_room,0)); n:=clock_timestamp();
 select * into g from public.pvp_ctf_matches where room=v_room for update;
 if not found then
   if p_op<>'join' then return jsonb_build_object('ok',true,'state',public.pvp_ctf_view(v_room,v_pid)); end if;
   if not valid_pos or not v_ground or not coalesce(p_alive,false) or exists(select 1 from public.pvp_admin_controls where target_pid=v_pid and frozen and expires_at>n) or not public.pvp_ctf_near(p_team,p_x,p_y,p_z,true) then return jsonb_build_object('ok',false,'error','join at your Rook'); end if;
   insert into public.pvp_ctf_matches(room) values(v_room) returning * into g;
   insert into public.pvp_ctf_flags(match_id,side)values(g.id,'red'),(g.id,'blue');
 end if;
 -- Short disconnect grace; preserve a recently valid drop for recovery.
 for m in select * from public.pvp_ctf_members where match_id=g.id and seen_at<n-interval '50 seconds' loop
   perform public.pvp_ctf_drop(g.id,m.player_id,n,true);
   delete from public.pvp_ctf_members where player_id=m.player_id;
 end loop;
 update public.pvp_ctf_flags set state='home',holder=null,x=null,y=null,z=null,journey_at=null,drop_until=null
   where match_id=g.id and state='dropped' and drop_until<=n;
 -- A stale carrier position is not evidence of a legal journey; give
 -- network jitter 25 s before dropping at the last sampled valid spot.
 for m in select c.* from public.pvp_ctf_members c join public.pvp_ctf_flags f on f.holder=c.player_id and f.match_id=g.id
   where c.pos_at is null or c.pos_at<n-interval '25 seconds'
 loop perform public.pvp_ctf_drop(g.id,m.player_id,n,true); end loop;
 select * into me from public.pvp_ctf_members where player_id=v_pid and match_id=g.id;
 if me.player_id is not null and (p_op='leave' and p_match=g.id or (v_seen_room is not null and v_seen_room<>v_room)) then
   perform public.pvp_ctf_drop(g.id,v_pid,n,false);
   delete from public.pvp_ctf_members where player_id=v_pid; me:=null;
   why:=case when p_op='leave' then 'you left the match' else 'you changed Harbor' end;
 end if;
 -- Preserve scores on a temporary imbalance; end on the last member
 -- departing a side, only after the disconnect grace for missing players.
 select count(*) filter(where side='red'),count(*) filter(where side='blue') into red_n,blue_n from public.pvp_ctf_members where match_id=g.id;
 if g.phase='live' then
   if red_n=0 or blue_n=0 then
     update public.pvp_ctf_matches set phase='finished',winner=case when red_n>0 then 'red' when blue_n>0 then 'blue' end,
       reason=case when red_n=0 and blue_n=0 then 'both teams left' when red_n=0 then 'Red team left or disconnected' else 'Blue team left or disconnected' end,
       ended_at=n,paused_at=null where id=g.id returning * into g;
   elsif abs(red_n-blue_n)>1 then
     if g.paused_at is null then update public.pvp_ctf_matches set paused_at=n where id=g.id returning * into g;
     elsif g.paused_at<n-interval '120 seconds' then
       update public.pvp_ctf_matches set phase='finished',reason='unbalanced teams timeout',winner=null,ended_at=n,paused_at=null where id=g.id returning * into g;
     end if;
   elsif g.paused_at is not null then update public.pvp_ctf_matches set paused_at=null where id=g.id returning * into g;
   end if;
 end if;
 if g.phase='finished' then
   update public.pvp_ctf_flags set state='home',holder=null,x=null,y=null,z=null,journey_at=null,drop_until=null where match_id=g.id;
 end if;
 if why is not null then return jsonb_build_object('ok',true,'message',why,'state',public.pvp_ctf_view(v_room,v_pid)); end if;
 if p_op='join' then
   if not valid_pos or not v_ground or not coalesce(p_alive,false) or v_seen_room is distinct from v_room or exists(select 1 from public.pvp_admin_controls where target_pid=v_pid and frozen and expires_at>n) or not public.pvp_ctf_near(p_team,p_x,p_y,p_z,true) then
     return jsonb_build_object('ok',false,'error','join at your Rook','state',public.pvp_ctf_view(v_room,v_pid));
   end if;
   if g.phase='finished' then
     if g.ended_at+interval '8 seconds'>n then return jsonb_build_object('ok',false,'error','round finished','state',public.pvp_ctf_view(v_room,v_pid)); end if;
     delete from public.pvp_ctf_flags where match_id=g.id;
     delete from public.pvp_ctf_members where match_id=g.id;
     delete from public.pvp_ctf_matches where room=v_room;
     insert into public.pvp_ctf_matches(room)values(v_room)returning * into g;
     insert into public.pvp_ctf_flags(match_id,side)values(g.id,'red'),(g.id,'blue');
     me:=null;red_n:=0;blue_n:=0;
   end if;
   if me.player_id is null then
     assigned:=case when red_n<blue_n then 'red' when blue_n<red_n then 'blue' else p_team end;
     if (assigned='red' and red_n>=4) or (assigned='blue' and blue_n>=4) then
       return jsonb_build_object('ok',false,'error','both teams full','state',public.pvp_ctf_view(v_room,v_pid));
     end if;
     insert into public.pvp_ctf_members(player_id,match_id,side,net_id,name,ready,seen_at,x,y,z,pos_at,valid_ground)
       values(v_pid,g.id,assigned,p_net,left(coalesce(pr.name,'PIRATE'),20),public.pvp_ctf_near(assigned,p_x,p_y,p_z,true),n,p_x,p_y,p_z,n,true) returning * into me;
     red_n:=red_n+case when assigned='red' then 1 else 0 end;blue_n:=blue_n+case when assigned='blue' then 1 else 0 end;
   end if;
   if g.phase='queue' and red_n>=1 and blue_n>=1 then
     update public.pvp_ctf_matches set phase='live',started_at=n where id=g.id returning * into g;
   elsif g.phase='live' and abs(red_n-blue_n)<=1 and g.paused_at is not null then
     update public.pvp_ctf_matches set paused_at=null where id=g.id returning * into g;
   end if;
 end if;
 if me.player_id is null then
   return jsonb_build_object('ok',p_op in ('state','leave'),'error',case when p_op not in ('state','leave') then 'not in match' end,'state',public.pvp_ctf_view(v_room,v_pid));
 end if;
 if p_op in ('take','capture','ko','leave') and p_match is distinct from g.id then
   return jsonb_build_object('ok',false,'error','stale match','state',public.pvp_ctf_view(v_room,v_pid));
 end if;
 -- Snapshot latest position under the room lock. A carrier cannot use a
 -- ship, swim, zipline, fast teleport, sanctuary or stale heartbeat.
 if v_seen_room=v_room then
   if me.pos_at is not null and valid_pos then
     dt:=greatest(0,extract(epoch from n-me.pos_at));
     reach:=8+12*dt;
     movement_ok:=dt<=25 and (p_x-me.x)^2+(p_z-me.z)^2<=reach^2 and abs(p_y-me.y)<=5+6*dt;
   end if;
   if exists(select 1 from public.pvp_ctf_flags where match_id=g.id and holder=v_pid) then
     if p_op='ko' or not coalesce(p_alive,true) then
       -- Death uses the actual last reachable death point, otherwise the
       -- previously sampled ground; invalid positions return home.
       if valid_pos and v_ground and movement_ok then update public.pvp_ctf_members set x=p_x,y=p_y,z=p_z,pos_at=n,valid_ground=true where player_id=v_pid; end if;
       perform public.pvp_ctf_drop(g.id,v_pid,n,v_ground and movement_ok);
     elsif not v_ground or not movement_ok then
       perform public.pvp_ctf_drop(g.id,v_pid,n,true);
       if p_op in ('take','capture') then why:='flag dropped: travel on foot'; end if;
     end if;
   end if;
   update public.pvp_ctf_members set seen_at=n,net_id=p_net,
     name=left(coalesce(pr.name,name),20),ready=ready or (v_ground and coalesce(p_alive,false) and public.pvp_ctf_near(me.side,p_x,p_y,p_z,true)),
     x=case when valid_pos then p_x else x end,y=case when valid_pos then p_y else y end,z=case when valid_pos then p_z else z end,
     pos_at=case when valid_pos then n else pos_at end,valid_ground=v_ground where player_id=v_pid returning * into me;
 elsif p_op='ko' then
   perform public.pvp_ctf_drop(g.id,v_pid,n,false);
 end if;
 if p_op in ('state','join','leave','ko') then return jsonb_build_object('ok',true,'state',public.pvp_ctf_view(v_room,v_pid)); end if;
 if why is not null then return jsonb_build_object('ok',false,'error',why,'state',public.pvp_ctf_view(v_room,v_pid)); end if;
 if p_match is distinct from g.id or g.phase<>'live' then why:='match is not live';
 elsif g.paused_at is not null then why:='teams unbalanced: join smaller side';
 elsif not me.ready then why:='report to your Rook first';
 elsif not exists(select 1 from public.pvp_ctf_members where match_id=g.id and side='red' and ready) or not exists(select 1 from public.pvp_ctf_members where match_id=g.id and side='blue' and ready) then why:='waiting for teams to report to their Rooks';
 elsif not v_ground or not coalesce(p_alive,false) or v_seen_room is distinct from v_room then why:='get onto dry ground';
 elsif exists(select 1 from public.pvp_admin_controls where target_pid=v_pid and frozen and expires_at>n) then why:='player frozen';
 end if;
 if why is not null then return jsonb_build_object('ok',false,'error',why,'state',public.pvp_ctf_view(v_room,v_pid)); end if;
 enemy:=case me.side when 'red' then 'blue' else 'red' end;
 select * into ownflag from public.pvp_ctf_flags where match_id=g.id and side=me.side;
 select * into enemyflag from public.pvp_ctf_flags where match_id=g.id and side=enemy;
 if p_op='take' then
   if p_team=me.side then
     if ownflag.state='dropped' and (ownflag.x-p_x)^2+(ownflag.z-p_z)^2<=2.8^2 and abs(ownflag.y-p_y)<=1.5 then
       update public.pvp_ctf_flags set state='home',holder=null,x=null,y=null,z=null,journey_at=null,drop_until=null where match_id=g.id and side=me.side;
     else why:='your flag is not here'; end if;
   elsif enemyflag.state='home' and public.pvp_ctf_near(enemy,p_x,p_y,p_z,false) then
     update public.pvp_ctf_flags set state='held',holder=v_pid,journey_at=n,drop_until=null,x=null,y=null,z=null where match_id=g.id and side=enemy;
   elsif enemyflag.state='dropped' and (enemyflag.x-p_x)^2+(enemyflag.z-p_z)^2<=2.8^2 and abs(enemyflag.y-p_y)<=1.5 then
     update public.pvp_ctf_flags set state='held',holder=v_pid,drop_until=null,x=null,y=null,z=null where match_id=g.id and side=enemy;
   else why:='enemy flag is not here'; end if;
   return jsonb_build_object('ok',why is null,'error',why,'state',public.pvp_ctf_view(v_room,v_pid));
 end if;
 if enemyflag.state<>'held' or enemyflag.holder is distinct from v_pid then why:='you are not carrying the enemy flag';
 elsif ownflag.state<>'home' then why:='return your flag first';
 elsif not public.pvp_ctf_near(me.side,p_x,p_y,p_z,false) then why:='capture on your upper deck';
 elsif enemyflag.journey_at is null or enemyflag.journey_at>n-interval '63 seconds' then why:='flag journey not verified';
 end if;
 if why is not null then return jsonb_build_object('ok',false,'error',why,'state',public.pvp_ctf_view(v_room,v_pid)); end if;
 -- Fixed payout on valid capture only; all team/flag/score state in same
 -- transaction as existing island ledger/revision. No payout on a forfeit.
 mv:=public.pvp_isl_move(v_pid,100,payout_req,'ctf_capture',g.id::text,null);
 if not coalesce((mv->>'ok')::boolean,false) then return mv||jsonb_build_object('error',mv->>'why','state',public.pvp_ctf_view(v_room,v_pid)); end if;
 update public.pvp_ctf_flags set state='home',holder=null,x=null,y=null,z=null,journey_at=null,drop_until=null where match_id=g.id and side=enemy;
 update public.pvp_ctf_matches set red_score=red_score+case when me.side='red' then 1 else 0 end,
  blue_score=blue_score+case when me.side='blue' then 1 else 0 end where id=g.id returning * into g;
 if g.red_score=3 or g.blue_score=3 then
   update public.pvp_ctf_matches set phase='finished',winner=me.side,reason='three captures',ended_at=n,paused_at=null where id=g.id;
   update public.pvp_ctf_flags set state='home',holder=null,x=null,y=null,z=null,journey_at=null,drop_until=null where match_id=g.id;
 end if;
 return mv||jsonb_build_object('capture',true,'match',g.id,'state',public.pvp_ctf_view(v_room,v_pid));
end $$;
revoke all on function public.pvp_ctf_near(text,double precision,double precision,double precision,boolean),public.pvp_ctf_ground(double precision,double precision,double precision),public.pvp_ctf_drop(uuid,text,timestamptz,boolean),public.pvp_ctf_view(text,text),public.pvp_ctf_op(text,text,text,text,uuid,text,double precision,double precision,double precision,boolean,boolean) from public,anon,authenticated;
grant execute on function public.pvp_ctf_near(text,double precision,double precision,double precision,boolean),public.pvp_ctf_ground(double precision,double precision,double precision),public.pvp_ctf_drop(uuid,text,timestamptz,boolean),public.pvp_ctf_view(text,text),public.pvp_ctf_op(text,text,text,text,uuid,text,double precision,double precision,double precision,boolean,boolean) to service_role;
commit;
