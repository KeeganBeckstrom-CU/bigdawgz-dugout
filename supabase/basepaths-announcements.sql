-- =====================================================================
-- Basepaths: Announcements get their own room in Chat (Dec 28, 2026)
--   * Room 'ann': everyone on the team reads it, only coaches post.
--   * "Post announcement" on the coach's Today goes to the same room.
--   * The announcements already in the app are copied in once.
--
-- HOW TO RUN: Supabase SQL Editor, AFTER basepaths-chat-safety.sql and basepaths-push.sql.
-- Safe to run again. (Running basepaths-chat-rooms, -chat-safety or -push again undoes part of this: run this after.)
-- =====================================================================
alter table dg_pchat drop constraint if exists dg_pchat_room_ck;
alter table dg_pchat add constraint dg_pchat_room_ck check (room in ('cp', 'all', 'ann'));

create or replace function dg_chat_me(p_tok text, p_room text, out a dg_accounts, out nm text)
language plpgsql security definer set search_path = public as $$
declare k text;
begin
  if p_room not in ('cp', 'all', 'ann') then raise exception 'bad_room'; end if;
  a := dg_me(p_tok);
  if a.status <> 'active' then raise exception 'parents_only'; end if;
  if a.role = 'coach' then nm := coalesce(nullif(a.name, ''), 'Coach') || ' (Coach)'; return; end if;
  if a.role = 'player' then
    if p_room = 'cp' then raise exception 'parents_only'; end if;
    nm := coalesce(nullif(a.name, ''), 'A player') || ' (Player)'; return;
  end if;
  if a.role <> 'parent' then raise exception 'parents_only'; end if;
  select string_agg(split_part(p.name, ' ', 1), ' & ' order by p.name) into k
    from dg_links l join dg_players p on p.id = l.player_id where l.parent_id = a.id and l.status = 'active';
  nm := coalesce(nullif(a.name, ''), 'A parent') || coalesce(' (' || k || ')', '');
end $$;
revoke execute on function dg_chat_me(text, text) from public, anon, authenticated;

create or replace function dz_pchat_send(p_tok text, p_body text, p_room text default 'cp') returns jsonb
language plpgsql security definer set search_path = public as $$
declare m record; b text := btrim(coalesce(p_body, '')); n int; why text;
begin
  select * into m from dg_chat_me(p_tok, p_room);
  if p_room = 'ann' and (m.a).role <> 'coach' then raise exception 'coach_only'; end if;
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

-- the announcements posted before today, once per team
insert into dg_pchat(org_id, by_id, name, body, room, at)
  select t.org_id, c.account_id, coalesce(nullif(u.name, ''), 'Coach') || ' (Coach)', left(btrim(x.v->>'t'), 1000), 'ann',
         case when x.v->>'at' ~ '^\d{4}-\d\d-\d\d$' then ((x.v->>'at') || ' 12:00 America/Detroit')::timestamptz else now() end
  from dg_team_all t
  cross join lateral jsonb_array_elements(case when jsonb_typeof(t.doc->'ann') = 'array' then t.doc->'ann' else '[]'::jsonb end) with ordinality x(v, o)
  join lateral (select account_id from dg_members m where m.org_id = t.org_id and m.role = 'coach' and m.status = 'active' order by head desc, created_at limit 1) c on true
  join dg_users u on u.id = c.account_id
  where btrim(coalesce(x.v->>'t', '')) <> '' and not exists (select 1 from dg_pchat p where p.org_id = t.org_id and p.room = 'ann')
  order by t.org_id, x.o;
notify pgrst, 'reload schema';
