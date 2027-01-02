-- =====================================================================
-- Basepaths: safer sign-in, money access, and a parent's OK for photos (Jan 2, 2027)
--
-- HOW TO RUN: Supabase > SQL Editor > New query > paste all of this > Run.
-- Publish the app version that goes with it FIRST, then run this. Safe to run again.
-- Run it LAST. If you ever re-run basepaths-orgs, -kids, -families, -fans, -pin, -family-role, -team-cards or
-- dugout-backend, run this again right after: those files hold the older, looser versions.
--
-- 1. Wrong passwords: 5 in a row on one account lock it for 15 minutes, even for the right password. A kid's parents
--    get a note in their bell. A new password (from the parent, the coach or the emailed link) unlocks it right away.
--    Phones that are already signed in stay signed in.
-- 2. Money: a coach set to "No access" no longer gets families' older payments, and can't add, match or remove one.
-- 3. Photos of players: a parent says yes before the first photo, then OKs each new one. Until then only the player,
--    their parents and whoever added it can load it, and it can't go in packs. Photos from before this stay as they are.
-- =====================================================================

-- ---------- 1. wrong passwords ----------
create table if not exists dg_login_try (
  who text primary key,                  -- the email or username typed, whether or not there is such an account
  n int not null default 0,
  until timestamptz,
  at timestamptz not null default now()
);
alter table dg_login_try enable row level security;
revoke all on dg_login_try from public, anon, authenticated;

-- An error undoes everything the call did, the count too. So a miss is answered with a normal reply that is marked
-- as status 400: the count is kept, and the app reads it exactly like the error it always got.
create or replace function dg_refuse(p_code text) returns jsonb
language plpgsql set search_path = public as $$
begin
  perform set_config('response.status', '400', true);
  return jsonb_build_object('code', 'P0001', 'message', p_code, 'details', null, 'hint', null);
end $$;

-- one try at a time per account, so many at once can't slip past the count
create or replace function dg_try_locked(p_who text) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  perform pg_advisory_xact_lock(hashtext('try' || p_who));
  return exists (select 1 from dg_login_try where who = p_who and until > now());
end $$;

-- a note in someone's bell, on each of their teams (or only the ones shared with p_kid)
create or replace function dg_bell(p_to uuid, p_kid uuid, p_kind text, p_title text, p_body text, p_path text) returns void
language plpgsql security definer set search_path = public as $$
begin
  insert into dg_push_inbox(account_id, org_id, kind, title, body, path)
    select p_to, m.org_id, p_kind, left(p_title, 80), left(p_body, 300), p_path from dg_members m
    where m.account_id = p_to and m.status = 'active'
      and (p_kid is null or exists (select 1 from dg_members k where k.org_id = m.org_id and k.account_id = p_kid and k.status = 'active'))
      and not exists (select 1 from dg_push_inbox i where i.account_id = p_to and i.org_id = m.org_id and i.kind = p_kind
                      and i.body = left(p_body, 300) and i.at > now() - interval '6 hours');
end $$;

-- count a miss. Says whether that one locked it.
create or replace function dg_try_miss(p_who text) returns boolean
language plpgsql security definer set search_path = public as $$
declare r dg_login_try; u dg_users; f text; x uuid;
begin
  insert into dg_login_try as t (who, n, at) values (p_who, 1, now())
    on conflict (who) do update set n = case when t.at < now() - interval '1 hour' or t.until is not null then 1 else t.n + 1 end, until = null, at = now()
    returning * into r;
  if random() < 0.02 then delete from dg_login_try where at < now() - interval '1 day'; end if;
  if r.n < 5 then return false; end if;
  update dg_login_try set n = 0, until = now() + interval '15 minutes' where who = p_who;
  select * into u from dg_users where email = p_who;
  if u.role = 'player' or u.kid then
    f := split_part(u.name, ' ', 1);
    for x in select u.parent_id where u.parent_id is not null
             union select l.parent_id from dg_links_all l join dg_players_all p on p.id = l.player_id where p.claimed_by = u.id and l.status = 'active' loop
      perform dg_bell(x, u.id, 'lock', 'Sign-in locked for ' || f,
        'Someone typed the wrong password 5 times for ' || f || '. Signing in is off for 15 minutes. If ' || f || ' forgot it, you can change it in My teams, My players.', 'app/');
    end loop;
  end if;
  return true;
