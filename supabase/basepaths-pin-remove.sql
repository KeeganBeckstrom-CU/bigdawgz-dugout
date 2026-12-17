-- =====================================================================
-- Basepaths: let a grown-up remove their PIN.
--
-- HOW TO RUN: Supabase > SQL Editor > paste all of this > Run.
-- Run it AFTER basepaths-pin.sql (and again if you ever re-run that one).
-- Safe to run again.
--
--  * You have to type the PIN to remove it, so a kid can't. Wrong tries
--    count with the sign-in ones: five lock it for 5 minutes.
--  * Once removed, the app stops asking for a PIN until they add one again.
-- =====================================================================
alter table dg_users add column if not exists pin_off boolean not null default false;

create or replace function dz_pin_remove(p_tok text, p_pin text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare u dg_users; r jsonb;
begin
  u := dg_user(p_tok);
  r := dz_pin_check(p_tok, p_pin);
  if (r->>'ok')::boolean is not true then return r; end if;
  update dg_users set pin = null, pin_off = true, pin_fail = 0, pin_until = null where id = u.id;
  return jsonb_build_object('ok', true);
end $$;

-- profiles also say whether the grown-up chose to have no PIN
create or replace function dz_profiles(p_tok text) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare u dg_users;
begin
  u := dg_user(p_tok);
  return jsonb_build_object('me', jsonb_build_object('id', u.id, 'name', u.name, 'role', u.role, 'kid', u.kid, 'email', case when u.kid then split_part(u.email, '@', 1) else u.email end, 'pin', u.pin is not null, 'pin_off', u.pin is null and u.pin_off),
    'kids', coalesce((select jsonb_agg(jsonb_build_object('id', k.id, 'name', k.name, 'user', case when k.kid then split_part(k.email, '@', 1) else k.email end) order by k.name)
      from dg_users k where k.parent_id = u.id and k.consent_at is not null), '[]'::jsonb));
end $$;

grant execute on function dz_pin_remove(text,text), dz_profiles(text) to anon, authenticated;
notify pgrst, 'reload schema';
