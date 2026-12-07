-- =====================================================================
-- Basepaths: Team chat for parents and coaches (parents-chat/). One group chat
-- per team that parents and coaches can read and post in. Players can't see it.
-- Everyone can delete their own messages; coaches can delete any message.
--
-- HOW TO RUN: Supabase SQL Editor, after basepaths-orgs.sql. Safe to run again.
-- =====================================================================
create table if not exists dg_pchat (
  id bigserial primary key,
  org_id uuid not null references dg_orgs(id) on delete cascade,
  by_id uuid not null,
  name text not null,
  body text not null check (length(body) between 1 and 1000),
  at timestamptz not null default now()
);
create index if not exists dg_pchat_org_ix on dg_pchat(org_id, id);
alter table dg_pchat enable row level security;
revoke all on dg_pchat from anon, authenticated;

-- a signed-in, approved parent or coach on the open team; "Pat Smith (Jake)" or "Keegan Beckstrom (Coach)" as their chat name
create or replace function dg_pchat_me(p_tok text, out a dg_accounts, out nm text)
language plpgsql security definer set search_path = public as $$
declare k text;
begin
  a := dg_me(p_tok);
  if a.role not in ('parent','coach') or a.status <> 'active' then raise exception 'parents_only'; end if;
  if a.role = 'coach' then nm := coalesce(nullif(a.name, ''), 'Coach') || ' (Coach)'; return; end if;
  select string_agg(split_part(p.name, ' ', 1), ' & ' order by p.name) into k
    from dg_links l join dg_players p on p.id = l.player_id where l.parent_id = a.id and l.status = 'active';
  nm := coalesce(nullif(a.name, ''), 'A parent') || coalesce(' (' || k || ')', '');
end $$;
revoke execute on function dg_pchat_me(text) from public, anon, authenticated;

-- newest 200 messages, or only the ones after p_after
create or replace function dz_pchat_get(p_tok text, p_after bigint default 0) returns jsonb
language plpgsql security definer set search_path = public as $$
declare m record;
begin
  select * into m from dg_pchat_me(p_tok);
  return jsonb_build_object('me', jsonb_build_object('id', (m.a).id, 'name', m.nm, 'coach', (m.a).role = 'coach'),
    'msgs', coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'by', x.name, 'mine', x.by_id = (m.a).id, 'body', x.body, 'at', x.at) order by x.id)
      from (select * from dg_pchat where org_id = dg_org() and id > coalesce(p_after, 0) order by id desc limit 200) x), '[]'::jsonb));
end $$;

create or replace function dz_pchat_send(p_tok text, p_body text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare m record; b text := btrim(coalesce(p_body, '')); n int;
begin
  select * into m from dg_pchat_me(p_tok);
  if b = '' then raise exception 'empty'; end if;
  if length(b) > 1000 then raise exception 'too_long'; end if;
  select count(*) into n from dg_pchat where by_id = (m.a).id and at > now() - interval '1 minute';
  if n >= 20 then raise exception 'slow_down'; end if;
  insert into dg_pchat(org_id, by_id, name, body) values (dg_org(), (m.a).id, m.nm, b);
  return jsonb_build_object('ok', true);
end $$;

create or replace function dz_pchat_del(p_tok text, p_id bigint) returns jsonb
language plpgsql security definer set search_path = public as $$
declare m record;
begin
  select * into m from dg_pchat_me(p_tok);
  delete from dg_pchat where id = p_id and org_id = dg_org() and (by_id = (m.a).id or (m.a).role = 'coach');
  return jsonb_build_object('ok', true);
end $$;

grant execute on function dz_pchat_get(text,bigint), dz_pchat_send(text,text), dz_pchat_del(text,bigint) to anon, authenticated;
notify pgrst, 'reload schema';
