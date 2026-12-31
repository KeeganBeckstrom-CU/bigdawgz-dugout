-- =====================================================================
-- Basepaths: the new chat, clearing notifications, and joining in one step (Dec 31, 2026)
--   CHAT     replies, emoji reactions, polls, photos (grown-ups only), "Seen by", unread counts,
--            new chats with one person or a group, PDFs / GIFs / videos, editing, and search.
--            A player is only ever in a new chat together with their own parent.
--            Mute one chat, pin messages, sign-up lists, @mentions, send later, voice messages, photos and files
--            of a chat, and a chat for each game that shows up by itself the day before (coaches and parents).
--   BELL     clear one notification or all of them, on every phone. Quiet hours for chat.
--   JOINING  a parent or family member says whose family they are when they ask to join. The coach's
--            alert says it too, and one Approve lets them in and connects them to their player.
--
-- HOW TO RUN: Supabase SQL Editor, AFTER basepaths-announcements.sql. Safe to run again.
-- (Running basepaths-push.sql again undoes part of this: run this after.)
-- PDFs, GIFs, videos and voice messages also need the "chat-files" Edge Function (functions/chat-files/index.ts).
-- Phone alerts for messages sent later need the "push" Edge Function deployed again (functions/push/index.ts).
-- Older app versions keep working: dz_pchat_get/send/del are not changed.
-- =====================================================================

-- ---------- joining ----------
create table if not exists dg_join_notes (
  org_id uuid not null references dg_orgs(id) on delete cascade,
  account_id uuid not null references dg_users(id) on delete cascade,
  kids text not null default '',
  at timestamptz not null default now(),
  primary key (org_id, account_id)
);
alter table dg_join_notes enable row level security;
revoke all on dg_join_notes from public, anon, authenticated;

