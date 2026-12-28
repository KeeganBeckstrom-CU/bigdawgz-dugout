-- =====================================================================
-- Basepaths: phone notifications (Dec 20, 2026; the bell's Recent list added the same night)
--
-- Phones that turn on notifications are saved in dg_push. Each person picks
-- which kinds they want (dg_push_prefs): ann = announcements, chat = team chat
-- (split from ann on Dec 28; until someone picks, chat follows what they had for ann),
-- hw = homework and forms, sched = schedule changes the coach sends,
-- coach = coach alerts (someone asks to join, can't make it, sore arm).
--
-- The "push" edge function does the sending. It asks dg_push_plan (service
-- role only) who should get a notification and what it says. The database
-- decides the people and the wording from what it knows, so nobody can send
-- a notification to a team they aren't on or pretend to be someone else.
--
-- HOW TO RUN: Supabase > SQL Editor > paste all of this > Run.
-- Run it AFTER basepaths-rsvp.sql and basepaths-chat-rooms.sql. Safe to run again.
-- =====================================================================

create table if not exists dg_push (
  endpoint text primary key,
  account_id uuid not null references dg_users(id) on delete cascade,
  p256dh text not null,
  auth text not null,
  ua text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists dg_push_acct_ix on dg_push(account_id);

create table if not exists dg_push_prefs (
  account_id uuid primary key references dg_users(id) on delete cascade,
  kinds jsonb not null default '{}'::jsonb
);

-- the server's own sending keys (VAPID). The push function makes them the first time it runs.
create table if not exists dg_push_keys (
  id int primary key default 1 check (id = 1),
  pub text not null,
  priv text not null,
  created_at timestamptz not null default now()
);

create table if not exists dg_push_log (
  id bigserial primary key,
  sender uuid not null,
  kind text not null,
  org_id uuid,
  sent int not null default 0,
  at timestamptz not null default now()
);
create index if not exists dg_push_log_ix on dg_push_log(sender, at);

-- every notification someone was sent (even if their phone was off), for the bell's "Recent" list. Kept 30 days.
create table if not exists dg_push_inbox (
  id bigserial primary key,
  account_id uuid not null references dg_users(id) on delete cascade,
  org_id uuid,
  kind text not null,
  title text not null,
  body text not null,
  path text not null default 'app/',
  at timestamptz not null default now()
);
create index if not exists dg_push_inbox_ix on dg_push_inbox(account_id, org_id, id desc);

alter table dg_push enable row level security;
alter table dg_push_inbox enable row level security;
alter table dg_push_prefs enable row level security;
alter table dg_push_keys enable row level security;
alter table dg_push_log enable row level security;
revoke all on dg_push, dg_push_prefs, dg_push_keys, dg_push_log, dg_push_inbox from public, anon, authenticated;

-- ---------- what a phone calls ----------
-- save this phone (a Web Push subscription: endpoint + keys.p256dh + keys.auth)
create or replace function dz_push_sub(p_tok text, p_sub jsonb, p_ua text default '') returns jsonb
language plpgsql security definer set search_path = public as $$
declare u dg_users; ep text := p_sub->>'endpoint'; k1 text := p_sub#>>'{keys,p256dh}'; k2 text := p_sub#>>'{keys,auth}';
begin
  u := dg_user(p_tok);
  if ep is null or ep !~ '^https://' or length(ep) > 1000 or coalesce(k1, '') = '' or coalesce(k2, '') = ''
     or length(k1) > 200 or length(k2) > 100 then raise exception 'bad_sub'; end if;
  insert into dg_push(endpoint, account_id, p256dh, auth, ua) values (ep, u.id, k1, k2, left(coalesce(p_ua, ''), 120))
    on conflict (endpoint) do update set account_id = excluded.account_id, p256dh = excluded.p256dh, auth = excluded.auth, ua = excluded.ua;
  -- one person keeps at most 10 phones/browsers
  delete from dg_push where account_id = u.id and endpoint in
    (select endpoint from dg_push where account_id = u.id order by created_at desc offset 10);
  return jsonb_build_object('ok', true);
end $$;

-- forget this phone (turned off, or signed out)
create or replace function dz_push_unsub(p_tok text, p_endpoint text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare u dg_users;
begin
  u := dg_user(p_tok);
  delete from dg_push where endpoint = p_endpoint and account_id = u.id;
  return jsonb_build_object('ok', true);
end $$;

-- read (and with p_kinds, change) which kinds this person wants. Everything starts on.
create or replace function dz_push_prefs(p_tok text, p_kinds jsonb default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare u dg_users; k jsonb := '{}'::jsonb; x text;
begin
  u := dg_user(p_tok);
  if p_kinds is not null then
    for x in select unnest(array['ann','chat','hw','sched','coach']) loop
      if p_kinds ? x then k := k || jsonb_build_object(x, (p_kinds->>x)::boolean); end if;
    end loop;
    insert into dg_push_prefs(account_id, kinds) values (u.id, k)
      on conflict (account_id) do update set kinds = dg_push_prefs.kinds || excluded.kinds;
  end if;
  return jsonb_build_object('kinds', coalesce((select kinds from dg_push_prefs where account_id = u.id), '{}'::jsonb),
    'phones', (select count(*) from dg_push where account_id = u.id));
end $$;

-- the bell: what this person was sent on this team in the last 30 days (newest first)
create or replace function dz_push_inbox(p_tok text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare a dg_accounts;
begin
  a := dg_me(p_tok);
  return jsonb_build_object('items', coalesce((select jsonb_agg(jsonb_build_object('id', i.id, 'kind', i.kind, 'title', i.title, 'body', i.body, 'path', i.path, 'at', i.at) order by i.id desc)
    from (select * from dg_push_inbox where account_id = a.id and org_id = dg_org() and at > now() - interval '30 days' order by id desc limit 40) i), '[]'::jsonb));
end $$;

-- the coach's "Who gets notifications" page (Dec 28): each parent on the team, which players are theirs,
-- whether any phone of theirs is on, and whether they left Announcements on. Coaches of this team only.
create or replace function dz_push_who(p_tok text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare a dg_accounts; org uuid;
begin
  a := dg_me(p_tok); org := dg_org();
  if a.status <> 'active' or a.role <> 'coach' then raise exception 'not_coach'; end if;
  return jsonb_build_object('people', coalesce((select jsonb_agg(jsonb_build_object('id', m.account_id, 'name', u.name,
      'on', exists (select 1 from dg_push s where s.account_id = m.account_id),
      'ann', coalesce((select (p.kinds->>'ann')::boolean from dg_push_prefs p where p.account_id = m.account_id), true),
      'kids', coalesce((select jsonb_agg(l.player_id) from dg_links l join dg_players pl on pl.id = l.player_id and pl.org_id = org
                        where l.parent_id = m.account_id and l.status = 'active'), '[]'::jsonb)) order by u.name)
    from dg_members m join dg_users u on u.id = m.account_id
    where m.org_id = org and m.role = 'parent' and m.status = 'active'), '[]'::jsonb));
end $$;

-- ---------- what the push function calls (service role only) ----------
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
    if c.room = 'ann' then   -- posted in Chat > Announcements (basepaths-announcements.sql): an announcement, not chat
      if a.role <> 'coach' then raise exception 'not_coach'; end if;
      pk := 'ann'; roles := array['player','parent','coach']; title := '📣 ' || a.name; body := left(regexp_replace(c.body, '\s+', ' ', 'g'), 280); path := 'app/#go=znews'; tag := 'ann-' || c.id;
    else
    pk := 'chat'; roles := case when c.room = 'all' then array['player','parent','coach'] else array['parent','coach'] end;
    title := '💬 ' || c.name || case when c.room = 'all' then ' · Everyone' else ' · Coaches & parents' end;
    body := left(regexp_replace(c.body, '\s+', ' ', 'g'), 140); path := 'parents-chat/'; tag := 'chat-' || c.room;
    end if;
  elsif p_kind = 'join' then
    pk := 'coach'; roles := array['coach']; title := '✋ Team request';
    body := a.name || ' asked to join as a ' || coalesce((select case m.role when 'fan' then 'family member' else m.role end from dg_members m where m.org_id = org and m.account_id = a.id), 'member');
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

-- a phone that the push service says is gone
create or replace function dg_push_gone(p_endpoint text) returns void
language sql security definer set search_path = public as $$ delete from dg_push where endpoint = p_endpoint $$;

revoke execute on function dg_push_plan(text, text, jsonb), dg_push_gone(text) from public, anon, authenticated;
grant execute on function dg_push_plan(text, text, jsonb), dg_push_gone(text) to service_role;
grant select, insert on dg_push_keys to service_role;
grant execute on function dz_push_sub(text, jsonb, text), dz_push_unsub(text, text), dz_push_prefs(text, jsonb), dz_push_inbox(text), dz_push_who(text) to anon, authenticated;
