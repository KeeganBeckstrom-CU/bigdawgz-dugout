-- =====================================================================
-- Basepaths: coaches and roles (Dec 20, 2026)
--   dg_staff: a coach's title on a team and whether they can open Team Finance (money).
--   dz_staff(tok, action, val):
--     'list'   any coach: the team's coaches, head coach first, with title and money access
--     'title'  head coach only: {account, title}
--     'money'  head coach only: {account, on}
--     'head'   head coach only: {account}: hands the head coach role to another active coach
--     'remove' head coach only: {account}: takes an assistant off the team (their account stays)
-- Safe to run again.
-- =====================================================================
create table if not exists dg_staff (
  org_id uuid not null,
  account_id uuid not null,
  title text not null default '',
  money boolean not null default true,
  primary key (org_id, account_id)
);
alter table dg_staff enable row level security;
revoke all on dg_staff from anon, authenticated;

create or replace function dz_staff(p_tok text, p_action text, p_val jsonb default null)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare a dg_accounts; me_head boolean; who uuid := nullif(p_val->>'account', '')::uuid;
begin
  a := dg_me(p_tok);
  if a.role <> 'coach' or a.status <> 'active' then raise exception 'coaches_only'; end if;
  select coalesce(m.head, false) into me_head from dg_members m where m.org_id = dg_org() and m.account_id = a.id;
  me_head := coalesce(me_head, false) or not exists (select 1 from dg_members m where m.org_id = dg_org() and m.head);

  if p_action = 'list' then
    return jsonb_build_object('me', a.id, 'head', me_head, 'coaches', coalesce((select jsonb_agg(jsonb_build_object(
        'id', u.id, 'name', u.name, 'email', u.email, 'status', m.status, 'head', m.head,
        'title', coalesce(s.title, ''), 'money', coalesce(s.money, true)) order by m.head desc, m.status, u.name)
      from dg_members m join dg_users u on u.id = m.account_id
      left join dg_staff s on s.org_id = m.org_id and s.account_id = m.account_id
      where m.org_id = dg_org() and m.role = 'coach'), '[]'::jsonb));
  end if;

  if not me_head then raise exception 'head_only'; end if;
  if who is null or not exists (select 1 from dg_members m where m.org_id = dg_org() and m.account_id = who and m.role = 'coach') then raise exception 'not_a_coach'; end if;

  if p_action = 'title' then
    insert into dg_staff(org_id, account_id, title) values (dg_org(), who, left(trim(coalesce(p_val->>'title', '')), 30))
      on conflict (org_id, account_id) do update set title = excluded.title;
  elsif p_action = 'money' then
    if who = a.id then raise exception 'not_yourself'; end if;
    insert into dg_staff(org_id, account_id, money) values (dg_org(), who, coalesce((p_val->>'on')::boolean, true))
      on conflict (org_id, account_id) do update set money = excluded.money;
  elsif p_action = 'head' then
    if not exists (select 1 from dg_members m where m.org_id = dg_org() and m.account_id = who and m.status = 'active') then raise exception 'not_active'; end if;
    update dg_members set head = (account_id = who) where org_id = dg_org() and role = 'coach';
    insert into dg_staff(org_id, account_id, money) values (dg_org(), who, true)
      on conflict (org_id, account_id) do update set money = true;
  elsif p_action = 'remove' then
    if who = a.id then raise exception 'not_yourself'; end if;
    update dg_players_all set claimed_by = null where org_id = dg_org() and claimed_by = who;
    delete from dg_links_all where org_id = dg_org() and parent_id = who;
    delete from dg_members where org_id = dg_org() and account_id = who;
    delete from dg_staff where org_id = dg_org() and account_id = who;
    update dg_sessions set org_id = null where org_id = dg_org() and account_id = who;
  else
    raise exception 'bad_action';
  end if;
  return jsonb_build_object('ok', true);
end $$;
revoke all on function dz_staff(text, text, jsonb) from public;
grant execute on function dz_staff(text, text, jsonb) to anon, authenticated;

-- ---------- Team Finance respects money access ----------
-- A coach whose head coach turned off money access can't open, save or clear Team Finance.
-- Everything else in these three functions is unchanged from basepaths-finance.sql.
create or replace function dg_money_ok(a dg_accounts) returns boolean
language sql stable security definer set search_path = public as $$
  select not exists (select 1 from dg_staff s where s.org_id = dg_org() and s.account_id = a.id and not s.money)
      or exists (select 1 from dg_members m where m.org_id = dg_org() and m.account_id = a.id and m.head);
$$;
revoke execute on function dg_money_ok(dg_accounts) from public, anon, authenticated;

create or replace function dz_fin_get(p_tok text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare a dg_accounts; f dg_fin; pids jsonb; vs jsonb;
begin
  a := dg_me(p_tok);
  if a.status <> 'active' then raise exception 'not_allowed'; end if;
  if a.role = 'coach' and not dg_money_ok(a) then raise exception 'no_money'; end if;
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

create or replace function dz_fin_save(p_tok text, p_doc jsonb, p_views jsonb, p_page jsonb, p_v integer) returns jsonb
language plpgsql security definer set search_path = public as $$
declare a dg_accounts; cur integer;
begin
  a := dg_me(p_tok);
  if a.role <> 'coach' or a.status <> 'active' then raise exception 'coach_only'; end if;
  if a.role = 'coach' and not dg_money_ok(a) then raise exception 'no_money'; end if;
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

create or replace function dz_fin_req_done(p_tok text, p_ids jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare a dg_accounts;
begin
  a := dg_me(p_tok);
  if a.role <> 'coach' or a.status <> 'active' then raise exception 'coach_only'; end if;
  if a.role = 'coach' and not dg_money_ok(a) then raise exception 'no_money'; end if;
  delete from dg_fin_req where org_id = dg_org() and id::text in (select jsonb_array_elements_text(coalesce(p_ids, '[]'::jsonb)));
  return jsonb_build_object('ok', true);
end $$;
