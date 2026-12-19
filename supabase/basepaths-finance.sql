-- =====================================================================
-- Basepaths: Team Finance (Dec 18, 2026). Dues, fundraising and sponsors in one place.
--
-- One row per team in dg_fin:
--   doc   : the coach's full books (families, dues, fundraising, campaigns, businesses, history)
--   views : what each family may see, keyed by roster player id. The coach's app writes these
--           every time it saves, so a parent's phone never receives another family's payments.
--   page  : the public sponsor page (title, text, levels). Anyone with the link can read it.
-- Parents can't change the books. What they do (pick a payment schedule, report a payment,
-- pitch a fundraiser, claim a business) goes into dg_fin_req; the coach's app reads those,
-- applies them and clears them.
--
-- Only coaches read or write the books. Parents get only their own players' views.
--
-- HOW TO RUN: Supabase SQL Editor, AFTER basepaths-orgs.sql and basepaths-families.sql.
-- Safe to run again. Older app versions keep working (they never call these).
-- =====================================================================
create table if not exists dg_fin (
  org_id uuid primary key references dg_orgs(id) on delete cascade,
  doc jsonb not null default '{}'::jsonb,
  views jsonb not null default '{}'::jsonb,
  page jsonb not null default '{}'::jsonb,
  v integer not null default 0,
  updated_at timestamptz not null default now(),
  updated_by uuid
);
create table if not exists dg_fin_req (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references dg_orgs(id) on delete cascade,
  account_id uuid not null,
  name text not null default '',
  pids jsonb not null default '[]'::jsonb,   -- the roster players this parent is linked to, stamped by the server
  body jsonb not null,
  at timestamptz not null default now()
);
create index if not exists dg_fin_req_org_ix on dg_fin_req(org_id, at);
alter table dg_fin enable row level security;
alter table dg_fin_req enable row level security;
-- no policies: only the functions below (security definer) touch these tables

-- the roster players a parent is linked to on the team they're in
create or replace function dg_fin_pids(a dg_accounts) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(l.player_id::text order by l.created_at), '[]'::jsonb)
  from dg_links l where l.parent_id = a.id and l.status = 'active';
$$;
revoke execute on function dg_fin_pids(dg_accounts) from public, anon, authenticated;

-- read: coaches get the books and the waiting requests; parents get their own families' views
create or replace function dz_fin_get(p_tok text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare a dg_accounts; f dg_fin; pids jsonb; vs jsonb;
begin
  a := dg_me(p_tok);
  if a.status <> 'active' then raise exception 'not_allowed'; end if;
  select * into f from dg_fin where org_id = dg_org();
  if a.role = 'coach' then
    return jsonb_build_object('role', 'coach', 'v', coalesce(f.v, 0), 'doc', f.doc,
      'reqs', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'by', r.name, 'pids', r.pids, 'body', r.body, 'at', r.at) order by r.at)
                        from dg_fin_req r where r.org_id = dg_org()), '[]'::jsonb));
  end if;
  if a.role <> 'parent' then raise exception 'not_allowed'; end if;
  pids := dg_fin_pids(a);
  select coalesce(jsonb_agg(f.views -> (p.value #>> '{}')), '[]'::jsonb) into vs
    from jsonb_array_elements(pids) p where f.views ? (p.value #>> '{}');
  return jsonb_build_object('role', 'parent', 'v', coalesce(f.v, 0), 'pids', pids, 'views', coalesce(vs, '[]'::jsonb),
    'mine', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'body', r.body, 'at', r.at) order by r.at)
                      from dg_fin_req r where r.org_id = dg_org() and r.account_id = a.id), '[]'::jsonb));
end $$;

