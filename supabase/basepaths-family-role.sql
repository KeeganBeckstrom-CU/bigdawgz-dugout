-- =====================================================================
-- Basepaths: "Family member" in the coach's role menu (Dec 20, 2026)
--
-- Roster and logins lets a coach change a login to Player, Parent or Coach.
-- This lets them also pick Family member: the team's existing 'fan' role
-- (grandparents, aunts, uncles... they see the team's schedule only).
-- Sibling needs nothing new here: it's a Player login marked as a sibling.
--
-- HOW TO RUN: Supabase > SQL Editor > paste all of this > Run.
-- Run it AFTER basepaths-fans.sql. Safe to run again.
-- It keeps the old dz_admin as dz_admin_base and puts a thin dz_admin in
-- front of it that handles only "role -> fan" and passes everything else on.
-- =====================================================================

do $$ begin
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                 where n.nspname = 'public' and p.proname = 'dz_admin_base') then
    alter function public.dz_admin(text, text, uuid, jsonb) rename to dz_admin_base;
  end if;
end $$;

create or replace function dz_admin(p_tok text, p_action text, p_uid uuid default null, p_val jsonb default null) returns jsonb
language plpgsql security definer set search_path = public, extensions as $$
declare a dg_accounts; t dg_accounts; v text := p_val #>> '{}';
begin
  if p_action = 'role' and v = 'fan' then
    a := dg_coach(p_tok);
    select * into t from dg_accounts where id = p_uid;
    if t.id is null then raise exception 'not_found'; end if;
    if t.role = 'coach' and (select count(*) from dg_accounts where role = 'coach' and status = 'active') <= 1 then raise exception 'last_coach'; end if;
    update dg_players set claimed_by = null where claimed_by = p_uid;
    delete from dg_links where parent_id = p_uid;
    update dg_accounts set role = 'fan' where id = p_uid;
    return jsonb_build_object('ok', true);
  end if;
  return dz_admin_base(p_tok, p_action, p_uid, p_val);
end $$;

revoke execute on function dz_admin_base(text, text, uuid, jsonb) from public, anon, authenticated;
grant execute on function dz_admin(text, text, uuid, jsonb) to anon, authenticated;
