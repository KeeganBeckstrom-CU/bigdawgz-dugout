-- =====================================================================
-- Basepaths: one player on two devices (Dec 27, 2026)
--
-- Before: every save replaced the player's whole record, so an older copy left open on a second device could erase what he
-- just earned on the first. Now each save raises a number in the record (_r). A device that sends an older number is told
-- so ("stale") and gets the newer record back; the app adds its own changes to it and saves again.
-- App versions from before Dec 27 send no number: they save as before until the player's first save from a new version,
-- and after that they can no longer overwrite it.
--
-- HOW TO RUN: Supabase -> SQL Editor -> paste -> Run. Safe to run again. To go back to an older app, also run the old
-- dz_sync from supabase/dugout-backend.sql.
-- =====================================================================
do $$
declare s text; old_ text := 'if p_doc is not null then update dg_players set doc = p_doc where id = pl.id; pl.doc := p_doc; end if;';
begin
  select pg_get_functiondef(p.oid) into s from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'dz_sync';
  if position('dg_doc_save' in s) > 0 then return; end if;
  if position(old_ in s) = 0 then raise exception 'dz_sync is not the version this file expects'; end if;
  s := replace(s, old_, 'if p_doc is not null then sv := dg_doc_save(pl.id, p_doc); pl.doc := sv->''doc''; end if;');
  s := replace(s, 'team jsonb;' || chr(10) || 'begin', 'team jsonb; sv jsonb;' || chr(10) || 'begin');
  s := replace(s, '''doc'', pl.doc, ''inbox'', dg_inbox_of(pl.id),', '''doc'', pl.doc, ''stale'', coalesce((sv->>''stale'')::boolean, false), ''inbox'', dg_inbox_of(pl.id),');
  if position('sv jsonb' in s) = 0 or position('''stale''' in s) = 0 then raise exception 'dz_sync could not be updated'; end if;
  execute s;
end $$;

create or replace function dg_doc_n(d jsonb) returns bigint language sql immutable as $$
  select case when jsonb_typeof(d->'_r') = 'number' then floor((d->>'_r')::numeric)::bigint else 0 end $$;

create or replace function dg_doc_save(p_player uuid, p_doc jsonb) returns jsonb language plpgsql security definer set search_path = public as $$
declare d jsonb;
begin
  if p_doc ? '_r' then
    update dg_players set doc = p_doc || jsonb_build_object('_r', dg_doc_n(p_doc) + 1) where id = p_player and dg_doc_n(doc) = dg_doc_n(p_doc) returning doc into d;
  else   -- an app from before Dec 27
    update dg_players set doc = p_doc where id = p_player and not coalesce(doc ? '_r', false) returning doc into d;
  end if;
  if d is not null then return jsonb_build_object('doc', d, 'stale', false); end if;
  select doc into d from dg_players where id = p_player;
  return jsonb_build_object('doc', d, 'stale', true);
end $$;
revoke execute on function dg_doc_save(uuid, jsonb), dg_doc_n(jsonb) from public, anon, authenticated;
