-- One time only, Dec 27, 2026 (Keegan: "just fill the packs with cards that we have now", "lets just reset all XP").
-- Run after basepaths-two-devices.sql and basepaths-team-cards.sql, once the new app is live. Big Dawgz only.
-- Everything it changes is copied to dg_backup_dec27 first. Running it again does nothing.
do $$
declare o uuid;
begin
  if to_regclass('public.dg_backup_dec27') is not null then raise exception 'already done'; end if;
  select id into strict o from dg_orgs where name = 'Big Dawgz' and exists (select 1 from dg_players_all p where p.org_id = dg_orgs.id);
  create table public.dg_backup_dec27 as
    select 'player' what, id::text id, doc body, now() at from dg_players_all where org_id = o
    union all select 'inbox', aid, to_jsonb(i), now() from dg_inbox_all i where org_id = o and item->>'kind' = 'coins'
    union all select 'photo', id, meta, now() from dg_tcard where org_id = o;
  alter table public.dg_backup_dec27 enable row level security;
  revoke all on public.dg_backup_dec27 from public, anon, authenticated;
  -- bonus XP nobody has picked up yet
  delete from dg_inbox_all i using dg_players_all p where p.id = i.player_id and i.org_id = o and i.item->>'kind' = 'coins' and not coalesce(p.doc->'got' ? i.aid, false);
  -- everyone's XP, earned and to spend. Badges, streaks, drill history and lessons stay.
  update dg_players_all set doc = (doc - 'coins' - 'earn') || jsonb_build_object('xp', 0, 'bank', 0, '_r', dg_doc_n(doc) + 1) where org_id = o and doc is not null;
  -- the photos that are there now: all 13 cards into packs
  update dg_tcard set meta = meta || jsonb_build_object('pk', jsonb_build_array('flagship','stickers','trails','stamp','print','panels','synth','cover','select','blueprint','closer','tagged','dogtag')) where org_id = o and not meta ? 'pk';
end $$;
