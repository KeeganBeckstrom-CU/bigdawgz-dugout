-- =====================================================================
-- Basepaths: game rooms, the Team Lobby (Dec 31, 2026)
-- Players on the same team join a room, all get the same pitches, and see each other's scores.
--   'now'  = everyone plays at the same time, 2 to 12 players. The one who opened it starts it.
--   'week' = a cup: play your one turn any time before it closes. A coach can write in a real prize.
-- Works for any arcade game (the game's key is stored with the room). Home Run Derby is the first.
-- Prizes are XP, sent through the same inbox as homework. Nobody outside the team can see or join.
-- There is no typing between players. The coach's "Head-to-Head" switch turns rooms off too.
-- Everything here is new: no existing table or function is changed.
--
-- HOW TO RUN: Supabase SQL Editor, AFTER basepaths-orgs.sql. Safe to run again.
-- =====================================================================
create table if not exists dg_room (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references dg_orgs(id) on delete cascade,
  game text not null check (game ~ '^[a-z0-9]{2,12}$'),
  kind text not null check (kind in ('now','week')),
  lv int not null default 0 check (lv between 0 and 3),
  turns int not null default 5 check (turns between 1 and 20),
  seed int not null,
  host uuid,                               -- the player who opened it (null: a coach)
  by_id uuid not null,
  by_name text not null default '',
  prize text not null default '',          -- coaches only
  status text not null default 'open' check (status in ('open','live','done')),
  start_at timestamptz,
  ends_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index if not exists dg_room_org_ix on dg_room(org_id, status, created_at desc);
create table if not exists dg_room_seat (
  room uuid not null references dg_room(id) on delete cascade,
  player_id uuid not null,
  score int not null default 0,
  tie int not null default 0,              -- breaks ties: longest homer, in feet
  used int not null default 0,             -- turns taken so far
  done boolean not null default false,
  place int, xp int not null default 0,
  began_at timestamptz, seen_at timestamptz not null default now(),
  primary key (room, player_id)
);
create index if not exists dg_room_seat_p_ix on dg_room_seat(player_id);
alter table dg_room enable row level security;
alter table dg_room_seat enable row level security;
revoke all on dg_room, dg_room_seat from anon, authenticated;
-- no policies: only the functions below (security definer) touch these tables

-- who is calling: their account's role and, for players, their spot on the team
create or replace function dg_room_me(p_tok text, out aid uuid, out aname text, out coach boolean, out pid uuid, out pname text)
language plpgsql security definer set search_path = public as $$
declare a dg_accounts;
begin
  a := dg_me(p_tok);
  if a.status <> 'active' or a.role not in ('player','coach') then raise exception 'players_only'; end if;
  aid := a.id; aname := coalesce(a.name, ''); coach := a.role = 'coach';
  if not coach then
    select p.id, p.name into pid, pname from dg_players p where p.claimed_by = a.id limit 1;
    if pid is null then raise exception 'not_claimed'; end if;
  end if;
end $$;

create or replace function dg_rooms_off() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select (doc->>'duelsOff')::boolean from dg_team limit 1), false);
$$;

