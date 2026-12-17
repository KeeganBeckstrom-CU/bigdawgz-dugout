-- =====================================================================
-- Basepaths: "Forgot your PIN?" by email.
--
-- HOW TO RUN: Supabase > SQL Editor > paste all of this > Run.
-- Run it AFTER basepaths-pin.sql. Safe to run again.
-- Then deploy supabase/functions/pin-reset/index.ts (steps at its top).
--
--  * PINs are stored scrambled, so nobody can read an old one. The app
--    emails a 6-digit code instead, and the code lets them make a new PIN.
--  * The code goes only to the email on that account, works once, and
--    runs out after 15 minutes or 5 wrong tries.
--  * One email a minute and 5 a day per account.
-- =====================================================================

create table if not exists dg_pin_reset (
  account_id uuid primary key references dg_users(id) on delete cascade,
  code text,
  expires_at timestamptz,
  tries int not null default 0,
  sent_at timestamptz,
  day date,
  sent int not null default 0
);
alter table dg_pin_reset enable row level security;
revoke all on dg_pin_reset from anon, authenticated;
grant select, insert, update, delete on dg_pin_reset to service_role;

-- make a code. Only the pin-reset function can call this, because it returns the code.
create or replace function dz_pin_reset_begin(p_tok text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare u dg_users; r dg_pin_reset; b bytea; c text; d date := (now() at time zone 'America/Detroit')::date;
begin
  u := dg_user(p_tok);
  if u.kid or u.role = 'player' then raise exception 'parents_only'; end if;
  insert into dg_pin_reset(account_id) values (u.id) on conflict (account_id) do nothing;
  select * into r from dg_pin_reset where account_id = u.id for update;
  if r.sent_at > now() - interval '60 seconds' then raise exception 'code_wait'; end if;
  if r.day = d and r.sent >= 5 then raise exception 'code_limit'; end if;
  b := extensions.gen_random_bytes(4);
  c := lpad((((get_byte(b,0)::bigint << 24) + (get_byte(b,1) << 16) + (get_byte(b,2) << 8) + get_byte(b,3)) % 1000000)::text, 6, '0');
  update dg_pin_reset set code = extensions.crypt(c, extensions.gen_salt('bf')), expires_at = now() + interval '15 minutes', tries = 0,
    sent_at = now(), sent = case when r.day = d then r.sent + 1 else 1 end, day = d where account_id = u.id;
  return jsonb_build_object('email', u.email, 'name', u.name, 'code', c);
end $$;

-- the email didn't go out: drop the code so they can try again right away
create or replace function dz_pin_reset_undo(p_tok text) returns void
language plpgsql security definer set search_path = public, extensions as $$
declare u dg_users;
begin
  u := dg_user(p_tok);
  update dg_pin_reset set code = null, expires_at = null, sent_at = null where account_id = u.id;
end $$;

-- check the code (p_pin null), or check it and save the new PIN.
-- Misses come back as ok:false, not an exception, so the count is kept.
create or replace function dz_pin_reset(p_tok text, p_code text, p_pin text default null) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare u dg_users; r dg_pin_reset;
begin
  u := dg_user(p_tok);
  if u.kid or u.role = 'player' then raise exception 'parents_only'; end if;
  if p_pin is not null and p_pin !~ '^[0-9]{4}$' then raise exception 'bad_pin_format'; end if;
  select * into r from dg_pin_reset where account_id = u.id for update;
  if r.code is null or r.expires_at < now() or r.tries >= 5 then return jsonb_build_object('ok', false, 'err', 'code_expired'); end if;
  if r.code <> extensions.crypt(coalesce(p_code, ''), r.code) then
    update dg_pin_reset set tries = tries + 1 where account_id = u.id;
    return jsonb_build_object('ok', false, 'err', case when r.tries + 1 >= 5 then 'code_expired' else 'bad_reset_code' end);
  end if;
  if p_pin is not null then
    update dg_users set pin = extensions.crypt(p_pin, extensions.gen_salt('bf')), pin_fail = 0, pin_until = null where id = u.id;
    update dg_pin_reset set code = null, expires_at = null where account_id = u.id;
  end if;
  return jsonb_build_object('ok', true);
end $$;

revoke execute on function dz_pin_reset_begin(text), dz_pin_reset_undo(text), dz_pin_reset(text,text,text) from public, anon, authenticated;
grant execute on function dz_pin_reset_begin(text), dz_pin_reset_undo(text) to service_role;
grant execute on function dz_pin_reset(text,text,text) to anon, authenticated;

notify pgrst, 'reload schema';
