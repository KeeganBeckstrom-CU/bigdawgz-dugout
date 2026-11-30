-- =====================================================================
-- Basepaths: Parent Meetings (Coach's View -> Meetings).
-- Coach-only notes per team: each player's showcase marks, goals,
-- comments, strengths and weakness. Players and parents can't read it.
--
-- HOW TO RUN: Supabase SQL Editor, after basepaths-orgs.sql. Safe to run again.
-- =====================================================================
create table if not exists dg_coach_meetings (
  org_id uuid primary key references dg_orgs(id) on delete cascade,
  doc jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table dg_coach_meetings enable row level security;
revoke all on dg_coach_meetings from anon, authenticated;

create or replace function dz_meet_get(p_tok text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare a dg_accounts; d jsonb;
begin
  a := dg_coach(p_tok);
  select doc into d from dg_coach_meetings where org_id = current_setting('dg.org')::uuid;
  return coalesce(d, '{}'::jsonb);
end $$;

create or replace function dz_meet_save(p_tok text, p_doc jsonb) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare a dg_accounts;
begin
  a := dg_coach(p_tok);
  if jsonb_typeof(p_doc) <> 'object' then raise exception 'bad_doc'; end if;
  if pg_column_size(p_doc) > 2000000 then raise exception 'too_big'; end if;
  insert into dg_coach_meetings(org_id, doc, updated_at) values (current_setting('dg.org')::uuid, p_doc, now())
    on conflict (org_id) do update set doc = excluded.doc, updated_at = now();
  return jsonb_build_object('ok', true);
end $$;

grant execute on function dz_meet_get(text), dz_meet_save(text,jsonb) to anon, authenticated;
notify pgrst, 'reload schema';