-- close a room: places, and XP for everyone who took a turn when at least two did
create or replace function dg_room_finish(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare r dg_room; s record; n int; x int; top int[];
begin
  select * into r from dg_room where id = p_id for update;
  if r.id is null or r.status = 'done' then return; end if;
  update dg_room set status = 'done' where id = r.id;
  select count(*) into n from dg_room_seat where room = r.id and used > 0;
  top := case when r.kind = 'week' then array[100, 60, 40] else array[30, 20, 15] end;
  for s in select player_id, rank() over (order by score desc, tie desc) as pl from dg_room_seat where room = r.id and used > 0 loop
    x := 0;
    if n >= 2 then
      x := case when s.pl <= 3 and s.pl < n then top[s.pl] else 10 end;
      -- quick rooms pay for the first 6 a day, so nobody can farm them
      if r.kind = 'now' and (select count(*) from dg_room_seat o join dg_room q on q.id = o.room
          where o.player_id = s.player_id and o.xp > 0 and q.kind = 'now' and q.created_at > now() - interval '1 day') >= 6 then x := 0; end if;
    end if;
    update dg_room_seat set place = s.pl, xp = x, done = true where room = r.id and player_id = s.player_id;
    if x > 0 then
      insert into dg_inbox(aid, player_id, item) values ('room-' || r.id || '-' || s.player_id, s.player_id,
        jsonb_build_object('kind', 'coins', 'n', x, 't', case when r.kind = 'week' then 'Team Cup: ' else 'Team Lobby: ' end
          || case s.pl when 1 then '1st place' when 2 then '2nd place' when 3 then '3rd place' else 'thanks for playing' end, 'at', current_date))
      on conflict (aid) do nothing;
    end if;
  end loop;
end $$;

-- tidy up this team's rooms
create or replace function dg_room_sweep() returns void
language plpgsql security definer set search_path = public as $$
declare q uuid;
begin
  delete from dg_room where org_id = dg_org() and kind = 'now' and status = 'open' and created_at < now() - interval '15 minutes';
  for q in select id from dg_room where org_id = dg_org() and status <> 'done' and ends_at < now() loop perform dg_room_finish(q); end loop;
  -- a live room is over when everybody is done, or has been gone for a minute and a half
  for q in select r.id from dg_room r where r.org_id = dg_org() and r.kind = 'now' and r.status = 'live' and r.start_at < now()
      and not exists (select 1 from dg_room_seat s where s.room = r.id and not s.done and s.seen_at > now() - interval '90 seconds') loop perform dg_room_finish(q); end loop;
  delete from dg_room where org_id = dg_org() and created_at < now() - interval '90 days';
end $$;

create or replace function dg_room_json(p_id uuid, p_pid uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', r.id, 'game', r.game, 'kind', r.kind, 'lv', r.lv, 'turns', r.turns, 'seed', r.seed, 'prize', r.prize, 'status', r.status,
    'by', r.by_name, 'mine', r.host is not null and r.host = p_pid,
    'start_ms', case when r.start_at is null then null else (extract(epoch from (r.start_at - now())) * 1000)::bigint end,
    'left_ms', greatest(0, (extract(epoch from (r.ends_at - now())) * 1000)::bigint),
    'seats', coalesce((select jsonb_agg(jsonb_build_object('id', s.player_id, 'n', p.name, 'num', p.num, 'me', s.player_id = p_pid,
        'score', s.score, 'tie', s.tie, 'used', s.used, 'done', s.done, 'place', s.place, 'xp', s.xp) order by s.score desc, s.tie desc, p.name)
      from dg_room_seat s join dg_players p on p.id = s.player_id where s.room = r.id), '[]'::jsonb))
  from dg_room r where r.id = p_id;
$$;

-- the lobby: rooms to join, ones I'm in, and how the last few ended
create or replace function dz_room_list(p_tok text, p_game text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare m record;
begin
  select * into m from dg_room_me(p_tok);
  perform dg_room_sweep();
  return jsonb_build_object('off', dg_rooms_off(), 'me', m.pid, 'coach', m.coach,
    'rooms', coalesce((select jsonb_agg(dg_room_json(r.id, m.pid) order by r.kind desc, r.created_at desc) from dg_room r
      where r.org_id = dg_org() and r.game = p_game and r.status <> 'done'), '[]'::jsonb),
    'recent', coalesce((select jsonb_agg(dg_room_json(q.id, m.pid) order by q.created_at desc) from (select r.id, r.created_at from dg_room r
      where r.org_id = dg_org() and r.game = p_game and r.status = 'done' and exists (select 1 from dg_room_seat s where s.room = r.id and s.used > 0)
      order by r.created_at desc limit 5) q), '[]'::jsonb));
end $$;

create or replace function dz_room_make(p_tok text, p_game text, p_kind text, p_lv int, p_turns int, p_prize text default '') returns jsonb
language plpgsql security definer set search_path = public as $$
declare m record; g uuid;
begin
  select * into m from dg_room_me(p_tok);
  if dg_rooms_off() then raise exception 'rooms_off'; end if;
  if p_kind not in ('now','week') then raise exception 'bad_room'; end if;
  if m.coach and p_kind <> 'week' then raise exception 'players_only'; end if;
  perform dg_room_sweep();
  if p_kind = 'week' and exists (select 1 from dg_room where org_id = dg_org() and game = p_game and kind = 'week' and status <> 'done') then raise exception 'cup_open'; end if;
  if (select count(*) from dg_room where org_id = dg_org() and by_id = m.aid and created_at > now() - interval '1 hour') >= 12 then raise exception 'slow_down'; end if;
  if p_kind = 'now' then delete from dg_room where org_id = dg_org() and host = m.pid and status = 'open' and kind = 'now'; end if;
  insert into dg_room(org_id, game, kind, lv, turns, seed, host, by_id, by_name, prize, status, start_at, ends_at)
    values (dg_org(), p_game, p_kind, greatest(0, least(3, coalesce(p_lv, 0))), case when p_turns >= 10 then 10 else 5 end, 1 + floor(random() * 50000)::int,
      m.pid, m.aid, coalesce(m.pname, m.aname), case when m.coach then left(btrim(coalesce(p_prize, '')), 80) else '' end,
      case when p_kind = 'week' then 'live' else 'open' end, case when p_kind = 'week' then now() end,
      now() + case when p_kind = 'week' then interval '7 days' else interval '30 minutes' end)
    returning id into g;
  if m.pid is not null and p_kind = 'now' then insert into dg_room_seat(room, player_id) values (g, m.pid); end if;
  return dg_room_json(g, m.pid);
end $$;

create or replace function dz_room_join(p_tok text, p_id uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare m record; r dg_room;
begin
  select * into m from dg_room_me(p_tok);
  if m.coach then raise exception 'players_only'; end if;
  if dg_rooms_off() then raise exception 'rooms_off'; end if;
  perform dg_room_sweep();
  select * into r from dg_room where id = p_id and org_id = dg_org() for update;
  if r.id is null or r.status = 'done' then raise exception 'gone'; end if;
  if not exists (select 1 from dg_room_seat where room = r.id and player_id = m.pid) then
    if r.kind = 'now' and r.status <> 'open' then raise exception 'started'; end if;
    if r.kind = 'now' and (select count(*) from dg_room_seat where room = r.id) >= 12 then raise exception 'full'; end if;
    insert into dg_room_seat(room, player_id) values (r.id, m.pid);
  end if;
  return dg_room_json(r.id, m.pid);
end $$;

-- the player who opened it starts it for everyone
create or replace function dz_room_start(p_tok text, p_id uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare m record; r dg_room;
begin
  select * into m from dg_room_me(p_tok);
  select * into r from dg_room where id = p_id and org_id = dg_org() for update;
  if r.id is null or r.status = 'done' then raise exception 'gone'; end if;
  if r.host is distinct from m.pid or r.kind <> 'now' then raise exception 'not_yours'; end if;
  if r.status = 'open' then
    if (select count(*) from dg_room_seat where room = r.id) < 2 then raise exception 'need_two'; end if;
    update dg_room set status = 'live', start_at = now() + interval '5 seconds', ends_at = now() + interval '12 minutes' where id = r.id;
    update dg_room_seat set seen_at = now() + interval '5 seconds' where room = r.id;
  end if;
  return dg_room_json(r.id, m.pid);
end $$;

-- each phone reports how it's going and gets everyone else's scores back. Scores only go up, can't pass one per turn, and a finished turn stays finished.
create or replace function dz_room_tick(p_tok text, p_id uuid, p_score int default null, p_tie int default null, p_used int default null, p_done boolean default false) returns jsonb
language plpgsql security definer set search_path = public as $$
declare m record; r dg_room;
begin
  select * into m from dg_room_me(p_tok);
  select * into r from dg_room where id = p_id and org_id = dg_org();
  if r.id is null then raise exception 'gone'; end if;
  if m.pid is not null then
    if r.status = 'live' and p_score is not null and now() >= r.start_at then
      update dg_room_seat set score = greatest(score, least(p_score, r.turns)), tie = greatest(tie, least(coalesce(p_tie, 0), 560)), used = greatest(used, least(coalesce(p_used, 0), r.turns)),
        began_at = coalesce(began_at, now()), done = p_done, seen_at = now() where room = r.id and player_id = m.pid and not done;
    else
      update dg_room_seat set seen_at = greatest(seen_at, now()) where room = r.id and player_id = m.pid;
    end if;
  end if;
  perform dg_room_sweep();
  return dg_room_json(p_id, m.pid);
end $$;

-- leave a room that hasn't started (the one who opened it closes it), or stop early and keep the score so far.
-- A coach can close any room; a cup pays out its prizes when it closes.
create or replace function dz_room_leave(p_tok text, p_id uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare m record; r dg_room;
begin
  select * into m from dg_room_me(p_tok);
  select * into r from dg_room where id = p_id and org_id = dg_org() for update;
  if r.id is null or r.status = 'done' then return jsonb_build_object('ok', true); end if;
  if m.coach then
    if r.status = 'open' then delete from dg_room where id = r.id; else perform dg_room_finish(r.id); end if;
  elsif r.status = 'open' then
    if r.host = m.pid then delete from dg_room where id = r.id; else delete from dg_room_seat where room = r.id and player_id = m.pid; end if;
  else
    delete from dg_room_seat where room = r.id and player_id = m.pid and used = 0;
    update dg_room_seat set done = true where room = r.id and player_id = m.pid;
    perform dg_room_sweep();
  end if;
  return jsonb_build_object('ok', true);
end $$;

revoke execute on function dg_room_me(text), dg_rooms_off(), dg_room_finish(uuid), dg_room_sweep(), dg_room_json(uuid, uuid) from public, anon, authenticated;
grant execute on function dz_room_list(text, text), dz_room_make(text, text, text, int, int, text), dz_room_join(text, uuid), dz_room_start(text, uuid),
  dz_room_tick(text, uuid, int, int, int, boolean), dz_room_leave(text, uuid) to anon, authenticated;

notify pgrst, 'reload schema';
