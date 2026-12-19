-- =====================================================================
-- Basepaths: two team chats (Dec 17, 2026)
--   * "Coaches & parents" (room 'cp'): the old parents chat. Players can't see it.
--   * "Everyone" (room 'all'): players, parents and coaches.
-- Everyone can delete their own messages; coaches can delete any message.
-- Older app versions keep working: they don't send a room, so they get 'cp'.
--
-- HOW TO RUN: Supabase SQL Editor, AFTER basepaths-parent-chat.sql. Safe to run again.
-- =====================================================================
alter table dg_pchat add column if not exists room text not null default 'cp';
do $$ begin
  alter table dg_pchat add constraint dg_pchat_room_ck check (room in ('cp', 'all'));
exception when duplicate_object then null; end $$;
create index if not exists dg_pchat_room_ix on dg_pchat(org_id, room, id);

-- who's chatting, and their chat name: "Pat Smith (Jake)", "Keegan Beckstrom (Coach)", "Jake S. (Player)"
create or replace function dg_chat_me(p_tok text, p_room text, out a dg_accounts, out nm text)
language plpgsql security definer set search_path = public as $$
declare k text;
begin
  if p_room not in ('cp', 'all') then raise exception 'bad_room'; end if;
  a := dg_me(p_tok);
  if a.status <> 'active' then raise exception 'parents_only'; end if;
  if a.role = 'coach' then nm := coalesce(nullif(a.name, ''), 'Coach') || ' (Coach)'; return; end if;
  if a.role = 'player' then
    if p_room <> 'all' then raise exception 'parents_only'; end if;
    nm := coalesce(nullif(a.name, ''), 'A player') || ' (Player)'; return;
  end if;
  if a.role <> 'parent' then raise exception 'parents_only'; end if;
  select string_agg(split_part(p.name, ' ', 1), ' & ' order by p.name) into k
    from dg_links l join dg_players p on p.id = l.player_id where l.parent_id = a.id and l.status = 'active';
  nm := coalesce(nullif(a.name, ''), 'A parent') || coalesce(' (' || k || ')', '');
end $$;
revoke execute on function dg_chat_me(text, text) from public, anon, authenticated;

drop function if exists dz_pchat_get(text, bigint);
drop function if exists dz_pchat_send(text, text);
drop function if exists dz_pchat_del(text, bigint);

create or replace function dz_pchat_get(p_tok text, p_after bigint default 0, p_room text default 'cp') returns jsonb
language plpgsql security definer set search_path = public as $$
declare m record;
begin
  select * into m from dg_chat_me(p_tok, p_room);
  return jsonb_build_object('me', jsonb_build_object('id', (m.a).id, 'name', m.nm, 'coach', (m.a).role = 'coach', 'role', (m.a).role),
    'msgs', coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'by', x.name, 'mine', x.by_id = (m.a).id, 'body', x.body, 'at', x.at) order by x.id)
      from (select * from dg_pchat where org_id = dg_org() and room = p_room and id > coalesce(p_after, 0) order by id desc limit 200) x), '[]'::jsonb));
end $$;

create or replace function dz_pchat_send(p_tok text, p_body text, p_room text default 'cp') returns jsonb
language plpgsql security definer set search_path = public as $$
declare m record; b text := btrim(coalesce(p_body, '')); n int;
begin
  select * into m from dg_chat_me(p_tok, p_room);
  if b = '' then raise exception 'empty'; end if;
  if length(b) > 1000 then raise exception 'too_long'; end if;
  select count(*) into n from dg_pchat where by_id = (m.a).id and at > now() - interval '1 minute';
  if n >= 20 then raise exception 'slow_down'; end if;
  insert into dg_pchat(org_id, by_id, name, body, room) values (dg_org(), (m.a).id, m.nm, b, p_room);
  return jsonb_build_object('ok', true);
end $$;

create or replace function dz_pchat_del(p_tok text, p_id bigint, p_room text default 'cp') returns jsonb
language plpgsql security definer set search_path = public as $$
declare m record;
begin
  select * into m from dg_chat_me(p_tok, p_room);
  delete from dg_pchat where id = p_id and org_id = dg_org() and room = p_room and (by_id = (m.a).id or (m.a).role = 'coach');
  return jsonb_build_object('ok', true);
end $$;

grant execute on function dz_pchat_get(text,bigint,text), dz_pchat_send(text,text,text), dz_pchat_del(text,bigint,text) to anon, authenticated;
notify pgrst, 'reload schema';
