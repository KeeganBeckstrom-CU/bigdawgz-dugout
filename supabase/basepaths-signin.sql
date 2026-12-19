-- =====================================================================
-- Basepaths: easier sign-in (Dec 17, 2026)
--
-- HOW TO RUN: Supabase > SQL Editor > New query > paste all of this > Run.
-- Run it AFTER basepaths-kids.sql. Safe to run again.
-- Then deploy supabase/functions/account-email/index.ts (steps at its top).
--
--  * Forgot password: the app emails a link. Tapping it opens the app,
--    where they pick a new password and are signed in. The link works
--    once and runs out after 1 hour. Changing the password signs the
--    account out on every other phone.
--  * Sign in with a code: instead of a password, the app can email a
--    6-digit code. It works once, for 10 minutes, with 5 tries.
--  * At most one email a minute and 8 a day per account.
--  * Only accounts with a real email. Kids who sign in with a username
--    ask a parent, who can already reset it from their account.
-- =====================================================================

create extension if not exists pgcrypto with schema extensions;

create table if not exists dg_acct_mail (
  account_id uuid primary key references dg_users(id) on delete cascade,
  link_hash text,
  link_exp timestamptz,
  code_hash text,
  code_exp timestamptz,
  code_tries int not null default 0,
  sent_at timestamptz,
  day date,
  sent int not null default 0
);
alter table dg_acct_mail enable row level security;
revoke all on dg_acct_mail from anon, authenticated;
grant select, insert, update, delete on dg_acct_mail to service_role;

