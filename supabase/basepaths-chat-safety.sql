-- =====================================================================
-- Basepaths: team chat safety (Dec 19, 2026)
--   * Anyone in a chat can REPORT a message. Coaches get a list and choose: keep it, delete it,
--     or delete it and pause that person's chat for a day.
--   * A short WORD FILTER refuses messages with swearing or slurs (everyone).
--   * PLAYERS can't post phone numbers, email addresses or links.
--   * A coach's pause ("mute") stops one person from posting until it runs out.
-- Hiding one person's messages for yourself ("block") is kept on the phone and needs nothing here.
--
-- HOW TO RUN: Supabase SQL Editor, AFTER basepaths-chat-rooms.sql. Safe to run again.
-- Older app versions keep working: dz_pchat_get/send/del keep their names and arguments.
-- =====================================================================
create table if not exists dg_pchat_reports (
  id bigserial primary key,
  org_id uuid not null references dg_orgs(id) on delete cascade,
  msg_id bigint not null,
  room text not null,
  by_id uuid not null,                    -- who reported it
  by_name text not null default '',
  msg_by_id uuid,                         -- who wrote the message (kept even if the message is later deleted)
  msg_by text not null default '',
  msg_body text not null default '',
  why text not null default '',
  at timestamptz not null default now(),
  unique (msg_id, by_id)
);
create index if not exists dg_pchat_reports_org_ix on dg_pchat_reports(org_id, at);
create table if not exists dg_pchat_mutes (
  org_id uuid not null references dg_orgs(id) on delete cascade,
  account_id uuid not null,
  until timestamptz not null,
  by_id uuid,
  primary key (org_id, account_id)
);
alter table dg_pchat_reports enable row level security;
alter table dg_pchat_mutes enable row level security;
-- no policies: only the functions below (security definer) touch these tables

-- why a message can't be posted, or null when it's fine
create or replace function dg_chat_block(p_body text, p_role text) returns text
language plpgsql immutable as $$
declare b text := lower(coalesce(p_body, ''));
begin
  if b ~ '\m(f+u+c+k+\w*|sh+i+t+\w*|b+i+t+c+h+\w*|a+s+s+h+o+l+e+\w*|d+i+c+k+head\w*|p+u+s+s+y+|c+u+n+t+\w*|n+i+g+g+\w*|f+a+g+(got\w*|s)?|r+e+t+a+r+d+\w*|s+l+u+t+\w*|w+h+o+r+e+\w*|kys|stfu)\M' then return 'bad_words'; end if;
  if p_role = 'player' then
    if b ~ '(https?://|www\.)' or b ~ '\m[a-z0-9-]+\.(com|net|org|gg|io|co|tv|me|app|xyz)\M' then return 'no_contact'; end if;
    if b ~ '[^\s@]+@[^\s@]+\.[a-z]{2,}' then return 'no_contact'; end if;
    if b ~ '\(?\d{3}\)?[-. ]*\d{3}[-. ]*\d{4}' then return 'no_contact'; end if;
  end if;
  return null;
end $$;
revoke execute on function dg_chat_block(text, text) from public, anon, authenticated;

-- read: the same as before, plus (for coaches) how many messages are waiting for review, and whether I'm paused
create or replace function dz_pchat_get(p_tok text, p_after bigint default 0, p_room text default 'cp') returns jsonb
language plpgsql security definer set search_path = public as $$
declare m record; rp int := 0; mu timestamptz;
begin
  select * into m from dg_chat_me(p_tok, p_room);
  if (m.a).role = 'coach' then select count(distinct msg_id) into rp from dg_pchat_reports where org_id = dg_org(); end if;
  select until into mu from dg_pchat_mutes where org_id = dg_org() and account_id = (m.a).id and until > now();
  return jsonb_build_object('me', jsonb_build_object('id', (m.a).id, 'name', m.nm, 'coach', (m.a).role = 'coach', 'role', (m.a).role, 'muted', mu),
    'reports', rp, 'safety', 1,
    'msgs', coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'by', x.name, 'u', left(md5(x.by_id::text), 10), 'mine', x.by_id = (m.a).id, 'body', x.body, 'at', x.at) order by x.id)
      from (select * from dg_pchat where org_id = dg_org() and room = p_room and id > coalesce(p_after, 0) order by id desc limit 200) x), '[]'::jsonb));
end $$;