end $$;

-- a new password starts the count over
create or replace function dg_try_reset() returns trigger
language plpgsql security definer set search_path = public as $$
begin delete from dg_login_try where who = new.email; return new; end $$;
drop trigger if exists dg_try_reset_t on dg_users;
create trigger dg_try_reset_t after update of pw on dg_users for each row when (old.pw is distinct from new.pw) execute function dg_try_reset();
revoke execute on function dg_refuse(text), dg_try_locked(text), dg_try_miss(text), dg_try_reset(), dg_bell(uuid, uuid, text, text, text, text) from public, anon, authenticated;

create or replace function dz_login(p_email text, p_pw text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare u dg_users; t text; e text := left(lower(trim(coalesce(p_email, ''))), 200);
begin
  if position('@' in e) = 0 then e := dg_kid_email(e); end if;
  if dg_try_locked(e) then return dg_refuse('login_locked'); end if;
  select * into u from dg_users where email = e;
  if u.id is null or u.pw <> extensions.crypt(coalesce(p_pw, ''), u.pw) then
    return dg_refuse(case when dg_try_miss(e) then 'login_locked' else 'bad_login' end);
  end if;
  delete from dg_login_try where who = e;
  t := dg_new_session(u.id);
  if u.last_org is not null and exists (select 1 from dg_members m join dg_orgs o on o.id = m.org_id
       where m.org_id = u.last_org and m.account_id = u.id and m.status = 'active' and o.status = 'active') then
    update dg_sessions set org_id = u.last_org where token = t;
  end if;
  return jsonb_build_object('token', t);
end $$;

-- the other places that ask for the password count the same way
create or replace function dz_pw_check(p_tok text, p_pw text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare u dg_users;
begin
  u := dg_user(p_tok);
  if dg_try_locked(u.email) then return dg_refuse('login_locked'); end if;
  if u.pw <> extensions.crypt(coalesce(p_pw, ''), u.pw) then return dg_refuse(case when dg_try_miss(u.email) then 'login_locked' else 'bad_password' end); end if;
  delete from dg_login_try where who = u.email;
  return jsonb_build_object('ok', true);
end $$;

create or replace function dz_pin_set(p_tok text, p_pw text, p_pin text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare u dg_users;
begin
  u := dg_user(p_tok);
  if u.kid then raise exception 'parents_only'; end if;
  if dg_try_locked(u.email) then return dg_refuse('login_locked'); end if;
  if u.pw <> extensions.crypt(coalesce(p_pw, ''), u.pw) then return dg_refuse(case when dg_try_miss(u.email) then 'login_locked' else 'bad_password' end); end if;
  delete from dg_login_try where who = u.email;
  if coalesce(p_pin, '') !~ '^[0-9]{4}$' then raise exception 'bad_pin_format'; end if;
  update dg_users set pin = extensions.crypt(p_pin, extensions.gen_salt('bf')), pin_fail = 0, pin_until = null where id = u.id;
  return jsonb_build_object('ok', true);
end $$;

create or replace function dz_account_delete(p_tok text, p_pw text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare u dg_users; t text;
begin
  u := dg_user(p_tok);
  if dg_try_locked(u.email) then return dg_refuse('login_locked'); end if;
  if u.pw <> extensions.crypt(coalesce(p_pw, ''), u.pw) then return dg_refuse(case when dg_try_miss(u.email) then 'login_locked' else 'bad_password' end); end if;
  select o.name || coalesce(' ' || nullif(o.age, ''), '') into t from dg_members m join dg_orgs o on o.id = m.org_id
    where m.account_id = u.id and m.role = 'coach' and m.status = 'active'
      and not exists (select 1 from dg_members x where x.org_id = m.org_id and x.account_id <> u.id and x.role = 'coach' and x.status = 'active')
      and exists (select 1 from dg_members x where x.org_id = m.org_id and x.account_id <> u.id)
    limit 1;
  if t is not null then raise exception 'only_coach:%', t; end if;
  if u.is_admin and (select count(*) from dg_users where is_admin) <= 1 then raise exception 'only_admin'; end if;
  delete from dg_login_try where who = u.email;
  delete from dg_users where id = u.id;
  return jsonb_build_object('ok', true);
end $$;

-- ---------- 2. money ----------
-- a coach who may open the money (see dg_money_ok in basepaths-staff.sql)
create or replace function dg_money_coach(p_tok text) returns dg_accounts
language plpgsql security definer set search_path = public as $$
declare a dg_accounts;
begin
  a := dg_coach(p_tok);
  if not dg_money_ok(a) then raise exception 'no_money'; end if;
  return a;
end $$;
revoke execute on function dg_money_coach(text) from public, anon, authenticated;

-- Three functions keep everything else they do. Only the check is added, to whatever version is in the database now.
do $$
declare s text; f text; old_ text := 'dg_money(array(select id from dg_players))';
begin
  select pg_get_functiondef('public.dz_sync(text,jsonb)'::regprocedure) into s;
  if position('dg_money_ok' in s) = 0 then
    if position(old_ in s) = 0 then raise exception 'dz_sync is not the version this file expects'; end if;
    execute replace(s, old_, 'dg_money(case when dg_money_ok(a) then array(select id from dg_players) else ''{}''::uuid[] end)');
  end if;
  select pg_get_functiondef('public.dz_admin(text,text,uuid,jsonb)'::regprocedure) into s;
  if position('dg_money_coach' in s) = 0 then
    if position(chr(10) || 'begin' || chr(10) in s) = 0 then raise exception 'dz_admin is not the version this file expects'; end if;
    execute regexp_replace(s, '\nbegin\n', E'\nbegin\n  if p_action in (''pay_add'', ''pay_del'', ''plan_clear'') then perform dg_money_coach(p_tok); end if;\n');
  end if;
  foreach f in array array['dz_money_add(text,uuid,text,numeric,date,text,text)', 'dz_unmatched(text)', 'dz_unmatched_match(text,text,uuid)', 'dz_unmatched_del(text,uuid)'] loop
    select pg_get_functiondef(('public.' || f)::regprocedure) into s;
    if position('dg_money_coach' in s) = 0 then
      if position('a := dg_coach(p_tok);' in s) = 0 then raise exception '% is not the version this file expects', f; end if;
      execute replace(s, 'a := dg_coach(p_tok);', 'a := dg_money_coach(p_tok);');
    end if;
  end loop;
end $$;

-- ---------- 3. a parent's OK for photos of players ----------
create table if not exists dg_photo_ok (       -- "my player may have photos in the app"
  player_id uuid primary key references dg_players_all(id) on delete cascade,
  parent_id uuid not null references dg_users(id) on delete cascade,
  ver text not null default 'photo-ok-v1',     -- the wording they agreed to (assets/team-cards.js)
  at timestamptz not null default now()
);
alter table dg_photo_ok enable row level security;
revoke all on dg_photo_ok from public, anon, authenticated;

do $$ begin
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'dg_tcard' and column_name = 'ok_at') then
    alter table dg_tcard add column ok_at timestamptz;
    alter table dg_tcard add column ok_by uuid;
    update dg_tcard set ok_at = at;            -- the photos that are there now stay as they are
  end if;
end $$;

create or replace function dg_pid(p_who text) returns uuid language sql immutable as $$
  select case when p_who ~ '^p:[0-9a-f-]{36}$' then substr(p_who, 3)::uuid end $$;

-- the grown-ups who answer for a player: linked to them on this team, or the one who made their account
create or replace function dg_guards(p_player uuid) returns setof uuid
language sql stable security definer set search_path = public as $$
  select l.parent_id from dg_links l join dg_users x on x.id = l.parent_id where l.player_id = p_player and l.status = 'active' and not x.kid and x.role <> 'player'
  union
  select k.parent_id from dg_players p join dg_users k on k.id = p.claimed_by where p.id = p_player and k.parent_id is not null and k.consent_at is not null;
$$;
create or replace function dg_guard(a dg_accounts, p_player uuid) returns boolean
language sql stable security definer set search_path = public as $$ select a.status = 'active' and a.id in (select dg_guards(p_player)) $$;

create or replace function dg_photo_tell(p_player uuid, p_title text, p_body text) returns int
language plpgsql security definer set search_path = public as $$
declare g uuid; n int := 0;
begin
  for g in select dg_guards(p_player) loop
    insert into dg_push_inbox(account_id, org_id, kind, title, body, path)
      select g, dg_org(), 'photo', left(p_title, 80), left(p_body, 300), 'app/#go=zcards'
      where not exists (select 1 from dg_push_inbox i where i.account_id = g and i.org_id = dg_org() and i.kind = 'photo' and i.title = left(p_title, 80) and i.at > now() - interval '6 hours');
    n := n + 1;
  end loop;
  return n;
end $$;

create or replace function dz_tcard_put(p_tok text, p_id text, p_who text, p_meta jsonb, p_img text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare a dg_accounts; old dg_tcard; m jsonb := coalesce(p_meta, '{}'::jsonb); pid uuid := dg_pid(p_who); mine boolean; okd boolean; f text;
begin
  a := dg_me(p_tok);
  if p_id !~ '^[a-z0-9]{6,24}$' then raise exception 'bad_id'; end if;
  if length(m::text) > 2400 then raise exception 'bad_meta'; end if;
  if not dg_tcard_can(a, p_who) then raise exception 'not_yours'; end if;
  -- a player's own account isn't a way around asking
  if pid is null and exists (select 1 from dg_users x where 'u:' || x.id::text = p_who and (x.kid or x.role = 'player')) then raise exception 'not_yours'; end if;
  mine := pid is null or dg_guard(a, pid);
  if p_img is not null and (p_img !~ '^data:image/(png|webp|jpeg);base64,[A-Za-z0-9+/=]+$') then raise exception 'bad_image'; end if;
  if length(p_img) > 950000 then raise exception 'image_too_big'; end if;
  select * into old from dg_tcard where org_id = dg_org() and id = p_id;
  if p_img is not null and not mine and not exists (select 1 from dg_photo_ok where player_id = pid) then raise exception 'need_parent_ok'; end if;
  if p_img is not null and mine and pid is not null then insert into dg_photo_ok(player_id, parent_id) values (pid, a.id) on conflict do nothing; end if;
  if old.id is not null then
    if old.who <> p_who then raise exception 'not_yours'; end if;
    okd := (old.ok_at is not null and p_img is null) or (p_img is not null and mine);
    update dg_tcard set meta = case when okd then m else m - 'pk' end, img = coalesce(p_img, img), at = now(),
      ok_at = case when okd then coalesce(ok_at, now()) end, ok_by = case when p_img is null then ok_by when mine then a.id end where org_id = dg_org() and id = p_id;
  else
    if p_img is null then raise exception 'bad_image'; end if;
    if (select count(*) from dg_tcard where org_id = dg_org() and who = p_who) >= 4 then raise exception 'too_many_for_one'; end if;
    if (select count(*) from dg_tcard where org_id = dg_org()) >= 120 then raise exception 'too_many_images'; end if;
    okd := mine;
    insert into dg_tcard(org_id, id, who, meta, img, by_id, ok_at, ok_by)
      values (dg_org(), p_id, p_who, case when okd then m else m - 'pk' end, p_img, a.id, case when okd then now() end, case when okd then a.id end);
  end if;
  if not okd and p_img is not null then
    select split_part(name, ' ', 1) into f from dg_players where id = pid;
    perform dg_photo_tell(pid, 'A photo of ' || f || ' needs your OK', 'Nobody else on the team can see it until you say yes. Tap to look.');
  end if;
  return jsonb_build_object('ok', true, 'wait', not okd);
end $$;

-- a photo waiting for a parent is seen by the player, their parents and whoever added it. Nobody else, coaches included.
create or replace function dg_tcard_see(a dg_accounts, p_id text, p_who text, p_by uuid, p_meta jsonb) returns boolean
language sql stable security definer set search_path = public as $$
  select case when (select t.ok_at is null from dg_tcard t where t.org_id = dg_org() and t.id = p_id)
    then p_by = a.id or dg_guard(a, dg_pid(p_who)) or (a.role <> 'coach' and dg_tcard_can(a, p_who))
    else a.role = 'coach' or p_by = a.id or (jsonb_typeof(p_meta->'pk') = 'array' and p_meta->'pk' <> '[]'::jsonb) or dg_tcard_can(a, p_who)
      or exists (select 1 from dg_tc_own o where o.org_id = dg_org() and o.photo = p_id) end $$;

-- the list also says which photos are waiting, whose players have a parent's yes, and which ones you answer for
create or replace function dz_tcard_list(p_tok text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare a dg_accounts;
begin
  a := dg_me(p_tok);
  if a.status <> 'active' then raise exception 'not_active'; end if;
  return jsonb_build_object('me', a.id, 'ask', true,
    'yes', coalesce((select jsonb_agg(k.player_id) from dg_photo_ok k join dg_players p on p.id = k.player_id where dg_tcard_can(a, 'p:' || p.id::text)), '[]'::jsonb),
    'mine', coalesce((select jsonb_agg(p.id) from dg_players p where dg_guard(a, p.id)), '[]'::jsonb),
    'ph', coalesce((select jsonb_agg(t.meta || jsonb_build_object('id', t.id, 'who', t.who, 'by', t.by_id, 'wait', t.ok_at is null,
      'w', case when p.id is not null then jsonb_build_object('n', p.name, 'num', p.num, 'pos', p.pos) end) order by t.at)
    from dg_tcard t left join dg_players p on t.who = 'p:' || p.id::text where t.org_id = dg_org() and dg_tcard_see(a, t.id, t.who, t.by_id, t.meta)), '[]'::jsonb));
end $$;

-- a parent lets their player have photos in the app, or takes that back (photos still waiting are deleted)
create or replace function dz_photo_ok(p_tok text, p_player uuid, p_yes boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
declare a dg_accounts;
begin
  a := dg_me(p_tok);
  if not dg_guard(a, p_player) then raise exception 'not_your_player'; end if;
  if p_yes is true then
    insert into dg_photo_ok(player_id, parent_id) values (p_player, a.id) on conflict (player_id) do update set parent_id = excluded.parent_id, at = now();
  else
    delete from dg_photo_ok where player_id = p_player;
    delete from dg_tcard where org_id = dg_org() and who = 'p:' || p_player::text and ok_at is null;
  end if;
  return jsonb_build_object('ok', true);
end $$;

-- a parent OKs one photo, or says no and it is deleted
create or replace function dz_tcard_ok(p_tok text, p_id text, p_yes boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
declare a dg_accounts; t dg_tcard;
begin
  a := dg_me(p_tok);
  select * into t from dg_tcard where org_id = dg_org() and id = p_id;
  if t.id is null then raise exception 'not_found'; end if;
  if not coalesce(dg_guard(a, dg_pid(t.who)), false) then raise exception 'not_your_player'; end if;
  if p_yes is true then update dg_tcard set ok_at = coalesce(ok_at, now()), ok_by = a.id where org_id = dg_org() and id = p_id;
  elsif t.ok_at is null then delete from dg_tcard where org_id = dg_org() and id = p_id;
  end if;
  return jsonb_build_object('ok', true);
end $$;

-- a player (or coach) asks for that yes. Says how many grown-ups were told: 0 means no parent is linked yet.
create or replace function dz_photo_ask(p_tok text, p_player uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare a dg_accounts; f text;
begin
  a := dg_me(p_tok);
  if not dg_tcard_can(a, 'p:' || p_player::text) then raise exception 'not_yours'; end if;
  select split_part(name, ' ', 1) into f from dg_players where id = p_player;
  if f is null then raise exception 'no_player'; end if;
  return jsonb_build_object('ok', true, 'told', dg_photo_tell(p_player, 'Can ' || f || ' have photos in the app?',
    case when a.role = 'coach' then a.name else f end || ' wants to add a photo for team cards. Nothing is saved until you say yes. Tap to answer.'));
end $$;

revoke execute on function dg_pid(text), dg_guards(uuid), dg_guard(dg_accounts, uuid), dg_photo_tell(uuid, text, text), dg_tcard_see(dg_accounts, text, text, uuid, jsonb) from public, anon, authenticated;
grant execute on function dz_login(text, text), dz_pw_check(text, text), dz_pin_set(text, text, text), dz_account_delete(text, text),
  dz_tcard_put(text, text, text, jsonb, text), dz_tcard_list(text), dz_photo_ok(text, uuid, boolean), dz_tcard_ok(text, text, boolean), dz_photo_ask(text, uuid) to anon, authenticated;

notify pgrst, 'reload schema';