-- save: coaches only. p_v is the version the coach's app last read; a stale save is refused so two coaches can't overwrite each other.
create or replace function dz_fin_save(p_tok text, p_doc jsonb, p_views jsonb, p_page jsonb, p_v integer) returns jsonb
language plpgsql security definer set search_path = public as $$
declare a dg_accounts; cur integer;
begin
  a := dg_me(p_tok);
  if a.role <> 'coach' or a.status <> 'active' then raise exception 'coach_only'; end if;
  if jsonb_typeof(p_doc) <> 'object' or jsonb_typeof(coalesce(p_views, '{}'::jsonb)) <> 'object' then raise exception 'bad_doc'; end if;
  if octet_length(p_doc::text) > 3000000 or octet_length(coalesce(p_views, '{}'::jsonb)::text) > 6000000 then raise exception 'too_big'; end if;
  select v into cur from dg_fin where org_id = dg_org() for update;
  if cur is not null and cur <> coalesce(p_v, 0) then raise exception 'stale'; end if;
  insert into dg_fin(org_id, doc, views, page, v, updated_at, updated_by)
    values (dg_org(), p_doc, coalesce(p_views, '{}'::jsonb), coalesce(p_page, '{}'::jsonb), 1, now(), a.id)
  on conflict (org_id) do update set doc = excluded.doc, views = excluded.views, page = excluded.page,
    v = dg_fin.v + 1, updated_at = now(), updated_by = a.id;
  return jsonb_build_object('ok', true, 'v', (select v from dg_fin where org_id = dg_org()));
end $$;

-- a parent asks for something (schedule, "I paid", a fundraiser idea, claiming a business)
create or replace function dz_fin_req(p_tok text, p_body jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare a dg_accounts; n int; pids jsonb; rid uuid;
begin
  a := dg_me(p_tok);
  if a.role <> 'parent' or a.status <> 'active' then raise exception 'parents_only'; end if;
  if jsonb_typeof(p_body) <> 'object' or octet_length(p_body::text) > 20000 then raise exception 'bad_request'; end if;
  pids := dg_fin_pids(a);
  if jsonb_array_length(pids) = 0 then raise exception 'no_player'; end if;
  select count(*) into n from dg_fin_req where org_id = dg_org() and account_id = a.id;
  if n >= 40 then raise exception 'slow_down'; end if;
  insert into dg_fin_req(org_id, account_id, name, pids, body) values (dg_org(), a.id, coalesce(a.name, ''), pids, p_body) returning id into rid;
  return jsonb_build_object('ok', true, 'id', rid);
end $$;

-- the coach's app clears requests once it has applied (or turned down) them
drop function if exists dz_fin_req_done(text, uuid[]);
create or replace function dz_fin_req_done(p_tok text, p_ids jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare a dg_accounts;
begin
  a := dg_me(p_tok);
  if a.role <> 'coach' or a.status <> 'active' then raise exception 'coach_only'; end if;
  delete from dg_fin_req where org_id = dg_org() and id::text in (select jsonb_array_elements_text(coalesce(p_ids, '[]'::jsonb)));
  return jsonb_build_object('ok', true);
end $$;

-- the public sponsor page: no sign-in. Only the page the coach wrote, the team's name, colors and logo.
create or replace function dz_fin_page(p_org uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('team', o.name || case when o.age <> '' then ' ' || o.age else '' end,
    'colors', jsonb_build_object('primary', o.brand->>'primary', 'accent', o.brand->>'accent'),
    'logo', case when length(coalesce(o.brand->>'logo', '')) < 120000 then o.brand->>'logo' else null end,
    'preset', o.brand->>'preset',
    'page', coalesce(f.page, '{}'::jsonb))
  from dg_orgs o left join dg_fin f on f.org_id = o.id where o.id = p_org and o.status = 'active';
$$;

revoke execute on function dz_fin_get(text), dz_fin_save(text, jsonb, jsonb, jsonb, integer), dz_fin_req(text, jsonb), dz_fin_req_done(text, jsonb), dz_fin_page(uuid) from public;
grant execute on function dz_fin_get(text), dz_fin_save(text, jsonb, jsonb, jsonb, integer), dz_fin_req(text, jsonb), dz_fin_req_done(text, jsonb), dz_fin_page(uuid) to anon, authenticated;