create or replace function dz_pchat_send(p_tok text, p_body text, p_room text default 'cp') returns jsonb
language plpgsql security definer set search_path = public as $$
declare m record; b text := btrim(coalesce(p_body, '')); n int; why text;
begin
  select * into m from dg_chat_me(p_tok, p_room);
  if b = '' then raise exception 'empty'; end if;
  if length(b) > 1000 then raise exception 'too_long'; end if;
  if exists (select 1 from dg_pchat_mutes where org_id = dg_org() and account_id = (m.a).id and until > now()) then raise exception 'muted'; end if;
  why := dg_chat_block(b, (m.a).role);
  if why is not null then raise exception '%', why; end if;
  select count(*) into n from dg_pchat where by_id = (m.a).id and at > now() - interval '1 minute';
  if n >= 20 then raise exception 'slow_down'; end if;
  insert into dg_pchat(org_id, by_id, name, body, room) values (dg_org(), (m.a).id, m.nm, b, p_room);
  return jsonb_build_object('ok', true);
end $$;

-- report a message in a room I can see
create or replace function dz_pchat_report(p_tok text, p_id bigint, p_why text default '', p_room text default 'all') returns jsonb
language plpgsql security definer set search_path = public as $$
declare m record; x dg_pchat; n int;
begin
  select * into m from dg_chat_me(p_tok, p_room);
  select * into x from dg_pchat where id = p_id and org_id = dg_org() and room = p_room;
  if x.id is null then raise exception 'gone'; end if;
  if x.by_id = (m.a).id then raise exception 'own_message'; end if;
  select count(*) into n from dg_pchat_reports where org_id = dg_org() and by_id = (m.a).id and at > now() - interval '1 day';
  if n >= 20 then raise exception 'slow_down'; end if;
  insert into dg_pchat_reports(org_id, msg_id, room, by_id, by_name, msg_by_id, msg_by, msg_body, why)
    values (dg_org(), x.id, x.room, (m.a).id, m.nm, x.by_id, x.name, x.body, left(btrim(coalesce(p_why, '')), 200))
    on conflict (msg_id, by_id) do nothing;
  return jsonb_build_object('ok', true);
end $$;

-- coaches: what's been reported, one row per message
create or replace function dz_pchat_reports(p_tok text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare a dg_accounts;
begin
  a := dg_me(p_tok);
  if a.role <> 'coach' or a.status <> 'active' then raise exception 'coach_only'; end if;
  return jsonb_build_object('reports', coalesce((
    select jsonb_agg(jsonb_build_object('msg', r.msg_id, 'room', r.room, 'by', r.msg_by, 'body', r.msg_body, 'at', r.first_at, 'n', r.n, 'who', r.who, 'why', r.why,
        'there', exists (select 1 from dg_pchat p where p.id = r.msg_id and p.org_id = dg_org())) order by r.first_at desc)
    from (select msg_id, min(room) room, min(msg_by) msg_by, min(msg_body) msg_body, min(at) first_at, count(*) n,
                 string_agg(by_name, ', ' order by at) who, string_agg(nullif(why, ''), ' / ' order by at) why
          from dg_pchat_reports where org_id = dg_org() group by msg_id) r), '[]'::jsonb));
end $$;

-- coaches: decide. keep = the message stays; delete = it goes; mute = it goes and its writer can't post for a day
create or replace function dz_pchat_report_done(p_tok text, p_msg bigint, p_action text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare a dg_accounts; w uuid;
begin
  a := dg_me(p_tok);
  if a.role <> 'coach' or a.status <> 'active' then raise exception 'coach_only'; end if;
  if p_action not in ('keep', 'delete', 'mute') then raise exception 'bad_action'; end if;
  select msg_by_id into w from dg_pchat_reports where org_id = dg_org() and msg_id = p_msg limit 1;
  if p_action in ('delete', 'mute') then delete from dg_pchat where id = p_msg and org_id = dg_org(); end if;
  if p_action = 'mute' and w is not null and w <> a.id then
    insert into dg_pchat_mutes(org_id, account_id, until, by_id) values (dg_org(), w, now() + interval '1 day', a.id)
    on conflict (org_id, account_id) do update set until = excluded.until, by_id = excluded.by_id;
  end if;
  delete from dg_pchat_reports where org_id = dg_org() and msg_id = p_msg;
  return jsonb_build_object('ok', true);
end $$;

revoke execute on function dz_pchat_report(text, bigint, text, text), dz_pchat_reports(text), dz_pchat_report_done(text, bigint, text) from public;
grant execute on function dz_pchat_get(text,bigint,text), dz_pchat_send(text,text,text), dz_pchat_report(text, bigint, text, text), dz_pchat_reports(text), dz_pchat_report_done(text, bigint, text) to anon, authenticated;
notify pgrst, 'reload schema';
