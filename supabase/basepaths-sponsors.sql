-- =====================================================================
-- Basepaths: shared sponsor tracker (sponsor/ask/ "Businesses to ask").
-- One row per business per team: who is working on it (the family),
-- its status (In progress / Secured / Not interested), the level,
-- businesses families added, and ones the coach removed from the list.
-- Everyone on the team can read it. Parents and coaches can claim and
-- update a business; only the family that claimed it (or a coach) can
-- change it after that. Only coaches can remove or restore businesses.
--
-- HOW TO RUN: Supabase SQL Editor, after basepaths-orgs.sql. Safe to run again.
-- =====================================================================
create table if not exists dg_spon (
  org_id uuid not null references dg_orgs(id) on delete cascade,
  k text not null,                       -- lower-case business name
  name text not null,
  status text check (status in ('work','won','no')),
  level text,
  family text,                           -- who is working on it, e.g. "Jake's family"
  by_id uuid,                            -- the account that claimed it
  added boolean not null default false,  -- a business a family typed in
  added_by text,
  hidden boolean not null default false, -- the coach removed it from the list
  updated_at timestamptz not null default now(),
  primary key (org_id, k)
);
alter table dg_spon enable row level security;
revoke all on dg_spon from anon, authenticated;

-- "Jake's family" for a parent (their linked kids), "Coach Keegan" for a coach
create or replace function dg_spon_family(a dg_accounts) returns text
language plpgsql security definer set search_path = public as $$
declare n text;
begin
  if a.role = 'coach' then return 'Coach ' || split_part(coalesce(a.name, ''), ' ', 1); end if;
  if a.role = 'parent' then
    select string_agg(split_part(p.name, ' ', 1), ' & ' order by p.name) into n
      from dg_links l join dg_players p on p.id = l.player_id where l.parent_id = a.id and l.status = 'active';
    if n is not null then return n || '''s family'; end if;
  end if;
  return coalesce(a.name, 'A family');
end $$;
revoke execute on function dg_spon_family(dg_accounts) from public, anon, authenticated;

create or replace function dz_spon_get(p_tok text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare a dg_accounts;
begin
  a := dg_me(p_tok);
  if a.status <> 'active' then raise exception 'not_active'; end if;
  return jsonb_build_object(
    'me', jsonb_build_object('id', a.id, 'role', a.role, 'family', dg_spon_family(a)),
    'rows', coalesce((select jsonb_agg(jsonb_build_object('n', s.name, 'st', s.status, 'lv', s.level, 'fam', s.family,
        'mine', s.by_id = a.id, 'add', s.added, 'addBy', s.added_by, 'hid', s.hidden, 'at', s.updated_at) order by s.name)
      from dg_spon s where s.org_id = dg_org()), '[]'::jsonb));
end $$;

-- p_status: 'work' | 'won' | 'no' | null (clear)
create or replace function dz_spon_set(p_tok text, p_name text, p_status text, p_level text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare a dg_accounts; r dg_spon; nm text := btrim(coalesce(p_name, ''));
begin
  a := dg_me(p_tok);
  if a.status <> 'active' or a.role not in ('parent','coach') then raise exception 'parents_and_coaches_only'; end if;
  if nm = '' or length(nm) > 120 then raise exception 'bad_name'; end if;
  if p_status is not null and p_status not in ('work','won','no') then raise exception 'bad_status'; end if;
  if p_level is not null and p_level not in ('Home Run','Triple','Double','Single','Grand Slam','In-kind') then raise exception 'bad_level'; end if;
  select * into r from dg_spon where org_id = dg_org() and k = lower(nm);
  if r.status is not null and r.by_id is distinct from a.id and a.role <> 'coach' then raise exception 'taken:%', r.family; end if;
  insert into dg_spon(org_id, k, name, status, level, family, by_id, updated_at)
    values (dg_org(), lower(nm), nm, p_status, case when p_status = 'won' then p_level end,
            case when p_status is null then null else coalesce(case when r.by_id is not null and r.by_id <> a.id then r.family end, dg_spon_family(a)) end,
            case when p_status is null then null else coalesce(case when r.by_id is not null and r.by_id <> a.id then r.by_id end, a.id) end, now())
    on conflict (org_id, k) do update set status = excluded.status, level = excluded.level,
      family = excluded.family, by_id = excluded.by_id, updated_at = now();
  return jsonb_build_object('ok', true);
end $$;

-- p_action: 'add' (any parent or coach), 'drop' (an added business: whoever added it, or a coach),
--           'hide' / 'show' (coach only)
create or replace function dz_spon_biz(p_tok text, p_action text, p_name text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare a dg_accounts; nm text := btrim(coalesce(p_name, '')); fam text;
begin
  a := dg_me(p_tok);
  if a.status <> 'active' or a.role not in ('parent','coach') then raise exception 'parents_and_coaches_only'; end if;
  if nm = '' or length(nm) > 120 then raise exception 'bad_name'; end if;
  fam := dg_spon_family(a);
  if p_action = 'add' then
    insert into dg_spon(org_id, k, name, added, added_by) values (dg_org(), lower(nm), nm, true, fam)
      on conflict (org_id, k) do update set hidden = false, updated_at = now();
  elsif p_action = 'drop' then
    delete from dg_spon where org_id = dg_org() and k = lower(nm) and added and (a.role = 'coach' or added_by = fam);
  elsif p_action in ('hide','show') then
    if a.role <> 'coach' then raise exception 'not_coach'; end if;
    insert into dg_spon(org_id, k, name, hidden) values (dg_org(), lower(nm), nm, p_action = 'hide')
      on conflict (org_id, k) do update set hidden = (p_action = 'hide'), updated_at = now();
  else
    raise exception 'bad_action';
  end if;
  return jsonb_build_object('ok', true);
end $$;

grant execute on function dz_spon_get(text), dz_spon_set(text,text,text,text), dz_spon_biz(text,text,text) to anon, authenticated;
notify pgrst, 'reload schema';