-- the account an email belongs to (never a kid's username account)
create or replace function dg_mail_user(p_email text) returns dg_users
language sql stable security definer set search_path = public as $$
  select * from dg_users where email = lower(trim(coalesce(p_email, ''))) and not kid and email not like '%@kid.basepaths' limit 1;
$$;
revoke execute on function dg_mail_user(text) from public, anon, authenticated;

-- a new sign-in for an account (reopens the last team, like dz_login)
create or replace function dg_mail_session(p uuid) returns text
language plpgsql security definer set search_path = public, extensions as $$
declare u dg_users; t text;
begin
  select * into u from dg_users where id = p;
  t := dg_new_session(u.id);
  if u.last_org is not null and exists (select 1 from dg_members m join dg_orgs o on o.id = m.org_id
       where m.org_id = u.last_org and m.account_id = u.id and m.status = 'active' and o.status = 'active') then
    update dg_sessions set org_id = u.last_org where token = t;
  end if;
  return t;
end $$;
revoke execute on function dg_mail_session(uuid) from public, anon, authenticated;

-- make a reset link token (p_kind 'link') or a sign-in code (p_kind 'code').
-- Only the account-email function can call this, because it returns the secret.
create or replace function dz_mail_begin(p_email text, p_kind text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare u dg_users; r dg_acct_mail; b bytea; s text; d date := (now() at time zone 'America/Detroit')::date;
begin
  if p_kind not in ('link', 'code') then raise exception 'bad_kind'; end if;
  u := dg_mail_user(p_email);
  if u.id is null then raise exception 'no_account'; end if;
  insert into dg_acct_mail(account_id) values (u.id) on conflict (account_id) do nothing;
  select * into r from dg_acct_mail where account_id = u.id for update;
  if r.sent_at > now() - interval '60 seconds' then raise exception 'code_wait'; end if;
  if r.day = d and r.sent >= 8 then raise exception 'code_limit'; end if;
  if p_kind = 'link' then
    s := encode(extensions.gen_random_bytes(32), 'hex');
    update dg_acct_mail set link_hash = encode(extensions.digest(s, 'sha256'), 'hex'), link_exp = now() + interval '1 hour' where account_id = u.id;
  else
    b := extensions.gen_random_bytes(4);
    s := lpad((((get_byte(b,0)::bigint << 24) + (get_byte(b,1) << 16) + (get_byte(b,2) << 8) + get_byte(b,3)) % 1000000)::text, 6, '0');
    update dg_acct_mail set code_hash = extensions.crypt(s, extensions.gen_salt('bf')), code_exp = now() + interval '10 minutes', code_tries = 0 where account_id = u.id;
  end if;
  update dg_acct_mail set sent_at = now(), sent = case when r.day = d then r.sent + 1 else 1 end, day = d where account_id = u.id;
  return jsonb_build_object('email', u.email, 'name', u.name, 'secret', s);
end $$;

-- the email didn't go out: drop what was made, so they can try again right away
create or replace function dz_mail_undo(p_email text, p_kind text) returns void
language plpgsql security definer set search_path = public as $$
declare u dg_users;
begin
  u := dg_mail_user(p_email);
  if u.id is null then return; end if;
  if p_kind = 'link' then update dg_acct_mail set link_hash = null, link_exp = null, sent_at = null where account_id = u.id;
  else update dg_acct_mail set code_hash = null, code_exp = null, sent_at = null where account_id = u.id; end if;
end $$;

-- is this reset link still good? (shows their first name on the "new password" screen)
create or replace function dz_reset_check(p_token text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare r dg_acct_mail; u dg_users;
begin
  if coalesce(p_token, '') !~ '^[0-9a-f]{64}$' then return jsonb_build_object('ok', false); end if;
  select * into r from dg_acct_mail where link_hash = encode(extensions.digest(p_token, 'sha256'), 'hex') and link_exp > now();
  if r.account_id is null then return jsonb_build_object('ok', false); end if;
  select * into u from dg_users where id = r.account_id;
  return jsonb_build_object('ok', true, 'name', split_part(u.name, ' ', 1), 'email', u.email);
end $$;

-- save the new password from a reset link, sign out everywhere else, and sign in here
create or replace function dz_reset_finish(p_token text, p_pw text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare r dg_acct_mail;
begin
  if length(coalesce(p_pw, '')) < 6 then raise exception 'short_password'; end if;
  if coalesce(p_token, '') !~ '^[0-9a-f]{64}$' then return jsonb_build_object('ok', false, 'err', 'link_expired'); end if;
  select * into r from dg_acct_mail where link_hash = encode(extensions.digest(p_token, 'sha256'), 'hex') and link_exp > now() for update;
  if r.account_id is null then return jsonb_build_object('ok', false, 'err', 'link_expired'); end if;
  update dg_users set pw = extensions.crypt(p_pw, extensions.gen_salt('bf')) where id = r.account_id;
  update dg_acct_mail set link_hash = null, link_exp = null, code_hash = null, code_exp = null where account_id = r.account_id;
  delete from dg_sessions where account_id = r.account_id;
  return jsonb_build_object('ok', true, 'token', dg_mail_session(r.account_id));
end $$;

-- sign in with an emailed code. Misses come back as ok:false (not an error) so the count is kept.
create or replace function dz_code_login(p_email text, p_code text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare u dg_users; r dg_acct_mail;
begin
  u := dg_mail_user(p_email);
  if u.id is null then return jsonb_build_object('ok', false, 'err', 'code_expired'); end if;
  select * into r from dg_acct_mail where account_id = u.id for update;
  if r.code_hash is null or r.code_exp < now() or r.code_tries >= 5 then return jsonb_build_object('ok', false, 'err', 'code_expired'); end if;
  if r.code_hash <> extensions.crypt(coalesce(p_code, ''), r.code_hash) then
    update dg_acct_mail set code_tries = code_tries + 1 where account_id = u.id;
    return jsonb_build_object('ok', false, 'err', case when r.code_tries + 1 >= 5 then 'code_expired' else 'bad_code' end);
  end if;
  update dg_acct_mail set code_hash = null, code_exp = null where account_id = u.id;
  return jsonb_build_object('ok', true, 'token', dg_mail_session(u.id));
end $$;

revoke execute on function dz_mail_begin(text,text), dz_mail_undo(text,text), dz_reset_check(text), dz_reset_finish(text,text), dz_code_login(text,text) from public, anon, authenticated;
grant execute on function dz_mail_begin(text,text), dz_mail_undo(text,text) to service_role;
grant execute on function dz_reset_check(text), dz_reset_finish(text,text), dz_code_login(text,text) to anon, authenticated;

-- PINs are gone from the app (Dec 17, 2026). Nothing to change here: the app stops asking.

notify pgrst, 'reload schema';
