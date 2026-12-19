-- =====================================================================
-- Basepaths: "Can't make it" (Dec 19, 2026)
-- A parent (for their own player) or a player (for themselves) marks a schedule event they'll miss,
-- with an optional short reason. Coaches see who's out for each event. Tapping again takes it back.
-- Everything here is new: no existing table or function is changed.
--
-- HOW TO RUN: Supabase SQL Editor, AFTER basepaths-orgs.sql and basepaths-families.sql. Safe to run again.
-- =====================================================================
create table if not exists dg_rsvp (
  org_id uuid not null references dg_orgs(id) on delete cascade,
  event_id text not null,                  -- the schedule event's id (S.sched[].id in the team save)
  player_id uuid not null,
  event_day date,                          -- so old ones can be cleared out
  note text not null default '',
  by_id uuid not null,
  by_name text not null default '',
  at timestamptz not null default now(),
  primary key (org_id, event_id, player_id)
);
create index if not exists dg_rsvp_org_day_ix on dg_rsvp(org_id, event_day);
alter table dg_rsvp enable row level security;
-- no policies: only the functions below (security definer) touch this table

-- may this account speak for this player? (their parent, or the player themself)
create or replace function dg_rsvp_can(a dg_accounts, p_kid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select case
    when a.role = 'parent' then exists (select 1 from dg_links l where l.parent_id = a.id and l.player_id = p_kid and l.status = 'active')
    when a.role = 'player' then exists (select 1 from dg_players p where p.id = p_kid and p.claimed_by = a.id)
    else false end;
$$;
revoke execute on function dg_rsvp_can(dg_accounts, uuid) from public, anon, authenticated;

-- mark (p_out true) or take back (p_out false)
create or replace function dz_rsvp_set(p_tok text, p_event text, p_kid uuid, p_out boolean, p_day date default null, p_note text default '') returns jsonb
language plpgsql security definer set search_path = public as $$
declare a dg_accounts; n int;
begin
  a := dg_me(p_tok);
  if a.status <> 'active' then raise exception 'not_allowed'; end if;
  if coalesce(p_event, '') = '' or length(p_event) > 80 then raise exception 'bad_event'; end if;
  if not dg_rsvp_can(a, p_kid) then raise exception 'not_your_player'; end if;
  if not p_out then
    delete from dg_rsvp where org_id = dg_org() and event_id = p_event and player_id = p_kid;
    return jsonb_build_object('ok', true, 'out', false);
  end if;
  select count(*) into n from dg_rsvp where org_id = dg_org() and by_id = a.id and at > now() - interval '1 day';
  if n >= 60 then raise exception 'slow_down'; end if;
  insert into dg_rsvp(org_id, event_id, player_id, event_day, note, by_id, by_name)
    values (dg_org(), p_event, p_kid, p_day, left(btrim(coalesce(p_note, '')), 120), a.id, coalesce(a.name, ''))
  on conflict (org_id, event_id, player_id) do update set note = excluded.note, event_day = excluded.event_day, by_id = excluded.by_id, by_name = excluded.by_name, at = now();
  return jsonb_build_object('ok', true, 'out', true);
end $$;

-- read: coaches get everyone's (today and later); parents and players get their own players'
create or replace function dz_rsvp_get(p_tok text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare a dg_accounts;
begin
  a := dg_me(p_tok);
  if a.status <> 'active' then raise exception 'not_allowed'; end if;
  delete from dg_rsvp where org_id = dg_org() and event_day < current_date - 30;
  return jsonb_build_object('role', a.role, 'out', coalesce((
    select jsonb_agg(jsonb_build_object('e', r.event_id, 'p', r.player_id, 'd', r.event_day, 'note', r.note, 'by', r.by_name) order by r.event_day, r.at)
    from dg_rsvp r
    where r.org_id = dg_org() and (r.event_day is null or r.event_day >= current_date - 1)
      and (a.role = 'coach' or dg_rsvp_can(a, r.player_id))), '[]'::jsonb));
end $$;

revoke execute on function dz_rsvp_set(text, text, uuid, boolean, date, text), dz_rsvp_get(text) from public;
grant execute on function dz_rsvp_set(text, text, uuid, boolean, date, text), dz_rsvp_get(text) to anon, authenticated;
notify pgrst, 'reload schema';