-- the person asking to join types their player's name. They never see the roster until a coach lets them in.
create or replace function dz_join_note(p_tok text, p_org uuid, p_kids text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare u dg_users; k text := left(btrim(regexp_replace(coalesce(p_kids, ''), '\s+', ' ', 'g')), 80);
begin
  u := dg_user(p_tok);
  if not exists (select 1 from dg_members m where m.org_id = p_org and m.account_id = u.id and m.status = 'pending') then raise exception 'not_asked'; end if;
  insert into dg_join_notes(org_id, account_id, kids) values (p_org, u.id, k)
    on conflict (org_id, account_id) do update set kids = excluded.kids, at = now();
  return jsonb_build_object('ok', true);
end $$;

-- coaches: what each person still waiting said
create or replace function dz_join_notes(p_tok text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare a dg_accounts;
begin
  a := dg_me(p_tok);
  if a.status <> 'active' or a.role <> 'coach' then raise exception 'not_coach'; end if;
  return jsonb_build_object('notes', coalesce((select jsonb_object_agg(n.account_id, n.kids) from dg_join_notes n
    join dg_members m on m.org_id = n.org_id and m.account_id = n.account_id and m.status = 'pending'
    where n.org_id = dg_org()), '{}'::jsonb));
end $$;

-- ---------- chat ----------
alter table dg_pchat add column if not exists reply_to bigint;
alter table dg_pchat add column if not exists poll jsonb;             -- the choices, ["Tacos","Pizza"]
alter table dg_pchat add column if not exists photo boolean not null default false;
create table if not exists dg_pchat_photos (msg_id bigint primary key, img text not null);
create table if not exists dg_pchat_reacts (msg_id bigint not null, account_id uuid not null, emoji text not null, primary key (msg_id, account_id));
create table if not exists dg_pchat_votes (msg_id bigint not null, account_id uuid not null, opt int not null, primary key (msg_id, account_id));
create table if not exists dg_pchat_seen (
  org_id uuid not null references dg_orgs(id) on delete cascade, room text not null, account_id uuid not null,
  last_id bigint not null default 0, primary key (org_id, room, account_id));
alter table dg_pchat_photos enable row level security;
alter table dg_pchat_reacts enable row level security;
alter table dg_pchat_votes enable row level security;
alter table dg_pchat_seen enable row level security;
revoke all on dg_pchat_photos, dg_pchat_reacts, dg_pchat_votes, dg_pchat_seen from public, anon, authenticated;

alter table dg_pchat add column if not exists edited timestamptz;
alter table dg_pchat drop constraint if exists dg_pchat_room_ck;
alter table dg_pchat add constraint dg_pchat_room_ck check (room in ('cp', 'all', 'ann') or room ~ '^g[0-9a-f]{32}$');
create table if not exists dg_pchat_edits (msg_id bigint not null, body text not null, at timestamptz not null default now());   -- what it said before
-- chats people start themselves. key = the room name on a message ('g' + 32 letters and digits)
create table if not exists dg_rooms (
  key text primary key, org_id uuid not null references dg_orgs(id) on delete cascade,
  name text not null default '', direct boolean not null default false, by_id uuid, at timestamptz not null default now());
create table if not exists dg_room_people (
  room text not null references dg_rooms(key) on delete cascade, account_id uuid not null, primary key (room, account_id));
-- a game's own chat: which event, and what the schedule says about it
alter table dg_rooms add column if not exists event_id text;
alter table dg_rooms add column if not exists day date;
alter table dg_rooms add column if not exists ev jsonb;
alter table dg_pchat add column if not exists pinned timestamptz;
alter table dg_pchat add column if not exists list jsonb;            -- sign-up list, [{"t":"Water","n":2}]
alter table dg_pchat add column if not exists tags uuid[];           -- who was @mentioned
create table if not exists dg_pchat_signs (msg_id bigint not null, item int not null, account_id uuid not null, at timestamptz not null default now(), primary key (msg_id, item, account_id));
create table if not exists dg_room_mutes (org_id uuid not null references dg_orgs(id) on delete cascade, room text not null, account_id uuid not null, primary key (org_id, room, account_id));
create table if not exists dg_pchat_later (
  id uuid primary key default gen_random_uuid(), org_id uuid not null references dg_orgs(id) on delete cascade, room text not null, by_id uuid not null,
  body text not null, due timestamptz not null, site text not null default 'live', sent_id bigint, pushed boolean not null default false, at timestamptz not null default now());
create index if not exists dg_pchat_later_ix on dg_pchat_later(due) where sent_id is null or not pushed;
alter table dg_pchat_signs enable row level security;
alter table dg_room_mutes enable row level security;
alter table dg_pchat_later enable row level security;
revoke all on dg_pchat_signs, dg_room_mutes, dg_pchat_later from public, anon, authenticated;
create index if not exists dg_room_people_ix on dg_room_people(account_id);
-- PDFs, GIFs and videos: the file itself is in Storage (private), this says what it is and who can open it
create table if not exists dg_pchat_files (
  id uuid primary key default gen_random_uuid(), org_id uuid not null, room text not null, by_id uuid not null,
  name text not null, type text not null, size bigint not null, path text not null,
  msg_id bigint, gone boolean not null default false, at timestamptz not null default now());
create index if not exists dg_pchat_files_ix on dg_pchat_files(msg_id);
alter table dg_pchat_edits enable row level security;
alter table dg_rooms enable row level security;
alter table dg_room_people enable row level security;
alter table dg_pchat_files enable row level security;
revoke all on dg_pchat_edits, dg_rooms, dg_room_people, dg_pchat_files from public, anon, authenticated;
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('chat-files', 'chat-files', false, 52428800, array['application/pdf','image/gif','video/mp4','video/quicktime','video/webm','audio/mp4','audio/webm'])
  on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- how a person is named in chat: "Pat Smith (Jake)", "Sam (Coach)"
create or replace function dg_chat_name(p_id uuid, p_name text, p_role text) returns text
language plpgsql stable security definer set search_path = public as $$
declare k text;
begin
  if p_role = 'coach' then return coalesce(nullif(p_name, ''), 'Coach') || ' (Coach)'; end if;
  if p_role = 'player' then return coalesce(nullif(p_name, ''), 'A player') || ' (Player)'; end if;
  select string_agg(split_part(p.name, ' ', 1), ' & ' order by p.name) into k
    from dg_links l join dg_players p on p.id = l.player_id where l.parent_id = p_id and l.org_id = dg_org() and l.status = 'active';
  return coalesce(nullif(p_name, ''), 'A parent') || coalesce(' (' || k || ')', '');
end $$;

-- a player's parents on this team
create or replace function dg_chat_parents(p_who uuid) returns uuid[]
language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(distinct l.parent_id), '{}') from dg_players p
    join dg_links l on l.player_id = p.id and l.org_id = p.org_id and l.status = 'active'
    join dg_members m on m.org_id = p.org_id and m.account_id = l.parent_id and m.status = 'active'
    where p.org_id = dg_org() and p.claimed_by = p_who and l.parent_id <> p_who;
$$;

-- who is in a chat right now. In a chat someone started, a player counts only while a parent of theirs is in it too.
create or replace function dg_chat_people(p_room text) returns uuid[]
language plpgsql stable security definer set search_path = public as $$
declare o uuid[];
begin
  if p_room in ('ann', 'cp', 'all') then
    select array_agg(m.account_id) into o from dg_members m where m.org_id = dg_org() and m.status = 'active'
      and m.role = any(case when p_room = 'cp' then array['coach','parent'] else array['coach','parent','player'] end);
  elsif exists (select 1 from dg_rooms where key = p_room and org_id = dg_org() and event_id is not null) then
    select array_agg(m.account_id) into o from dg_members m where m.org_id = dg_org() and m.status = 'active' and m.role in ('coach', 'parent');
  else
    select array_agg(m.account_id) into o from dg_room_people x join dg_rooms r on r.key = x.room and r.org_id = dg_org()
      join dg_members m on m.org_id = r.org_id and m.account_id = x.account_id and m.status = 'active' and m.role in ('coach','parent','player')
      where x.room = p_room and (m.role <> 'player' or exists (select 1 from dg_room_people y where y.room = p_room and y.account_id = any(dg_chat_parents(m.account_id))));
  end if;
  return coalesce(o, '{}');
end $$;

-- may this person use this chat? (as in basepaths-announcements.sql, plus the chats people start)
create or replace function dg_chat_me(p_tok text, p_room text, out a dg_accounts, out nm text)
language plpgsql security definer set search_path = public as $$
begin
  if p_room is null or (p_room not in ('cp', 'all', 'ann') and p_room !~ '^g[0-9a-f]{32}$') then raise exception 'bad_room'; end if;
  a := dg_me(p_tok);
  if a.status <> 'active' or a.role not in ('coach', 'parent', 'player') then raise exception 'parents_only'; end if;
  if p_room = 'cp' and a.role = 'player' then raise exception 'parents_only'; end if;
  if p_room like 'g%' and not a.id = any(dg_chat_people(p_room)) then raise exception 'not_in_chat'; end if;
  nm := dg_chat_name(a.id, a.name, a.role);
end $$;
revoke execute on function dg_chat_name(uuid, text, text), dg_chat_parents(uuid), dg_chat_people(text), dg_chat_me(text, text) from public, anon, authenticated;

-- a report shows what an edited message said first
create or replace function dg_pchat_report_was() returns trigger language plpgsql security definer set search_path = public as $$
declare w text;
begin
  select string_agg(body, ' / ' order by at) into w from dg_pchat_edits where msg_id = new.msg_id;
  if w is not null then new.msg_body := new.msg_body || E'\nBefore editing: ' || w; end if;
  return new;
end $$;
drop trigger if exists dg_pchat_report_was_t on dg_pchat_reports;
create trigger dg_pchat_report_was_t before insert on dg_pchat_reports for each row execute function dg_pchat_report_was();
revoke execute on function dg_pchat_report_was() from public, anon, authenticated;

-- a deleted message takes its photo, file, reactions and votes with it
create or replace function dg_pchat_gone() returns trigger language plpgsql security definer set search_path = public as $$
begin
  delete from dg_pchat_photos where msg_id = old.id;
  delete from dg_pchat_reacts where msg_id = old.id;
  delete from dg_pchat_votes where msg_id = old.id;
  delete from dg_pchat_edits where msg_id = old.id;
  delete from dg_pchat_signs where msg_id = old.id;
  update dg_pchat_files set gone = true where msg_id = old.id;   -- nobody can open it from now on; chat-files removes the file itself
  return old;
end $$;
drop trigger if exists dg_pchat_gone_t on dg_pchat;
create trigger dg_pchat_gone_t after delete on dg_pchat for each row execute function dg_pchat_gone();
revoke execute on function dg_pchat_gone() from public, anon, authenticated;

-- the first time someone uses the new chat, everything already there counts as read
create or replace function dg_chat_seen0(p_who uuid, p_room text) returns bigint
language plpgsql security definer set search_path = public as $$
declare n bigint;
begin
  insert into dg_pchat_seen(org_id, room, account_id, last_id)
    values (dg_org(), p_room, p_who, coalesce((select max(id) from dg_pchat where org_id = dg_org() and room = p_room), 0))
    on conflict do nothing;
  select last_id into n from dg_pchat_seen where org_id = dg_org() and room = p_room and account_id = p_who;
  return n;
end $$;
revoke execute on function dg_chat_seen0(uuid, text) from public, anon, authenticated;

-- a chat for each game or tournament day: made the day before, follows the schedule if it moves, off the list two days after
create or replace function dg_game_rooms() returns void
language plpgsql security definer set search_path = public as $$
declare d date := (now() at time zone 'America/Detroit')::date; o uuid := dg_org(); L jsonb; x jsonb; k text;
begin
  select doc->'sched' into L from dg_team_all where org_id = o limit 1;
  if jsonb_typeof(L) is distinct from 'array' then return; end if;
  for x in select v from jsonb_array_elements(L) v where jsonb_typeof(v) = 'object' and coalesce(v->>'id', '') <> '' and v->>'d' in (d::text, (d + 1)::text)
      and (v->>'e' in ('🏟️', '🏆') or v->>'t' ~* '^(game|tournament)\M') limit 6 loop
    k := 'g' || md5(o::text || ':' || (x->>'id'));
    insert into dg_rooms(key, org_id, name, event_id, day, ev) values (k, o, left(coalesce(nullif(x->>'t', ''), 'Game'), 60), x->>'id', (x->>'d')::date, '{}'::jsonb) on conflict (key) do nothing;
    if found then insert into dg_pchat_seen(org_id, room, account_id, last_id) select o, k, a, 0 from unnest(dg_chat_people(k)) a on conflict do nothing; end if;
  end loop;
  update dg_rooms r set name = left(coalesce(nullif(v.v->>'t', ''), 'Game'), 60), day = (v.v->>'d')::date,
      ev = jsonb_build_object('d', v.v->>'d', 't', left(v.v->>'t', 80), 'time', left(coalesce(v.v->>'time', ''), 20), 'at', left(coalesce(v.v->>'at', ''), 120), 'addr', left(coalesce(v.v->>'addr', ''), 160))
    from jsonb_array_elements(L) v(v) where r.org_id = o and r.event_id is not null and r.day >= d - 2 and r.event_id = v.v->>'id' and v.v->>'d' ~ '^\d{4}-\d\d-\d\d$'
      and (r.ev ? 'off' or (r.day::text, r.name, r.ev->>'time', r.ev->>'at', r.ev->>'addr') is distinct from (v.v->>'d', left(coalesce(nullif(v.v->>'t', ''), 'Game'), 60), left(coalesce(v.v->>'time', ''), 20), left(coalesce(v.v->>'at', ''), 120), left(coalesce(v.v->>'addr', ''), 160)));
  update dg_rooms r set ev = r.ev || '{"off":true}' where r.org_id = o and r.event_id is not null and r.day >= d and not coalesce((r.ev->>'off')::boolean, false)
    and not exists (select 1 from jsonb_array_elements(L) v where v->>'id' = r.event_id);
end $$;
revoke execute on function dg_game_rooms() from public, anon, authenticated;

-- the chats a person is in. p_all: old game chats too (for search)
create or replace function dg_chat_rooms(p_who uuid, p_role text, p_all boolean default false) returns text[]
language sql stable security definer set search_path = public as $$
  select case when p_role = 'player' then array['ann','all'] else array['ann','cp','all'] end || coalesce((
    select array_agg(r.key) from dg_rooms r join dg_room_people x on x.room = r.key and x.account_id = p_who
    where r.org_id = dg_org() and p_who = any(dg_chat_people(r.key))), '{}')
    || case when p_role = 'player' then '{}'::text[] else coalesce((select array_agg(r.key) from dg_rooms r where r.org_id = dg_org() and r.event_id is not null
      and (p_all or r.day between (now() at time zone 'America/Detroit')::date - 2 and (now() at time zone 'America/Detroit')::date + 1)
      and (not coalesce((r.ev->>'off')::boolean, false) or exists (select 1 from dg_pchat p where p.room = r.key))), '{}') end;
$$;
-- a started chat: its name, who's in it, and whether I can rename it or take people out
create or replace function dg_room_info(g dg_rooms, p_me uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('name', g.name, 'direct', g.direct, 'ev', case when g.event_id is null then null else g.ev end,
    'out', case when g.event_id is null then null else (select coalesce(jsonb_agg(split_part(p.name, ' ', 1) order by p.name), '[]'::jsonb) from dg_rsvp v join dg_players p on p.id = v.player_id where v.org_id = g.org_id and v.event_id = g.event_id) end,
    'own', not g.direct and g.event_id is null and (g.by_id = p_me or (select role from dg_members where org_id = g.org_id and account_id = p_me) = 'coach'
           or (not g.by_id = any(dg_chat_people(g.key)) and (select role from dg_members where org_id = g.org_id and account_id = p_me) <> 'player')),
    'who', (select jsonb_agg(jsonb_build_object('u', left(md5(m.account_id::text), 10), 'n', dg_chat_name(m.account_id, u.name, m.role), 'r', m.role, 'me', m.account_id = p_me) order by m.role = 'player', u.name)
            from dg_members m join dg_users u on u.id = m.account_id where m.org_id = g.org_id and m.account_id = any(dg_chat_people(g.key))));
$$;
drop function if exists dg_chat_rooms(uuid, text);
revoke execute on function dg_chat_rooms(uuid, text, boolean), dg_room_info(dg_rooms, uuid) from public, anon, authenticated;

-- grown-ups: everyone they can start a chat with. 'par' = that player's parents, who come along.
create or replace function dz_chat2_people(p_tok text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare a dg_accounts;
begin
  a := dg_me(p_tok);
  if a.status <> 'active' or a.role not in ('coach', 'parent') then raise exception 'grownups_only'; end if;
  return jsonb_build_object('people', coalesce((select jsonb_agg(jsonb_build_object('u', left(md5(m.account_id::text), 10), 'n', dg_chat_name(m.account_id, u.name, m.role), 'r', m.role,
      'par', case when m.role = 'player' then (select coalesce(jsonb_agg(left(md5(q::text), 10)), '[]'::jsonb) from unnest(dg_chat_parents(m.account_id)) q) end) order by m.role, u.name)
    from dg_members m join dg_users u on u.id = m.account_id
    where m.org_id = dg_org() and m.status = 'active' and m.role in ('coach', 'parent', 'player') and m.account_id <> a.id), '[]'::jsonb));
end $$;

-- put people in a chat. Every player brings all their parents; a player with none on the app can't be added.
create or replace function dg_room_put(p_room text, p_who jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare w uuid[]; k uuid; pr uuid[]; mx bigint;
begin
  if jsonb_typeof(p_who) <> 'array' then raise exception 'nobody'; end if;
  select coalesce(array_agg(m.account_id), '{}') into w from dg_members m where m.org_id = dg_org() and m.status = 'active' and m.role in ('coach', 'parent', 'player')
    and left(md5(m.account_id::text), 10) in (select jsonb_array_elements_text(p_who));
  for k in select m.account_id from dg_members m where m.org_id = dg_org() and m.role = 'player' and m.account_id = any(w) loop
    pr := dg_chat_parents(k);
    if coalesce(array_length(pr, 1), 0) = 0 then raise exception 'needs_parent'; end if;
    w := w || pr;
  end loop;
  select coalesce(max(id), 0) into mx from dg_pchat where room = p_room;
  insert into dg_room_people(room, account_id) select p_room, x from (select distinct unnest(w) x) z on conflict do nothing;
  insert into dg_pchat_seen(org_id, room, account_id, last_id) select dg_org(), p_room, x, mx from (select distinct unnest(w) x) z on conflict do nothing;
  if (select count(*) from dg_room_people where room = p_room) > 60 then raise exception 'too_many'; end if;
end $$;
revoke execute on function dg_room_put(text, jsonb) from public, anon, authenticated;

create or replace function dz_chat2_new(p_tok text, p_who jsonb, p_name text default '') returns jsonb
language plpgsql security definer set search_path = public as $$
declare a dg_accounts; k text := 'g' || replace(gen_random_uuid()::text, '-', ''); n int; o text; t text := left(btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g')), 40); why text;
begin
  a := dg_me(p_tok);
  if a.status <> 'active' or a.role not in ('coach', 'parent') then raise exception 'grownups_only'; end if;
  if exists (select 1 from dg_pchat_mutes where org_id = dg_org() and account_id = a.id and until > now()) then raise exception 'muted'; end if;
  why := dg_chat_block(t, a.role); if why is not null then raise exception '%', why; end if;
  select count(*) into n from dg_rooms where by_id = a.id and at > now() - interval '1 day';
  if n >= 20 then raise exception 'slow_down'; end if;
  insert into dg_rooms(key, org_id, name, by_id) values (k, dg_org(), t, a.id);
  perform dg_room_put(k, coalesce(p_who, '[]'::jsonb) || to_jsonb(left(md5(a.id::text), 10)));
  select count(*) into n from dg_room_people where room = k;
  if n < 2 then raise exception 'nobody'; end if;
  if n = 2 and t = '' then   -- one other person: the chat they already have, if there is one
    select r.key into o from dg_rooms r where r.org_id = dg_org() and r.direct and r.key <> k
      and not exists (select 1 from dg_room_people x where x.room = k and not exists (select 1 from dg_room_people y where y.room = r.key and y.account_id = x.account_id)) limit 1;
    if o is not null then
      delete from dg_pchat_seen where room = k; delete from dg_rooms where key = k;
      return jsonb_build_object('room', o);
    end if;
    update dg_rooms set direct = true where key = k;
  end if;
  return jsonb_build_object('room', k);
end $$;

-- change a chat someone started: name, add, remove, leave
create or replace function dz_chat2_room_set(p_tok text, p_room text, p_do text, p_name text default '', p_who jsonb default '[]'::jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare m record; g dg_rooms; t text := left(btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g')), 40); why text; w uuid; own boolean;
begin
  select * into m from dg_chat_me(p_tok, p_room);
  select * into g from dg_rooms where key = p_room and org_id = dg_org();
  if g.key is null then raise exception 'bad_room'; end if;
  if (m.a).role = 'player' then raise exception 'grownups_only'; end if;
  if g.event_id is not null then raise exception 'game_chat'; end if;
  if g.direct and p_do <> 'leave' then raise exception 'direct_chat'; end if;   -- what two people said stays between them: start a new group instead
  own := (dg_room_info(g, (m.a).id)->>'own')::boolean;
  if p_do = 'name' then
    if not own then raise exception 'not_yours'; end if;
    why := dg_chat_block(t, (m.a).role); if why is not null then raise exception '%', why; end if;
    update dg_rooms set name = t where key = p_room;
  elsif p_do = 'add' then
    perform dg_room_put(p_room, p_who);
  elsif p_do in ('remove', 'leave') then
    if p_do = 'leave' then w := (m.a).id;
    else
      if not own then raise exception 'not_yours'; end if;
      select x.account_id into w from dg_room_people x where x.room = p_room and left(md5(x.account_id::text), 10) = p_who->>0;
    end if;
    -- the last parent of a player who is in here can't go first
    if exists (select 1 from dg_room_people x join dg_members k on k.org_id = g.org_id and k.account_id = x.account_id and k.role = 'player'
               where x.room = p_room and x.account_id <> w and w = any(dg_chat_parents(x.account_id))
                 and not exists (select 1 from dg_room_people y where y.room = p_room and y.account_id <> w and y.account_id = any(dg_chat_parents(x.account_id)))) then raise exception 'kid_here'; end if;
    delete from dg_room_people where room = p_room and account_id = w;
    delete from dg_pchat_seen where room = p_room and account_id = w;
    if not exists (select 1 from dg_room_people where room = p_room) then
      delete from dg_pchat where room = p_room and org_id = dg_org(); delete from dg_rooms where key = p_room;
    end if;
  else raise exception 'bad_action'; end if;
  return jsonb_build_object('ok', true);
end $$;

-- the Messages list: each chat I'm in, its last message and how many are new
create or replace function dz_chat2_rooms(p_tok text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare a dg_accounts; r text; s bigint; x dg_pchat; o jsonb := '[]'::jsonb; g dg_rooms;
begin
  a := dg_me(p_tok);
  if a.status <> 'active' or a.role not in ('coach', 'parent', 'player') then raise exception 'parents_only'; end if;
  perform dg_game_rooms();
  perform dg_chat_due();
  foreach r in array dg_chat_rooms(a.id, a.role) loop
    s := dg_chat_seen0(a.id, r);
    x := null;
    select * into x from dg_pchat where org_id = dg_org() and room = r order by id desc limit 1;
    g := null;
    select * into g from dg_rooms where key = r;
    o := o || jsonb_build_object('room', r, 'by', x.name, 'mine', x.by_id = a.id, 'at', x.at, 'body', left(x.body, 120), 'photo', x.photo, 'poll', x.poll is not null, 'file', x.id is not null and exists (select 1 from dg_pchat_files f where f.msg_id = x.id),
      'info', case when g.key is null then null else dg_room_info(g, a.id) end, 'made', g.at, 'quiet', exists (select 1 from dg_room_mutes q where q.org_id = dg_org() and q.room = r and q.account_id = a.id),
      'new', (select count(*) from dg_pchat p where p.org_id = dg_org() and p.room = r and p.id > s and p.by_id <> a.id),
      'people', coalesce(array_length(dg_chat_people(r), 1), 0));
  end loop;
  return jsonb_build_object('rooms', o);
end $$;

-- one chat. Same as dz_pchat_get, plus replies, reactions, polls, photos and who's seen what. Reading it marks it read.
-- p_around (from search): the messages around that one instead of the newest.
drop function if exists dz_chat2_get(text, bigint, text);
create or replace function dz_chat2_get(p_tok text, p_after bigint default 0, p_room text default 'cp', p_around bigint default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare m record; me uuid; rp int := 0; mu timestamptz; ppl uuid[]; mx bigint; g dg_rooms; lo bigint := coalesce(p_after, 0); hi bigint;
begin
  select * into m from dg_chat_me(p_tok, p_room);
  me := (m.a).id;
  perform dg_chat_due();
  if (m.a).role = 'coach' then select count(distinct msg_id) into rp from dg_pchat_reports where org_id = dg_org(); end if;
  select until into mu from dg_pchat_mutes where org_id = dg_org() and account_id = me and until > now();
  ppl := dg_chat_people(p_room);
  select * into g from dg_rooms where key = p_room;
  if p_around is not null then
    select coalesce(min(id), 1) - 1 into lo from (select id from dg_pchat where org_id = dg_org() and room = p_room and id <= p_around order by id desc limit 60) z;
    select max(id) into hi from (select id from dg_pchat where org_id = dg_org() and room = p_room and id >= p_around order by id limit 100) z;
  end if;
  select coalesce(max(id), 0) into mx from dg_pchat where org_id = dg_org() and room = p_room;
  insert into dg_pchat_seen(org_id, room, account_id, last_id) values (dg_org(), p_room, me, mx)
    on conflict (org_id, room, account_id) do update set last_id = greatest(dg_pchat_seen.last_id, excluded.last_id)
    where dg_pchat_seen.last_id < excluded.last_id;
  return jsonb_build_object('me', jsonb_build_object('id', me, 'name', m.nm, 'coach', (m.a).role = 'coach', 'role', (m.a).role, 'muted', mu),
    'reports', rp, 'safety', 1, 'people', coalesce(array_length(ppl, 1), 0), 'info', case when g.key is null then null else dg_room_info(g, me) end, 'more', hi is not null and hi < mx,
    'quiet', exists (select 1 from dg_room_mutes q where q.org_id = dg_org() and q.room = p_room and q.account_id = me),
    'pins', (select jsonb_agg(jsonb_build_object('id', q.id, 'by', q.name, 'u', left(md5(q.by_id::text), 10), 'body', left(q.body, 160)) order by q.pinned desc) from dg_pchat q where q.org_id = dg_org() and q.room = p_room and q.pinned is not null),
    'later', (select count(*) from dg_pchat_later l where l.org_id = dg_org() and l.room = p_room and l.by_id = me and l.sent_id is null),
    'msgs', coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'by', x.name, 'u', left(md5(x.by_id::text), 10), 'mine', x.by_id = me, 'body', x.body, 'at', x.at,
        'pin', x.pinned is not null, 'tagme', me = any(x.tags),
        'tags', (select jsonb_agg(u.name) from dg_users u where u.id = any(x.tags)),
        'list', case when x.list is null then null else (select jsonb_agg(jsonb_build_object('t', i.v->>'t', 'n', (i.v->>'n')::int,
            'me', exists (select 1 from dg_pchat_signs sg where sg.msg_id = x.id and sg.item = i.o - 1 and sg.account_id = me),
            'who', (select coalesce(jsonb_agg(coalesce(nullif(u.name, ''), 'Someone') order by sg.at), '[]'::jsonb) from dg_pchat_signs sg join dg_users u on u.id = sg.account_id where sg.msg_id = x.id and sg.item = i.o - 1)) order by i.o)
          from jsonb_array_elements(x.list) with ordinality i(v, o)) end,
        'photo', x.photo, 'edited', x.edited is not null,
        'file', (select jsonb_build_object('n', f.name, 't', f.type, 's', f.size) from dg_pchat_files f where f.msg_id = x.id),
        're', case when x.reply_to is null then null else coalesce((select jsonb_build_object('id', q.id, 'by', q.name, 'u', left(md5(q.by_id::text), 10), 'body', case when q.photo and q.body = '' then 'Photo' else left(q.body, 120) end) from dg_pchat q where q.id = x.reply_to and q.org_id = dg_org() and q.room = p_room), '{}'::jsonb) end,
        'reacts', (select jsonb_agg(jsonb_build_object('e', e.emoji, 'n', e.n, 'me', e.mine) order by e.n desc, e.emoji) from (select emoji, count(*) n, bool_or(account_id = me) mine from dg_pchat_reacts where msg_id = x.id group by emoji) e),
        'poll', case when x.poll is null then null else jsonb_build_object('o', x.poll, 'n', (select jsonb_agg((select count(*) from dg_pchat_votes v where v.msg_id = x.id and v.opt = i.i) order by i.i) from generate_series(0, jsonb_array_length(x.poll) - 1) i(i)), 'me', (select opt from dg_pchat_votes v where v.msg_id = x.id and v.account_id = me)) end,
        'seen', case when x.by_id = me then (select count(*) from dg_pchat_seen s
                 where s.org_id = dg_org() and s.room = p_room and s.account_id <> me and s.account_id = any(ppl) and s.last_id >= x.id) end) order by x.id)
      from (select * from dg_pchat where org_id = dg_org() and room = p_room and id > lo and (hi is null or id <= hi) order by id desc limit 200) x), '[]'::jsonb));
end $$;

drop function if exists dz_chat2_send(text, text, text, bigint, jsonb, text);
drop function if exists dz_chat2_send(text, text, text, bigint, jsonb, text, uuid);
create or replace function dz_chat2_send(p_tok text, p_room text, p_body text default '', p_reply bigint default null, p_poll jsonb default null, p_photo text default null, p_file uuid default null, p_list jsonb default null, p_tags jsonb default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare m record; b text := btrim(coalesce(p_body, '')); n int; why text; o jsonb; t text; i bigint; f dg_pchat_files; ls jsonb; tg uuid[];
begin
  select * into m from dg_chat_me(p_tok, p_room);
  if p_room = 'ann' and (m.a).role <> 'coach' then raise exception 'coach_only'; end if;
  if (p_poll is not null or p_photo is not null or p_file is not null or p_list is not null) and (m.a).role = 'player' then raise exception 'grownups_only'; end if;
  if p_file is not null then
    select * into f from dg_pchat_files where id = p_file and by_id = (m.a).id and org_id = dg_org() and room = p_room and msg_id is null and not gone;
    if f.id is null or not exists (select 1 from storage.objects where bucket_id = 'chat-files' and name = f.path) then raise exception 'bad_file'; end if;
  end if;
  if b = '' and p_photo is null and p_file is null then raise exception 'empty'; end if;
  if length(b) > 1000 then raise exception 'too_long'; end if;
  if exists (select 1 from dg_pchat_mutes where org_id = dg_org() and account_id = (m.a).id and until > now()) then raise exception 'muted'; end if;
  if p_poll is not null then
    if jsonb_typeof(p_poll) <> 'array' or jsonb_array_length(p_poll) not between 2 and 6 then raise exception 'bad_poll'; end if;
    select jsonb_agg(left(btrim(v), 60)) into o from jsonb_array_elements_text(p_poll) v where btrim(coalesce(v, '')) <> '';
    if o is null or jsonb_array_length(o) < 2 then raise exception 'bad_poll'; end if;
  end if;
  if p_photo is not null and (p_photo !~ '^data:image/(jpeg|webp);base64,[A-Za-z0-9+/=]+$' or length(p_photo) > 400000) then raise exception 'bad_photo'; end if;
  if p_list is not null then
    if jsonb_typeof(p_list) <> 'array' or jsonb_array_length(p_list) not between 1 and 20 then raise exception 'bad_list'; end if;
    select jsonb_agg(jsonb_build_object('t', left(btrim(v->>'t'), 60), 'n', case when v->>'n' ~ '^\d{1,2}$' then greatest(1, least(30, (v->>'n')::int)) else 1 end)) into ls from jsonb_array_elements(p_list) v where btrim(coalesce(v->>'t', '')) <> '';
    if ls is null then raise exception 'bad_list'; end if;
  end if;
  if jsonb_typeof(p_tags) = 'array' then   -- only people who are in this chat
    select array_agg(q) into tg from unnest(dg_chat_people(p_room)) q where q <> (m.a).id and left(md5(q::text), 10) in (select jsonb_array_elements_text(p_tags));
  end if;
  t := b || ' ' || coalesce((select string_agg(v->>'t', ' ') from jsonb_array_elements(ls) v), '') || ' ' || coalesce((select string_agg(v, ' ') from jsonb_array_elements_text(o) v), '');
  why := dg_chat_block(t, (m.a).role);
  if why is not null then raise exception '%', why; end if;
  if p_reply is not null and not exists (select 1 from dg_pchat where id = p_reply and org_id = dg_org() and room = p_room) then p_reply := null; end if;
  select count(*) into n from dg_pchat where by_id = (m.a).id and at > now() - interval '1 minute';
  if n >= 20 then raise exception 'slow_down'; end if;
  if p_photo is not null then
    select count(*) into n from dg_pchat where by_id = (m.a).id and photo and at > now() - interval '1 day';
    if n >= 30 then raise exception 'slow_down'; end if;
  end if;
  -- older app versions and the phone alert show the words only, so a photo with none says so
  insert into dg_pchat(org_id, by_id, name, body, room, reply_to, poll, photo, list, tags)
    values (dg_org(), (m.a).id, m.nm, case when b <> '' then b when f.id is null then 'Sent a photo' when f.type = 'application/pdf' then 'Sent a PDF: ' || f.name when f.type = 'image/gif' then 'Sent a GIF' when f.type like 'audio/%' then 'Sent a voice message' else 'Sent a video' end, p_room, p_reply, o, p_photo is not null, ls, tg) returning id into i;
  if p_photo is not null then insert into dg_pchat_photos(msg_id, img) values (i, p_photo); end if;
  if f.id is not null then update dg_pchat_files set msg_id = i where id = f.id; end if;
  return jsonb_build_object('ok', true, 'id', i);
end $$;

-- change your own words for a day after sending. Everyone sees "Edited". Polls can't change once people vote on them.
create or replace function dz_chat2_edit(p_tok text, p_room text, p_id bigint, p_body text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare m record; b text := btrim(coalesce(p_body, '')); why text; x dg_pchat;
begin
  select * into m from dg_chat_me(p_tok, p_room);
  select * into x from dg_pchat where id = p_id and org_id = dg_org() and room = p_room and by_id = (m.a).id for update;
  if x.id is null then raise exception 'gone'; end if;
  if x.poll is not null or x.list is not null or x.at < now() - interval '1 day' then raise exception 'too_late'; end if;
  if b = '' then raise exception 'empty'; end if;
  if length(b) > 1000 then raise exception 'too_long'; end if;
  if exists (select 1 from dg_pchat_mutes where org_id = dg_org() and account_id = (m.a).id and until > now()) then raise exception 'muted'; end if;
  why := dg_chat_block(b, (m.a).role); if why is not null then raise exception '%', why; end if;
  if b <> x.body then
    if (select count(*) from dg_pchat_edits where msg_id = x.id) >= 20 then raise exception 'slow_down'; end if;
    insert into dg_pchat_edits(msg_id, body) values (x.id, x.body);
    update dg_pchat set body = b, edited = now() where id = x.id;
  end if;
  return jsonb_build_object('ok', true);
end $$;

-- look for words in every chat this person is in
create or replace function dz_chat2_search(p_tok text, p_q text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare a dg_accounts; q text := btrim(coalesce(p_q, '')); rooms text[];
begin
  a := dg_me(p_tok);
  if a.status <> 'active' or a.role not in ('coach', 'parent', 'player') then raise exception 'parents_only'; end if;
  if length(q) < 2 then return jsonb_build_object('hits', '[]'::jsonb); end if;
  q := '%' || replace(replace(replace(left(q, 80), '\', '\\'), '%', '\%'), '_', '\_') || '%';
  rooms := dg_chat_rooms(a.id, a.role, true);
  return jsonb_build_object('hits', coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'room', x.room, 'by', x.name, 'u', left(md5(x.by_id::text), 10), 'mine', x.by_id = a.id, 'body', x.body, 'at', x.at, 'file', x.fn) order by x.id desc)
    from (select p.*, f.name fn from dg_pchat p left join dg_pchat_files f on f.msg_id = p.id
          where p.org_id = dg_org() and p.room = any(rooms) and (p.body ilike q or p.name ilike q or f.name ilike q or p.poll::text ilike q or exists (select 1 from jsonb_array_elements(p.list) v where v->>'t' ilike q)) order by p.id desc limit 50) x), '[]'::jsonb));
end $$;

-- phone alerts for one chat, on or off, for me. It still counts what's new.
create or replace function dz_chat2_mute(p_tok text, p_room text, p_on boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
declare m record;
begin
  select * into m from dg_chat_me(p_tok, p_room);
  if p_room = 'ann' then raise exception 'bad_room'; end if;
  if p_on then insert into dg_room_mutes(org_id, room, account_id) values (dg_org(), p_room, (m.a).id) on conflict do nothing;
  else delete from dg_room_mutes where org_id = dg_org() and room = p_room and account_id = (m.a).id; end if;
  return jsonb_build_object('ok', true);
end $$;

-- keep a message at the top: coaches anywhere, and any grown-up in a chat people started or a game chat. Five at most.
create or replace function dz_chat2_pin(p_tok text, p_room text, p_id bigint, p_on boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
declare m record;
begin
  select * into m from dg_chat_me(p_tok, p_room);
  if (m.a).role = 'player' then raise exception 'grownups_only'; end if;
  if (m.a).role <> 'coach' and p_room in ('ann', 'cp', 'all') then raise exception 'coach_pins'; end if;
  if p_on and (select count(*) from dg_pchat where org_id = dg_org() and room = p_room and pinned is not null and id <> p_id) >= 5 then raise exception 'pins_full'; end if;
  update dg_pchat set pinned = case when p_on then now() end where id = p_id and org_id = dg_org() and room = p_room;
  if not found then raise exception 'gone'; end if;
  return jsonb_build_object('ok', true);
end $$;

-- take a spot on a sign-up list, or give it back
create or replace function dz_chat2_sign(p_tok text, p_room text, p_id bigint, p_item int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare m record; k jsonb;
begin
  select * into m from dg_chat_me(p_tok, p_room);
  select list into k from dg_pchat where id = p_id and org_id = dg_org() and room = p_room for update;   -- two people can't take the last spot
  if k is null then raise exception 'gone'; end if;
  if p_item is null or p_item < 0 or p_item >= jsonb_array_length(k) then raise exception 'bad_list'; end if;
  delete from dg_pchat_signs where msg_id = p_id and item = p_item and account_id = (m.a).id;
  if not found then
    if (select count(*) from dg_pchat_signs where msg_id = p_id and item = p_item) >= (k->p_item->>'n')::int then raise exception 'spot_taken'; end if;
    insert into dg_pchat_signs(msg_id, item, account_id) values (p_id, p_item, (m.a).id);
  end if;
  return jsonb_build_object('ok', true);
end $$;

-- who's in this chat (for @mentions)
create or replace function dz_chat2_who(p_tok text, p_room text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare m record;
begin
  select * into m from dg_chat_me(p_tok, p_room);
  return jsonb_build_object('who', coalesce((select jsonb_agg(jsonb_build_object('u', left(md5(g.account_id::text), 10), 'n', dg_chat_name(g.account_id, u.name, g.role), 'r', g.role) order by u.name)
    from dg_members g join dg_users u on u.id = g.account_id where g.org_id = dg_org() and g.account_id = any(dg_chat_people(p_room)) and g.account_id <> (m.a).id), '[]'::jsonb));
end $$;

-- every photo and file in a chat, newest first
create or replace function dz_chat2_media(p_tok text, p_room text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare m record;
begin
  select * into m from dg_chat_me(p_tok, p_room);
  return jsonb_build_object('items', coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'by', x.name, 'u', left(md5(x.by_id::text), 10), 'mine', x.by_id = (m.a).id, 'at', x.at, 'photo', x.photo,
      'file', case when x.fn is null then null else jsonb_build_object('n', x.fn, 't', x.ft, 's', x.fs) end) order by x.id desc)
    from (select p.*, f.name fn, f.type ft, f.size fs from dg_pchat p left join dg_pchat_files f on f.msg_id = p.id
          where p.org_id = dg_org() and p.room = p_room and (p.photo or f.id is not null) order by p.id desc limit 120) x), '[]'::jsonb));
end $$;

-- ---------- send later ----------
create or replace function dz_chat2_later(p_tok text, p_room text, p_do text, p_body text default '', p_at timestamptz default null, p_id uuid default null, p_site text default 'live') returns jsonb
language plpgsql security definer set search_path = public as $$
declare m record; b text := btrim(coalesce(p_body, '')); why text;
begin
  select * into m from dg_chat_me(p_tok, p_room);
  if (m.a).role = 'player' then raise exception 'grownups_only'; end if;
  if p_do = 'add' then
    if p_room = 'ann' and (m.a).role <> 'coach' then raise exception 'coach_only'; end if;
    if exists (select 1 from dg_pchat_mutes where org_id = dg_org() and account_id = (m.a).id and until > now()) then raise exception 'muted'; end if;
    if b = '' then raise exception 'empty'; end if;
    if length(b) > 1000 then raise exception 'too_long'; end if;
    if p_at is null or p_at < now() - interval '1 minute' or p_at > now() + interval '60 days' then raise exception 'bad_time'; end if;
    why := dg_chat_block(b, (m.a).role); if why is not null then raise exception '%', why; end if;
    if (select count(*) from dg_pchat_later where by_id = (m.a).id and sent_id is null) >= 20 then raise exception 'slow_down'; end if;
    insert into dg_pchat_later(org_id, room, by_id, body, due, site) values (dg_org(), p_room, (m.a).id, b, p_at, case when p_site = 'test' then 'test' else 'live' end);
  elsif p_do = 'cancel' then
    delete from dg_pchat_later where id = p_id and by_id = (m.a).id and org_id = dg_org() and sent_id is null;
    if not found then raise exception 'gone'; end if;
  end if;
  return jsonb_build_object('later', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'body', body, 'at', due) order by due) from dg_pchat_later
    where org_id = dg_org() and room = p_room and by_id = (m.a).id and sent_id is null), '[]'::jsonb));
end $$;

-- post what's due. Runs every minute, and whenever someone opens the chat. Someone who left or was paused doesn't post.
create or replace function dg_chat_due() returns int
language plpgsql security definer set search_path = public as $$
declare x dg_pchat_later; g dg_members; u dg_users; was text := coalesce(current_setting('dg.org', true), ''); i bigint; n int := 0;
begin
  for x in select * from dg_pchat_later where sent_id is null and due <= now() order by due limit 50 for update skip locked loop
    perform set_config('dg.org', x.org_id::text, true);
    g := null; u := null;
    select * into g from dg_members where org_id = x.org_id and account_id = x.by_id and status = 'active';
    select * into u from dg_users where id = x.by_id;
    if g.account_id is null or not x.by_id = any(dg_chat_people(x.room)) or (x.room = 'ann' and g.role <> 'coach')
       or exists (select 1 from dg_pchat_mutes where org_id = x.org_id and account_id = x.by_id and until > now()) then
      delete from dg_pchat_later where id = x.id; continue;
    end if;
    insert into dg_pchat(org_id, by_id, name, body, room) values (x.org_id, x.by_id, dg_chat_name(x.by_id, u.name, g.role), x.body, x.room) returning id into i;
    update dg_pchat_later set sent_id = i, pushed = due < now() - interval '1 hour' where id = x.id;
    n := n + 1;
  end loop;
  perform set_config('dg.org', was, true);
  delete from dg_pchat_later where pushed and due < now() - interval '7 days';
  return n;
end $$;

-- ---------- PDFs, GIFs, videos and voice: only the chat-files Edge Function calls these ----------
create or replace function dg_file_start(p_tok text, p_room text, p_name text, p_type text, p_size bigint) returns jsonb
language plpgsql security definer set search_path = public as $$
declare m record; f dg_pchat_files; n bigint; ext text; mb int; nm text := left(btrim(regexp_replace(coalesce(p_name, ''), '[[:cntrl:]<>"\\/]+', ' ', 'g')), 80);
begin
  select * into m from dg_chat_me(p_tok, p_room);
  if (m.a).role = 'player' then raise exception 'grownups_only'; end if;
  if p_room = 'ann' and (m.a).role <> 'coach' then raise exception 'coach_only'; end if;
  if exists (select 1 from dg_pchat_mutes where org_id = dg_org() and account_id = (m.a).id and until > now()) then raise exception 'muted'; end if;
  ext := case p_type when 'application/pdf' then 'pdf' when 'image/gif' then 'gif' when 'video/mp4' then 'mp4' when 'video/quicktime' then 'mov' when 'video/webm' then 'webm' when 'audio/mp4' then 'm4a' when 'audio/webm' then 'weba' end;
  if ext is null then raise exception 'bad_file'; end if;
  mb := case ext when 'pdf' then 20 when 'gif' then 10 when 'm4a' then 10 when 'weba' then 10 else 50 end;
  if coalesce(p_size, 0) <= 0 or p_size > mb * 1048576 then raise exception 'too_big'; end if;
  if dg_chat_block(nm, 'parent') is not null then raise exception 'bad_words'; end if;
  select count(*) into n from dg_pchat_files where by_id = (m.a).id and at > now() - interval '1 day';
  if n >= 30 then raise exception 'slow_down'; end if;
  select coalesce(sum(size), 0) into n from dg_pchat_files;
  if n + p_size > 900::bigint * 1048576 then raise exception 'storage_full'; end if;   -- Supabase's free plan holds 1 GB
  insert into dg_pchat_files(org_id, room, by_id, name, type, size, path)
    values (dg_org(), p_room, (m.a).id, coalesce(nullif(nm, ''), 'file.' || ext), p_type, p_size, dg_org() || '/' || p_room || '/' || gen_random_uuid() || '.' || ext) returning * into f;
  return jsonb_build_object('id', f.id, 'path', f.path);
end $$;
create or replace function dg_file_open(p_tok text, p_room text, p_msg bigint) returns jsonb
language plpgsql security definer set search_path = public as $$
declare m record; f dg_pchat_files;
begin
  select * into m from dg_chat_me(p_tok, p_room);
  select * into f from dg_pchat_files where msg_id = p_msg and org_id = dg_org() and room = p_room and not gone;
  if f.id is null then raise exception 'gone'; end if;
  return jsonb_build_object('path', f.path, 'name', f.name);
end $$;
-- files nobody can open any more: deleted messages, and uploads that were never sent
create or replace function dg_file_trash(p_done uuid[] default null) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  if p_done is not null then delete from dg_pchat_files where id = any(p_done) and (gone or msg_id is null); end if;
  update dg_pchat_files set gone = true where msg_id is null and not gone and at < now() - interval '1 day';
  return coalesce((select jsonb_agg(jsonb_build_object('id', id, 'path', path)) from (select id, path from dg_pchat_files where gone limit 100) z), '[]'::jsonb);
end $$;
revoke execute on function dg_file_start(text, text, text, text, bigint), dg_file_open(text, text, bigint), dg_file_trash(uuid[]) from public, anon, authenticated;
grant execute on function dg_file_start(text, text, text, text, bigint), dg_file_open(text, text, bigint), dg_file_trash(uuid[]) to service_role;

-- tap an emoji to add it, tap it again to take it back. One per person per message.
create or replace function dz_chat2_react(p_tok text, p_room text, p_id bigint, p_emoji text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare m record;
begin
  select * into m from dg_chat_me(p_tok, p_room);
  if p_emoji not in ('👍', '❤', '😂', '⚾', '🔥', '🙏') then raise exception 'bad_emoji'; end if;
  if not exists (select 1 from dg_pchat where id = p_id and org_id = dg_org() and room = p_room) then raise exception 'gone'; end if;
  delete from dg_pchat_reacts where msg_id = p_id and account_id = (m.a).id and emoji = p_emoji;
  if not found then
    insert into dg_pchat_reacts(msg_id, account_id, emoji) values (p_id, (m.a).id, p_emoji)
      on conflict (msg_id, account_id) do update set emoji = excluded.emoji;
  end if;
  return jsonb_build_object('ok', true);
end $$;

create or replace function dz_chat2_vote(p_tok text, p_room text, p_id bigint, p_opt int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare m record; k jsonb;
begin
  select * into m from dg_chat_me(p_tok, p_room);
  select poll into k from dg_pchat where id = p_id and org_id = dg_org() and room = p_room;
  if k is null then raise exception 'gone'; end if;
  if p_opt is null or p_opt < 0 or p_opt >= jsonb_array_length(k) then raise exception 'bad_poll'; end if;
  delete from dg_pchat_votes where msg_id = p_id and account_id = (m.a).id and opt = p_opt;
  if not found then
    insert into dg_pchat_votes(msg_id, account_id, opt) values (p_id, (m.a).id, p_opt)
      on conflict (msg_id, account_id) do update set opt = excluded.opt;
  end if;
  return jsonb_build_object('ok', true);
end $$;

-- a photo, only to someone who can read that chat
create or replace function dz_chat2_photo(p_tok text, p_room text, p_id bigint) returns jsonb
language plpgsql security definer set search_path = public as $$
declare m record; i text;
begin
  select * into m from dg_chat_me(p_tok, p_room);
  select f.img into i from dg_pchat_photos f join dg_pchat p on p.id = f.msg_id where p.id = p_id and p.org_id = dg_org() and p.room = p_room;
  if i is null then raise exception 'gone'; end if;
  return jsonb_build_object('img', i);
end $$;

-- ---------- notifications ----------
-- clear one (p_id) or everything on this team up to p_upto, for this person only
create or replace function dz_push_clear(p_tok text, p_id bigint default null, p_upto bigint default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare a dg_accounts;
begin
  a := dg_me(p_tok);
  delete from dg_push_inbox where account_id = a.id and org_id = dg_org() and (id = p_id or id <= p_upto);
  return jsonb_build_object('ok', true);
end $$;

-- read (and with p_kinds, change) which kinds this person wants. Everything starts on.
create or replace function dz_push_prefs(p_tok text, p_kinds jsonb default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare u dg_users; k jsonb := '{}'::jsonb; x text;
begin
  u := dg_user(p_tok);
  if p_kinds is not null then
    for x in select unnest(array['ann','chat','hw','sched','coach','quiet']) loop
      if p_kinds ? x then k := k || jsonb_build_object(x, (p_kinds->>x)::boolean); end if;
    end loop;
    insert into dg_push_prefs(account_id, kinds) values (u.id, k)
      on conflict (account_id) do update set kinds = dg_push_prefs.kinds || excluded.kinds;
  end if;
  return jsonb_build_object('kinds', coalesce((select kinds from dg_push_prefs where account_id = u.id), '{}'::jsonb),
    'phones', (select count(*) from dg_push where account_id = u.id));
end $$;

-- a chat message: who hears about it. A muted chat stays quiet, unless the message @mentions you.
create or replace function dg_chat_plan(p_msg bigint) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c dg_pchat; o dg_orgs; who uuid[]; tg uuid[]; k text; title text; body text; path text; tail text; hr int := extract(hour from now() at time zone 'America/Detroit');
begin
  select * into c from dg_pchat where id = p_msg;
  if c.id is null then raise exception 'nothing_to_send'; end if;
  perform set_config('dg.org', c.org_id::text, true);
  select * into o from dg_orgs where id = c.org_id;
  who := array_remove(dg_chat_people(c.room), c.by_id);
  if c.room = 'ann' then   -- posted in Chat > Announcements: an announcement, not chat
    k := 'ann'; title := '📣 ' || regexp_replace(c.name, ' \(Coach\)$', ''); body := left(regexp_replace(c.body, '\s+', ' ', 'g'), 280); path := 'app/#go=znews'; tg := '{}'; tail := '';
  else
    k := 'chat'; tg := array(select x from unnest(c.tags) x where x = any(who));
    tail := case c.room when 'all' then ' · Everyone' when 'cp' then ' · Coaches & parents' else
      coalesce((select case when r.direct then '' when r.name = '' then ' · Group chat' else ' · ' || r.name end from dg_rooms r where r.key = c.room), '') end;
    title := '💬 ' || c.name || tail; body := left(regexp_replace(c.body, '\s+', ' ', 'g'), 140); path := 'parents-chat/#' || c.room;
  end if;
  insert into dg_push_inbox(account_id, org_id, kind, title, body, path)
    select x, c.org_id, k, left(case when x = any(tg) then '💬 ' || c.name || ' mentioned you' || tail else title end, 80), left(body, 300), path from unnest(who) x;
  if random() < 0.05 then delete from dg_push_inbox where at < now() - interval '30 days'; end if;
  who := array(select x from unnest(who) x
    where coalesce((select coalesce(p.kinds->>k, case when k = 'chat' then p.kinds->>'ann' end)::boolean from dg_push_prefs p where p.account_id = x), true)
      and (k = 'ann' or x = any(tg) or not exists (select 1 from dg_room_mutes q where q.org_id = c.org_id and q.room = c.room and q.account_id = x)));
  -- quiet hours: chat (never announcements or schedule changes) stays off phones from 8 PM to 8 AM. It's still in the bell.
  if k = 'chat' and (hr >= 20 or hr < 8) then
    who := array(select x from unnest(who) x where not coalesce((select (p.kinds->>'quiet')::boolean from dg_push_prefs p where p.account_id = x), true));
  end if;
  insert into dg_push_log(sender, kind, org_id, sent) values (c.by_id, 'chat', c.org_id, coalesce(array_length(who, 1), 0));
  return jsonb_build_object('title', left(title, 80), 'body', left(body, 300), 'path', path, 'tag', case when k = 'ann' then 'ann-' || c.id else 'chat-' || c.room end,
    'team', case when o.id is null then '' else trim(o.name || ' ' || o.age) end,
    'subs', coalesce((select jsonb_agg(jsonb_build_object('endpoint', s.endpoint, 'keys', jsonb_build_object('p256dh', s.p256dh, 'auth', s.auth)))
                      from dg_push s where s.account_id = any(who)), '[]'::jsonb));
end $$;
-- the alerts for messages that were sent later, each handed out once (the push Edge Function asks)
create or replace function dg_push_due() returns jsonb
language plpgsql security definer set search_path = public as $$
declare x dg_pchat_later; o jsonb := '[]'::jsonb;
begin
  perform dg_chat_due();
  for x in select * from dg_pchat_later where sent_id is not null and not pushed limit 50 for update skip locked loop
    update dg_pchat_later set pushed = true where id = x.id;
    if exists (select 1 from dg_pchat where id = x.sent_id) then o := o || (dg_chat_plan(x.sent_id) || jsonb_build_object('site', x.site)); end if;
  end loop;
  return o;
end $$;
revoke execute on function dg_chat_plan(bigint), dg_push_due(), dg_chat_due() from public, anon, authenticated;
grant execute on function dg_push_due() to service_role;

-- who gets a notification and what it says: as in basepaths-push.sql, plus quiet hours and the player's name on a join request
create or replace function dg_push_plan(p_tok text, p_kind text, p_data jsonb default '{}'::jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  a dg_accounts; u dg_users; o dg_orgs; org uuid; pk text; title text; body text; path text := 'app/';
  who uuid[] := '{}'; roles text[]; n int; tag text; kid uuid; pn text; c dg_pchat; d jsonb := coalesce(p_data, '{}'::jsonb);
  t text := left(regexp_replace(coalesce(p_data->>'text', ''), '\s+', ' ', 'g'), case when p_kind = 'ann' then 280 else 140 end);
begin
  if p_kind = 'join' then
    u := dg_user(p_tok);
    org := (d->>'org')::uuid;
    if not exists (select 1 from dg_members m where m.org_id = org and m.account_id = u.id and m.status = 'pending'
                   and m.created_at > now() - interval '15 minutes') then raise exception 'nothing_to_send'; end if;
    perform set_config('dg.org', org::text, true);
    a.id := u.id; a.name := u.name;
  else
    a := dg_me(p_tok);
    if a.status <> 'active' then raise exception 'not_active'; end if;
    org := dg_org();
  end if;
  select * into o from dg_orgs where id = org;

  -- keep it from being used to spam: a person sends at most 40 an hour (5 test ones)
  select count(*) into n from dg_push_log where sender = a.id and at > now() - interval '1 hour' and (p_kind = 'test') = (kind = 'test');
  if n >= (case when p_kind = 'test' then 5 else 40 end) then raise exception 'slow_down'; end if;

  if p_kind in ('ann', 'sched', 'hw', 'form') and a.role <> 'coach' then raise exception 'not_coach'; end if;

  if p_kind = 'test' then
    pk := ''; who := array[a.id]; title := 'Basepaths'; body := 'Notifications are on for this phone.'; tag := 'test';
  elsif p_kind = 'ann' then
    if t = '' then raise exception 'nothing_to_send'; end if;
    pk := 'ann'; roles := array['player','parent','coach']; title := '📣 ' || a.name; body := t; path := 'app/#go=znews';
    tag := 'ann-' || floor(extract(epoch from clock_timestamp()))::bigint;   -- a second announcement doesn't replace the first on the phone
  elsif p_kind = 'sched' then
    if t = '' then raise exception 'nothing_to_send'; end if;
    pk := 'sched'; roles := array['player','parent','fan']; title := '📅 Schedule change'; body := t; path := 'app/#go=sched'; tag := 'sched';
  elsif p_kind = 'form' then
    pk := 'hw'; roles := array['parent']; title := '✍️ A form to sign'; body := coalesce(nullif(t, ''), 'Coach sent a form') || ' · Tap to sign it'; path := 'app/#go=zpforms'; tag := 'form';
  elsif p_kind = 'hw' then
    pk := 'hw'; title := '⚾ New homework'; body := coalesce(nullif(t, ''), 'Coach sent you something to work on'); tag := 'hw';
    select coalesce(array_agg(distinct pl.claimed_by), '{}') into who from dg_players pl
      join dg_members m on m.org_id = org and m.account_id = pl.claimed_by and m.role = 'player' and m.status = 'active'
      where pl.claimed_by is not null and pl.id::text in (select jsonb_array_elements_text(coalesce(d->'kids', '[]'::jsonb)));
  elsif p_kind = 'chat' then
    select * into c from dg_pchat where org_id = org and by_id = a.id and at > now() - interval '3 minutes' order by id desc limit 1;
    if c.id is null then raise exception 'nothing_to_send'; end if;
    return dg_chat_plan(c.id);
  elsif p_kind = 'join' then
    pk := 'coach'; roles := array['coach']; title := '✋ Team request';
    body := a.name || ' asked to join as a ' || coalesce((select case m.role when 'fan' then 'family member' else m.role end from dg_members m where m.org_id = org and m.account_id = a.id), 'member');
    select n.kids into pn from dg_join_notes n where n.org_id = org and n.account_id = a.id;   -- whose family they said they are
    if coalesce(pn, '') <> '' then body := body || ' (' || left(pn, 80) || ')'; end if;
    path := 'app/#go=zreq'; tag := 'join';
  elsif p_kind = 'out' then
    kid := (d->>'kid')::uuid;
    if not exists (select 1 from dg_rsvp r where r.org_id = org and r.event_id = d->>'event' and r.player_id = kid and r.by_id = a.id
                   and r.at > now() - interval '10 minutes') then raise exception 'nothing_to_send'; end if;
    select name into pn from dg_players where id = kid;
    pk := 'coach'; roles := array['coach']; title := '🙋 Can''t make it';
    body := coalesce(pn, a.name) || ' can''t make it' || case when t <> '' then ': ' || t else '' end; path := 'app/#go=zatt'; tag := 'out';
  elsif p_kind = 'arm' then
    kid := (d->>'kid')::uuid;
    if not exists (select 1 from dg_links l where l.parent_id = a.id and l.player_id = kid and l.status = 'active') then raise exception 'nothing_to_send'; end if;
    select name into pn from dg_players where id = kid;
    pk := 'coach'; roles := array['coach']; title := '💪 Sore arm';
    body := coalesce(pn, 'A player') || ' has a sore arm (from ' || a.name || '). No throwing until it''s checked.'; path := 'app/#go=ztoday'; tag := 'arm';
  else
    raise exception 'bad_kind';
  end if;

  if roles is not null then
    select coalesce(array_agg(m.account_id), '{}') into who from dg_members m
      where m.org_id = org and m.status = 'active' and m.role = any(roles) and m.account_id <> a.id;
  end if;
  -- the bell's list gets it whether or not their phone is on (not test ones)
  if p_kind <> 'test' and coalesce(array_length(who, 1), 0) > 0 then
    insert into dg_push_inbox(account_id, org_id, kind, title, body, path)
      select x, org, p_kind, left(title, 80), left(body, 300), path from unnest(who) x;
    if random() < 0.05 then delete from dg_push_inbox where at < now() - interval '30 days'; end if;
  end if;
  if pk <> '' then
    who := array(select x from unnest(who) x
      where coalesce((select coalesce(p.kinds->>pk, case when pk = 'chat' then p.kinds->>'ann' end)::boolean from dg_push_prefs p where p.account_id = x), true));
  end if;

  insert into dg_push_log(sender, kind, org_id, sent) values (a.id, p_kind, org, coalesce(array_length(who, 1), 0));
  return jsonb_build_object(
    'title', left(title, 80), 'body', left(body, 300), 'path', path, 'tag', tag,
    'team', case when o.id is null then '' else trim(o.name || ' ' || o.age) end,
    'subs', coalesce((select jsonb_agg(jsonb_build_object('endpoint', s.endpoint, 'keys', jsonb_build_object('p256dh', s.p256dh, 'auth', s.auth)))
                      from dg_push s where s.account_id = any(who)), '[]'::jsonb));
end $$;

revoke execute on function dg_push_plan(text, text, jsonb) from public, anon, authenticated;
grant execute on function dg_push_plan(text, text, jsonb) to service_role;
revoke execute on function dz_join_note(text, uuid, text), dz_join_notes(text), dz_chat2_rooms(text), dz_chat2_get(text, bigint, text, bigint), dz_chat2_send(text, text, text, bigint, jsonb, text, uuid, jsonb, jsonb), dz_chat2_mute(text, text, boolean), dz_chat2_pin(text, text, bigint, boolean), dz_chat2_sign(text, text, bigint, int), dz_chat2_who(text, text), dz_chat2_media(text, text), dz_chat2_later(text, text, text, text, timestamptz, uuid, text), dz_chat2_people(text), dz_chat2_new(text, jsonb, text), dz_chat2_room_set(text, text, text, text, jsonb), dz_chat2_edit(text, text, bigint, text), dz_chat2_search(text, text), dz_chat2_react(text, text, bigint, text), dz_chat2_vote(text, text, bigint, int), dz_chat2_photo(text, text, bigint), dz_push_clear(text, bigint, bigint) from public;
grant execute on function dz_join_note(text, uuid, text), dz_join_notes(text), dz_chat2_rooms(text), dz_chat2_get(text, bigint, text, bigint), dz_chat2_send(text, text, text, bigint, jsonb, text, uuid, jsonb, jsonb), dz_chat2_mute(text, text, boolean), dz_chat2_pin(text, text, bigint, boolean), dz_chat2_sign(text, text, bigint, int), dz_chat2_who(text, text), dz_chat2_media(text, text), dz_chat2_later(text, text, text, text, timestamptz, uuid, text), dz_chat2_people(text), dz_chat2_new(text, jsonb, text), dz_chat2_room_set(text, text, text, text, jsonb), dz_chat2_edit(text, text, bigint, text), dz_chat2_search(text, text), dz_chat2_react(text, text, bigint, text), dz_chat2_vote(text, text, bigint, int), dz_chat2_photo(text, text, bigint), dz_push_clear(text, bigint, bigint), dz_push_prefs(text, jsonb) to anon, authenticated;

-- every minute: post what's due, and ask for its phone alerts. If your project can't switch these on, messages still
-- go out the next time anyone opens the chat, just without an alert.
do $do$
begin
  create extension if not exists pg_cron;
  create extension if not exists pg_net;
  perform cron.schedule('basepaths-chat-later', '* * * * *', $c$
    select public.dg_chat_due();
    select net.http_post(url := 'https://xyteghqsegpbywmylmdz.supabase.co/functions/v1/push',
      headers := '{"Content-Type":"application/json","apikey":"sb_publishable_pEL9sXmNbJ1fOln4-3qnRA_5gGxcnFV"}'::jsonb, body := '{"action":"due"}'::jsonb)
    where exists (select 1 from public.dg_pchat_later where sent_id is not null and not pushed and due > now() - interval '10 minutes');
  $c$);
exception when others then raise notice 'Send later: the every-minute timer is not on (%). Messages go out when someone opens the chat.', sqlerrm;
end $do$;
notify pgrst, 'reload schema';
