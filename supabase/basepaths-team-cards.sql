-- =====================================================================
-- Basepaths: team cards: photos, packs, binder, marketplace, trades
-- (Dec 20, 22, 24 and 26, 2026)
--
-- Anyone on a team (coach, parent, player) uploads a photo of themselves
-- (a parent can also do it for their own player). The phone cuts the person
-- out of the photo and the app turns that into a set of cards. This table
-- holds each cut-out picture and who it is.
--
--  * A player can add cards for their own player only.
--  * A parent can add cards for themselves and for players linked to them.
--  * A coach can add or remove anyone's.
--  * Only people on the team can load the pictures.
--  * 120 pictures a team, 4 per person, 700 KB each.
--
-- Part 2 (Dec 22) is the card game. The database, not the phone, decides what
-- comes out of a pack, who owns each card and who can afford what:
--  * Players buy packs, buy from each other and sell back with XP they earned.
--    There is no real money anywhere in this.
--  * Numbered cards are really limited: one Black 1/1, five Reds, and so on.
--  * XP moves through dg_inbox (kind 'tcx'), like homework does, so it can't
--    be counted twice or lost if a phone dies halfway.
--  * If someone removes their photo, every card made from it goes away, and
--    whoever held one gets its sell-back XP.
--  * The coach's switches: team doc tc.pub (packs) and tc.mkt (market, on
--    unless it is false). A coach can take down any listing.
--
-- Part 3 (Dec 24) is the season pass (assets/season-pass.js). A player moves one stop for finishing a day's
-- homework; the stops are in his own save (doc.sp). Packs along the way are handed out here, once each:
--  * The coach turns it on: team doc tc.sp = {on, start, goal}. A new start date is a new season.
--  * A stop can't be claimed before the player could have reached it (6 a week at most).
--  * Coach's Awards go out as inbox notes (kind 'spa') with a reason from a fixed list.
--
-- Dec 26: a photo's cards go into packs only when someone taps "Add to packs" (meta.pk = the designs that are in).
--  * Until then only the person, their parent and the coaches can load that picture.
--  * Five kinds of pack (dg_tc_pack), one free pack for each day of finished homework, 5 doubles for a pack,
--    and packs a coach hands out (inbox kind 'tcgift').
--
-- HOW TO RUN: Supabase > SQL Editor > paste all of this > Run.
-- Run it AFTER basepaths-orgs.sql. Safe to run again.
-- =====================================================================

create table if not exists dg_tcard (
  org_id uuid not null references dg_orgs(id) on delete cascade,
  id text not null check (id ~ '^[a-z0-9]{6,24}$'),
  who text not null,                       -- 'p:<player id>' or 'u:<account id>' (a coach or parent)
  meta jsonb not null default '{}'::jsonb, -- name, number, position and where the cut-out sits on the card
  img text not null,
  by_id uuid not null,
  at timestamptz not null default now(),
  primary key (org_id, id)
);
create index if not exists dg_tcard_who_ix on dg_tcard(org_id, who);
alter table dg_tcard enable row level security;
revoke all on dg_tcard from public, anon, authenticated;

-- may this account add or change cards for this person?
create or replace function dg_tcard_can(a dg_accounts, p_who text) returns boolean
language plpgsql stable security definer set search_path = public as $$
begin
  if a.status <> 'active' then return false; end if;
  if a.role = 'coach' then return p_who ~ '^(p|u):[0-9a-f-]{36}$'; end if;
  if p_who = 'u:' || a.id::text then return a.role in ('parent', 'coach'); end if;
  if a.role = 'player' then return exists (select 1 from dg_players pl where pl.claimed_by = a.id and p_who = 'p:' || pl.id::text); end if;
  if a.role = 'parent' then return exists (select 1 from dg_links l where l.parent_id = a.id and l.status = 'active' and p_who = 'p:' || l.player_id::text); end if;
  return false;
end $$;
revoke execute on function dg_tcard_can(dg_accounts, text) from public, anon, authenticated;

-- add a picture (p_img set) or change its details (p_img null)
create or replace function dz_tcard_put(p_tok text, p_id text, p_who text, p_meta jsonb, p_img text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare a dg_accounts; old dg_tcard; m jsonb := coalesce(p_meta, '{}'::jsonb);
begin
  a := dg_me(p_tok);
  if p_id !~ '^[a-z0-9]{6,24}$' then raise exception 'bad_id'; end if;
  if length(m::text) > 2400 then raise exception 'bad_meta'; end if;
  select * into old from dg_tcard where org_id = dg_org() and id = p_id;
  if old.id is not null then
    if not (dg_tcard_can(a, old.who) and dg_tcard_can(a, p_who)) then raise exception 'not_yours'; end if;
    update dg_tcard set who = p_who, meta = m, img = coalesce(p_img, img), at = now() where org_id = dg_org() and id = p_id;
    return jsonb_build_object('ok', true);
  end if;
  if not dg_tcard_can(a, p_who) then raise exception 'not_yours'; end if;
  if p_img is null or p_img !~ '^data:image/(png|webp|jpeg);base64,[A-Za-z0-9+/=]+$' then raise exception 'bad_image'; end if;
  if length(p_img) > 950000 then raise exception 'image_too_big'; end if;
  if (select count(*) from dg_tcard where org_id = dg_org() and who = p_who) >= 4 then raise exception 'too_many_for_one'; end if;
  if (select count(*) from dg_tcard where org_id = dg_org()) >= 120 then raise exception 'too_many_images'; end if;
  insert into dg_tcard(org_id, id, who, meta, img, by_id) values (dg_org(), p_id, p_who, m, p_img, a.id);
  return jsonb_build_object('ok', true);
end $$;

-- ---------------------------------------------------------------------
-- Part 2: who owns which card
-- ---------------------------------------------------------------------
create table if not exists dg_tc_own (
  u uuid primary key default gen_random_uuid(),
  org_id uuid not null references dg_orgs(id) on delete cascade,
  player_id uuid not null references dg_players_all(id) on delete cascade,
  d text not null check (d ~ '^[a-z]{2,16}$'),     -- the design
  photo text not null,                             -- dg_tcard.id
  par text not null default 'base',
  sn int not null default 0,                       -- 0 = not numbered
  at timestamptz not null default now(),
  foreign key (org_id, photo) references dg_tcard(org_id, id) on delete cascade
);
create index if not exists dg_tc_own_pl on dg_tc_own(player_id);
create unique index if not exists dg_tc_own_sn on dg_tc_own(org_id, photo, d, par, sn) where sn > 0;

create table if not exists dg_tc_mkt (                -- cards for sale right now
  u uuid primary key references dg_tc_own(u) on delete cascade,
  org_id uuid not null references dg_orgs(id) on delete cascade,
  player_id uuid not null references dg_players_all(id) on delete cascade,
  price int not null check (price between 1 and 100000),
  at timestamptz not null default now()
);
create index if not exists dg_tc_mkt_org on dg_tc_mkt(org_id);

create table if not exists dg_tc_offer (              -- trade offers
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references dg_orgs(id) on delete cascade,
  from_player uuid not null references dg_players_all(id) on delete cascade,
  to_player uuid not null references dg_players_all(id) on delete cascade,
  give uuid[] not null,
  want uuid[] not null,
  status text not null default 'open' check (status in ('open','done','declined','cancelled')),
  at timestamptz not null default now(),
  done_at timestamptz
);
create index if not exists dg_tc_offer_org on dg_tc_offer(org_id, status);

create table if not exists dg_tc_log (                -- packs, sales, trades: prices and the coach's view
  id bigint generated always as identity primary key,
  org_id uuid not null references dg_orgs(id) on delete cascade,
  at timestamptz not null default now(),
  kind text not null,                              -- pack | sale | back | trade
  player_id uuid references dg_players_all(id) on delete cascade,   -- who opened / bought / sold back
  other_id uuid references dg_players_all(id) on delete cascade,    -- who sold
  card text not null default '', par text not null default '', sn int not null default 0,
  xp int not null default 0,
  hit boolean not null default false
);
create index if not exists dg_tc_log_org on dg_tc_log(org_id, kind, id desc);
create index if not exists dg_tc_log_pl on dg_tc_log(player_id, kind, id desc);

create table if not exists dg_sp_claim (               -- season pass packs already handed out
  org_id uuid not null references dg_orgs(id) on delete cascade,
  player_id uuid not null references dg_players_all(id) on delete cascade,
  season text not null, what text not null,         -- s6 = stop 6, m9 = a mystery pack at stop 9, t1 = the team reached first
  at timestamptz not null default now(),
  primary key (player_id, season, what)
);
alter table dg_sp_claim enable row level security;
revoke all on dg_sp_claim from public, anon, authenticated;

alter table dg_tc_own enable row level security;
alter table dg_tc_mkt enable row level security;
alter table dg_tc_offer enable row level security;
alter table dg_tc_log enable row level security;
revoke all on dg_tc_own, dg_tc_mkt, dg_tc_offer, dg_tc_log from public, anon, authenticated;

-- deleting an account or taking a player off the roster deletes their photos, and every card made from them
create or replace function dg_tcard_person_gone() returns trigger language plpgsql security definer set search_path = public as $$
begin delete from dg_tcard where who = (case when tg_table_name = 'dg_users' then 'u:' else 'p:' end) || old.id::text; return old; end $$;
drop trigger if exists dg_tcard_user_gone on dg_users;
create trigger dg_tcard_user_gone after delete on dg_users for each row execute function dg_tcard_person_gone();
drop trigger if exists dg_tcard_player_gone on dg_players_all;
create trigger dg_tcard_player_gone after delete on dg_players_all for each row execute function dg_tcard_person_gone();
revoke execute on function dg_tcard_person_gone() from public, anon, authenticated;

-- the designs and how rare each one is (same list as assets/card-art.js)
create or replace function dg_tc_kind(p_d text) returns text language sql immutable as $$
  select case p_d when 'flagship' then 'base'
    when 'stickers' then 'insert' when 'trails' then 'insert' when 'stamp' then 'insert' when 'print' then 'insert'
    when 'panels' then 'rare' when 'synth' then 'rare' when 'cover' then 'rare' when 'select' then 'rare' when 'blueprint' then 'rare'
    when 'closer' then 'case' when 'tagged' then 'case' when 'dogtag' then 'case' end $$;
create or replace function dg_tc_designs(p_kind text) returns text[] language sql immutable as $$
  select case p_kind when 'base' then array['flagship'] when 'insert' then array['stickers','trails','stamp','print']
    when 'rare' then array['panels','synth','cover','select','blueprint'] else array['closer','tagged','dogtag'] end $$;
create or replace function dg_tc_run(p_par text) returns int language sql immutable as $$
  select case p_par when 'purple' then 299 when 'gold' then 50 when 'orange' then 25 when 'red' then 5 when 'black' then 1 else 0 end $$;
-- what a card sells back for. The highest price allowed on the market is 25 times this.
create or replace function dg_tc_worth(p_d text, p_par text) returns int language sql immutable as $$
  select (case dg_tc_kind(p_d) when 'base' then 10 when 'insert' then 20 when 'rare' then 45 when 'case' then 120 else 0 end
    * case p_par when 'purple' then 2 when 'gold' then 4 when 'orange' then 6 when 'red' then 12 when 'black' then 30 else 1 end)::int $$;

-- one team's card moves happen one at a time, so two people can't buy the same card
create or replace function dg_tc_lock() returns void language plpgsql as $$
begin perform pg_advisory_xact_lock(hashtext('tc' || dg_org()::text)); end $$;
create or replace function dg_sp() returns jsonb language sql stable security definer set search_path = public as $$
  select case when doc->'tc'->'sp'->>'on' = 'true' and doc->'tc'->'sp'->>'start' ~ '^\d{4}-\d\d-\d\d$' then doc->'tc'->'sp' end from dg_team limit 1 $$;
-- pub = packs can be bought with XP. The market can be open with that or with the season pass.
create or replace function dg_tc_on(p_what text) returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select case when p_what = 'pub' then (doc->'tc'->>'pub') = 'true' else ((doc->'tc'->>'pub') = 'true' or dg_sp() is not null) and coalesce(doc->'tc'->>'mkt', 'true') <> 'false' end from dg_team limit 1), false) $$;

-- XP a player really has: what his phone saved, plus card XP it hasn't picked up yet
create or replace function dg_tc_bank(p_player uuid) returns int language sql stable security definer set search_path = public as $$
  select greatest(0, floor(coalesce((select case when jsonb_typeof(p.doc->'bank') = 'number' then (p.doc->>'bank')::numeric when jsonb_typeof(p.doc->'coins') = 'number' then (p.doc->>'coins')::numeric else 0 end from dg_players p where p.id = p_player), 0)
    + coalesce((select sum((i.item->>'n')::numeric) from dg_inbox i where i.player_id = p_player and i.item->>'kind' = 'tcx'
        and not coalesce((select p.doc->'tcg' from dg_players p where p.id = p_player), '{}'::jsonb) ? i.aid), 0)))::int $$;
create or replace function dg_tc_pay(p_player uuid, p_n int, p_t text) returns jsonb language plpgsql security definer set search_path = public as $$
declare k text := 'tcx-' || gen_random_uuid(); it jsonb := jsonb_build_object('kind', 'tcx', 'n', p_n, 't', left(coalesce(p_t, ''), 120), 'at', current_date);
begin
  -- tidy: card XP this phone picked up more than two weeks ago
  delete from dg_inbox i where i.player_id = p_player and i.item->>'kind' = 'tcx' and i.at < now() - interval '14 days'
    and coalesce((select p.doc->'tcg' from dg_players p where p.id = p_player), '{}'::jsonb) ? i.aid;
  insert into dg_inbox(aid, player_id, item) values (k, p_player, it);
  return it || jsonb_build_object('aid', k);
end $$;
-- a card is spoken for: cancel other offers that use it, and take it off the market
create or replace function dg_tc_free(p_u uuid[]) returns void language plpgsql security definer set search_path = public as $$
begin
  delete from dg_tc_mkt where u = any(p_u);
  update dg_tc_offer set status = 'cancelled', done_at = now() where org_id = dg_org() and status = 'open' and (give && p_u or want && p_u);
end $$;
create or replace function dg_tc_name(p_player uuid) returns text language sql stable security definer set search_path = public as $$ select coalesce((select name from dg_players where id = p_player), 'A teammate') $$;
create or replace function dg_tc_j(o dg_tc_own) returns jsonb language sql immutable as $$
  select jsonb_build_object('u', o.u, 'id', 'tc:' || o.d || '-' || o.photo, 'par', o.par, 'sn', case when o.sn > 0 then o.sn || '/' || dg_tc_run(o.par) else '' end, 'at', o.at::date) $$;

-- a photo is being removed: everyone holding a card made from it gets the sell-back XP
create or replace function dg_tc_photo_gone(p_photo text) returns void language plpgsql security definer set search_path = public as $$
declare r record; us uuid[];
begin
  perform dg_tc_lock();
  select array_agg(u) into us from dg_tc_own where org_id = dg_org() and photo = p_photo;
  if us is null then return; end if;
  perform dg_tc_free(us);
  for r in select player_id, sum(dg_tc_worth(d, par))::int n, count(*) c from dg_tc_own where u = any(us) group by player_id loop
    perform dg_tc_pay(r.player_id, r.n, r.c || case when r.c = 1 then ' card was' else ' cards were' end || ' retired because the photo was removed');
  end loop;
end $$;

create or replace function dz_tcard_del(p_tok text, p_id text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare a dg_accounts; old dg_tcard;
begin
  a := dg_me(p_tok);
  select * into old from dg_tcard where org_id = dg_org() and id = p_id;
  if old.id is null then return jsonb_build_object('ok', true); end if;
  if not (old.by_id = a.id or dg_tcard_can(a, old.who)) then raise exception 'not_yours'; end if;
  perform dg_tc_photo_gone(p_id);
  delete from dg_tcard where org_id = dg_org() and id = p_id;
  return jsonb_build_object('ok', true);
end $$;

-- who may see a photo: the coaches, the person's own family, whoever added it, and the whole team once it is in packs
-- (or once somebody holds a card made from it)
create or replace function dg_tcard_see(a dg_accounts, p_id text, p_who text, p_by uuid, p_meta jsonb) returns boolean
language sql stable security definer set search_path = public as $$
  select a.role = 'coach' or p_by = a.id or (jsonb_typeof(p_meta->'pk') = 'array' and p_meta->'pk' <> '[]'::jsonb) or dg_tcard_can(a, p_who)
    or exists (select 1 from dg_tc_own o where o.org_id = dg_org() and o.photo = p_id) $$;
revoke execute on function dg_tcard_see(dg_accounts, text, text, uuid, jsonb) from public, anon, authenticated;

-- everyone on the team: the list (no pictures), and pictures by id (12 at a time)
create or replace function dz_tcard_list(p_tok text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare a dg_accounts;
begin
  a := dg_me(p_tok);
  if a.status <> 'active' then raise exception 'not_active'; end if;
  return jsonb_build_object('me', a.id, 'ph', coalesce((select jsonb_agg(t.meta || jsonb_build_object('id', t.id, 'who', t.who, 'by', t.by_id,
      'w', case when p.id is not null then jsonb_build_object('n', p.name, 'num', p.num, 'pos', p.pos) end) order by t.at)   -- a player's phone only knows himself, so names come along
    from dg_tcard t left join dg_players p on t.who = 'p:' || p.id::text where t.org_id = dg_org() and dg_tcard_see(a, t.id, t.who, t.by_id, t.meta)), '[]'::jsonb));
end $$;

create or replace function dz_tcard_get(p_tok text, p_ids text[]) returns jsonb
language plpgsql security definer set search_path = public as $$
declare a dg_accounts;
begin
  a := dg_me(p_tok);
  if a.status <> 'active' then raise exception 'not_active'; end if;
  return jsonb_build_object('imgs', coalesce((select jsonb_object_agg(i.id, i.img)
    from (select id, img from dg_tcard where org_id = dg_org() and id = any(p_ids[1:12]) and dg_tcard_see(a, id, who, by_id, meta)) i), '{}'::jsonb));
end $$;

grant execute on function dz_tcard_put(text, text, text, jsonb, text), dz_tcard_del(text, text), dz_tcard_list(text), dz_tcard_get(text, text[]) to anon, authenticated;

-- ---------------------------------------------------------------------
-- Part 2: packs, market, trades
-- ---------------------------------------------------------------------
-- everything the card screens need, in one call
create or replace function dz_tc_state(p_tok text) returns jsonb language plpgsql security definer set search_path = public as $$
declare a dg_accounts; me uuid; since int; out jsonb;
begin
  a := dg_me(p_tok);
  if a.status <> 'active' then raise exception 'not_active'; end if;
  if a.role not in ('player', 'coach', 'parent') then raise exception 'not_active'; end if;
  if a.role = 'player' then select id into me from dg_players where claimed_by = a.id; end if;
  delete from dg_tc_mkt where org_id = dg_org() and at < now() - interval '21 days';   -- old listings go back to the binder
  update dg_tc_offer set status = 'cancelled', done_at = now() where org_id = dg_org() and status = 'open' and at < now() - interval '7 days';
  out := jsonb_build_object('me', me, 'pub', dg_tc_on('pub'), 'mkt', dg_tc_on('mkt'),
    'sale', coalesce((select jsonb_agg(dg_tc_j(o) || jsonb_build_object('price', m.price, 'by', m.player_id, 'bn', p.name, 'on', m.at) order by m.at desc)
      from dg_tc_mkt m join dg_tc_own o on o.u = m.u join dg_players p on p.id = m.player_id where m.org_id = dg_org()), '[]'::jsonb),
    'log', coalesce((select jsonb_agg(jsonb_build_object('k', l.kind, 'card', l.card, 'par', l.par, 'sn', l.sn, 'xp', l.xp, 'who', dg_tc_name(l.player_id), 'from', dg_tc_name(l.other_id), 'at', l.at) order by l.id desc)
      from (select * from dg_tc_log where org_id = dg_org() and kind in ('sale', 'trade') and at > now() - interval '60 days' order by id desc limit 60) l), '[]'::jsonb),
    'offers', coalesce((select jsonb_agg(jsonb_build_object('id', t.id, 'from', t.from_player, 'to', t.to_player, 'fn', dg_tc_name(t.from_player), 'tn', dg_tc_name(t.to_player), 'status', t.status, 'at', t.at,
        'give', coalesce((select jsonb_agg(dg_tc_j(o)) from dg_tc_own o where o.u = any(t.give)), '[]'::jsonb), 'want', coalesce((select jsonb_agg(dg_tc_j(o)) from dg_tc_own o where o.u = any(t.want)), '[]'::jsonb)) order by t.at desc)
      from (select * from dg_tc_offer x where x.org_id = dg_org() and (a.role = 'coach' or me in (x.from_player, x.to_player)) and (x.status = 'open' or x.at > now() - interval '7 days') order by x.at desc limit 40) t), '[]'::jsonb),
    'team', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'n', p.name, 'num', p.num, 'c', (select count(*) from dg_tc_own o where o.player_id = p.id)) order by p.name)
      from dg_players p where p.claimed_by is not null and not p.sample), '[]'::jsonb));
  if dg_sp() is not null then
    out := out || jsonb_build_object('sp', jsonb_build_object('team', dg_sp_team(dg_sp()), 'goal', dg_sp_goal(dg_sp()),
      'had', coalesce((select jsonb_agg(what) from dg_sp_claim where player_id = me and season = dg_sp()->>'start'), '[]'::jsonb)));
  end if;
  if me is not null then
    select count(*) into since from dg_tc_log where player_id = me and kind = 'pack' and card in ('', 'hw', 'swap', 'gift') and id > coalesce((select max(id) from dg_tc_log where player_id = me and kind = 'pack' and card in ('', 'hw', 'swap', 'gift') and hit), 0);
    out := out || jsonb_build_object('bank', dg_tc_bank(me), 'since', since,
      'free', not exists (select 1 from dg_tc_log where player_id = me and kind = 'pack' and card = ''),
      'hw', dg_tc_hwday(me),
      'gifts', coalesce((select jsonb_agg(jsonb_build_object('id', i.aid, 't', i.item->>'t') order by i.at) from dg_inbox i where i.player_id = me and i.item->>'kind' = 'tcgift'
        and not exists (select 1 from dg_sp_claim c where c.player_id = me and c.season = 'gift' and c.what = i.aid)), '[]'::jsonb),
      'own', coalesce((select jsonb_agg(dg_tc_j(o) order by o.at desc) from dg_tc_own o where o.player_id = me), '[]'::jsonb));
  end if;
  return out;
end $$;

-- the day of finished homework that still has a pack waiting (the phone saves the day as doc.dayPack), or null
create or replace function dg_tc_hwday(p_player uuid) returns text language sql stable security definer set search_path = public as $$
  select d from (select p.doc->>'dayPack' d from dg_players p where p.id = p_player) x
  where d ~ '^\d{4}-\d\d-\d\d$' and d between (current_date - 7)::text and (current_date + 1)::text
    and not exists (select 1 from dg_sp_claim c where c.player_id = p_player and c.season = 'hw' and c.what = d) $$;

-- the packs: cards in each, price in XP (same list as PK in assets/card-shop.js)
create or replace function dg_tc_pack(p_kind text) returns int[] language sql immutable as $$
  select case p_kind when 'team' then array[4, 300] when 'starter' then array[2, 150] when 'mate' then array[3, 400]
    when 'color' then array[3, 500] when 'hit' then array[4, 750] end $$;

-- what comes out of a pack. Only cards that were added to packs can come out.
--   team:    4 cards, one base at most, a case hit at least once in 10 packs
--   starter: 2 cards, mostly base and inserts
--   mate:    3 cards of one person (p_who)
--   color:   3 cards, every one colored and numbered
--   hit:     4 cards, a case hit for sure
-- p_src is where it came from, for the log: '' bought or free, hw homework, swap doubles, gift coach or Live, pass season pass
create or replace function dg_tc_roll2(pl dg_players, p_xp int, p_kind text, p_who text, p_src text) returns jsonb language plpgsql security definer set search_path = public as $$
declare since int := 0; got jsonb := '[]'::jsonb; i int; n int := (dg_tc_pack(p_kind))[1]; r numeric; k text; ph text; d_ text; par_ text; sn_ int; run_ int; o dg_tc_own; base_ boolean := false; hit_ boolean := false; seen text[] := '{}'; all_ text[]; team_ boolean := p_kind = 'team';
begin
  -- every card that is in packs right now, as 'design|photo'
  select array_agg(x.d || '|' || t.id) into all_ from dg_tcard t cross join lateral jsonb_array_elements_text(case when jsonb_typeof(t.meta->'pk') = 'array' then t.meta->'pk' else '[]'::jsonb end) x(d)
    where t.org_id = dg_org() and dg_tc_kind(x.d) is not null and (p_who is null or t.who = p_who);
  if all_ is null then raise exception 'no_cards'; end if;
  if p_kind = 'hit' and not exists (select 1 from unnest(all_) u where dg_tc_kind(split_part(u, '|', 1)) = 'case') then raise exception 'no_hits'; end if;
  if team_ then
    select count(*) into since from dg_tc_log where player_id = pl.id and kind = 'pack' and card in ('', 'hw', 'swap', 'gift') and id > coalesce((select max(id) from dg_tc_log where player_id = pl.id and kind = 'pack' and card in ('', 'hw', 'swap', 'gift') and hit), 0);
  end if;
  for i in 1..n loop
    r := random() * 100;
    if p_kind = 'starter' then k := case when r < 40 then 'base' when r < 90 then 'insert' when r < 99 then 'rare' else 'case' end;
    else k := case when r < 18 then 'base' when r < 62 then 'insert' when r < 90 then 'rare' else 'case' end;
      if k = 'base' and base_ then k := 'insert'; end if;             -- never two base cards in a pack
    end if;
    if i = n and not hit_ and (p_kind = 'hit' or team_ and since >= 9) then k := 'case'; end if;
    -- one of that kind, not already in this pack; if there is none, any other card; if that is all of them, a double
    select u into d_ from unnest(all_) u order by (dg_tc_kind(split_part(u, '|', 1)) = k and not u = any(seen)) desc, (not u = any(seen)) desc, random() limit 1;
    seen := seen || d_; ph := split_part(d_, '|', 2); d_ := split_part(d_, '|', 1); k := dg_tc_kind(d_);
    if k = 'base' then base_ := true; end if; if k = 'case' then hit_ := true; end if;
    r := random() * 100;
    if p_kind = 'color' then par_ := case when r < 60 then 'purple' when r < 85 then 'gold' when r < 95 then 'orange' when r < 99 then 'red' else 'black' end;
    else par_ := case when r < 78 then 'base' when r < 90 then 'purple' when r < 96 then 'gold' when r < 98.5 then 'orange' when r < 99.7 then 'red' else 'black' end; end if;
    sn_ := 0;
    loop
      run_ := dg_tc_run(par_); exit when run_ = 0;
      select g into sn_ from generate_series(1, run_) g where not exists (select 1 from dg_tc_own x where x.org_id = dg_org() and x.photo = ph and x.d = d_ and x.par = par_ and x.sn = g) order by random() limit 1;
      exit when sn_ is not null;
      sn_ := 0; par_ := case when p_kind = 'color' then case par_ when 'black' then 'red' when 'red' then 'orange' when 'orange' then 'gold' when 'gold' then 'purple' else 'base' end else 'base' end;   -- that run is all pulled
    end loop;
    insert into dg_tc_own(org_id, player_id, d, photo, par, sn) values (dg_org(), pl.id, d_, ph, par_, sn_) returning * into o;
    got := got || dg_tc_j(o);
  end loop;
  insert into dg_tc_log(org_id, kind, player_id, card, xp, hit) values (dg_org(), 'pack', pl.id, case when p_src = '' and not team_ then p_kind else p_src end, p_xp, hit_);
  return got;
end $$;
drop function if exists dg_tc_roll(dg_players, int);

-- buy a pack with XP. The first Team Pack is free. p_who: the person for a Pick a Player pack ('p:<player>' or 'u:<account>').
drop function if exists dz_tc_open(text);
create or replace function dz_tc_open(p_tok text, p_kind text default 'team', p_who text default null) returns jsonb language plpgsql security definer set search_path = public as $$
declare pl dg_players; free_ boolean; cost int := (dg_tc_pack(p_kind))[2]; pay jsonb; got jsonb;
begin
  pl := dg_duel_me(p_tok); perform dg_tc_lock();
  if not dg_tc_on('pub') then raise exception 'packs_off'; end if;
  if cost is null then raise exception 'bad_pack'; end if;
  if p_kind = 'mate' and p_who is null then raise exception 'pick_who'; end if;
  if (select count(*) from dg_tc_log where player_id = pl.id and kind = 'pack' and at > now() - interval '1 day') >= 40 then raise exception 'slow_down'; end if;
  free_ := p_kind = 'team' and not exists (select 1 from dg_tc_log where player_id = pl.id and kind = 'pack' and card = '');
  if not free_ and dg_tc_bank(pl.id) < cost then raise exception 'not_enough'; end if;
  got := dg_tc_roll2(pl, case when free_ then 0 else cost end, p_kind, case when p_kind = 'mate' then p_who end, '');
  if not free_ then pay := dg_tc_pay(pl.id, -cost, ''); end if;
  return jsonb_build_object('cards', got, 'pay', pay);
end $$;

-- a Team Pack for finishing the day's homework, one for each day
create or replace function dz_tc_hw(p_tok text) returns jsonb language plpgsql security definer set search_path = public as $$
declare pl dg_players; d text;
begin
  pl := dg_duel_me(p_tok); perform dg_tc_lock();
  if not dg_tc_on('pub') then raise exception 'packs_off'; end if;
  d := dg_tc_hwday(pl.id); if d is null then raise exception 'had_it'; end if;
  insert into dg_sp_claim(org_id, player_id, season, what) values (dg_org(), pl.id, 'hw', d);
  return jsonb_build_object('cards', dg_tc_roll2(pl, 0, 'team', null, 'hw'));
end $$;

-- five plain doubles for a Team Pack. One copy of every card always stays in the binder.
create or replace function dz_tc_swap(p_tok text, p_u uuid[]) returns jsonb language plpgsql security definer set search_path = public as $$
declare pl dg_players;
begin
  pl := dg_duel_me(p_tok); perform dg_tc_lock();
  if not dg_tc_on('pub') then raise exception 'packs_off'; end if;
  if coalesce(array_length(p_u, 1), 0) <> 5 or (select count(distinct x) from unnest(p_u) x) <> 5 then raise exception 'need_five'; end if;
  if (select count(*) from dg_tc_own where player_id = pl.id and u = any(p_u)) <> 5 then raise exception 'not_yours'; end if;
  if exists (select 1 from dg_tc_own o where o.u = any(p_u) and (o.par <> 'base' or not exists (select 1 from dg_tc_own k where k.player_id = pl.id and k.d = o.d and k.photo = o.photo and not k.u = any(p_u)))) then raise exception 'not_double'; end if;
  perform dg_tc_free(p_u);
  delete from dg_tc_own where u = any(p_u);
  return jsonb_build_object('cards', dg_tc_roll2(pl, 0, 'team', null, 'swap'));
end $$;

-- a coach hands out Team Packs: to one player, or to everyone on the team (p_player null)
create or replace function dz_tc_give(p_tok text, p_player uuid default null) returns jsonb language plpgsql security definer set search_path = public as $$
declare a dg_accounts; n int;
begin
  a := dg_me(p_tok); if a.role <> 'coach' or a.status <> 'active' then raise exception 'coach_only'; end if; perform dg_tc_lock();
  if not dg_tc_on('pub') then raise exception 'packs_off'; end if;
  if (select count(*) from dg_inbox i join dg_players p on p.id = i.player_id where i.item->>'kind' = 'tcgift' and i.at > now() - interval '1 day') >= 60 then raise exception 'slow_down'; end if;
  insert into dg_inbox(aid, player_id, item) select 'tcg-' || gen_random_uuid(), p.id, jsonb_build_object('kind', 'tcgift', 't', 'From your coach', 'at', current_date)
    from dg_players p where not p.sample and p.claimed_by is not null and (p_player is null or p.id = p_player);
  get diagnostics n = row_count; if n = 0 then raise exception 'bad_player'; end if;
  return jsonb_build_object('ok', true, 'n', n);
end $$;

-- ---------------------------------------------------------------------
-- Part 3: the season pass
-- ---------------------------------------------------------------------
-- how many stops a save shows for this season, but never more than a player could have earned by now
create or replace function dg_sp_n(p_doc jsonb, p_sp jsonb) returns int language sql stable as $$
  select case when p_sp is null or p_doc->'sp'->>'y' is distinct from p_sp->>'start' or jsonb_typeof(p_doc->'sp'->'n') <> 'number' then 0
    else greatest(0, least(72, floor((p_doc->'sp'->>'n')::numeric)::int, 6 * (1 + greatest(0, (current_date + 1 - (p_sp->>'start')::date) / 7)))) end $$;
create or replace function dg_sp_goal(p_sp jsonb) returns int language sql stable as $$
  select greatest(1, case when jsonb_typeof(p_sp->'goal') = 'number' then least(5000, (p_sp->>'goal')::numeric)::int else 120 end) $$;
create or replace function dg_sp_team(p_sp jsonb) returns int language sql stable security definer set search_path = public as $$
  select coalesce(sum(dg_sp_n(doc, p_sp)), 0)::int from dg_players where not sample $$;

-- a pack from the pass: s<stop>, m<stop> (mystery) or t<base> (the whole team got there)
create or replace function dz_tc_pass(p_tok text, p_what text) returns jsonb language plpgsql security definer set search_path = public as $$
declare pl dg_players; sp jsonb; k int; got jsonb;
begin
  pl := dg_duel_me(p_tok); perform dg_tc_lock(); sp := dg_sp();
  if sp is null then raise exception 'pass_off'; end if;
  if p_what is null or p_what !~ '^[smt][0-9]{1,2}$' then raise exception 'bad_stop'; end if; k := substr(p_what, 2)::int;
  if left(p_what, 1) = 't' then
    if k not between 1 and 4 or dg_sp_team(sp) < dg_sp_goal(sp) * k then raise exception 'not_yet'; end if;
  else
    if k not between 1 and 72 or dg_sp_n(pl.doc, sp) < k then raise exception 'not_yet'; end if;
    if left(p_what, 1) = 's' and (k - 1) % 18 not in (0, 5, 11, 17) then raise exception 'bad_stop'; end if;
    if left(p_what, 1) = 'm' and ((k - 1) % 18 in (0, 2, 4, 5, 8, 11, 12, 14, 17)
      or (select count(*) from dg_sp_claim where player_id = pl.id and season = sp->>'start' and what like 'm%' and (substr(what, 2)::int - 1) / 18 = (k - 1) / 18) >= 2) then raise exception 'bad_stop'; end if;
  end if;
  insert into dg_sp_claim(org_id, player_id, season, what) values (dg_org(), pl.id, sp->>'start', p_what) on conflict do nothing;
  if not found then raise exception 'had_it'; end if;
  got := dg_tc_roll2(pl, 0, 'team', null, 'pass');   -- if this fails (no cards yet), the claim is undone with it
  return jsonb_build_object('cards', got);
end $$;

-- a prize pack won in Basepaths Live, or one a coach gave: the database checks the prize note is really there, and pays it once
create or replace function dz_tc_gift(p_tok text, p_aid text) returns jsonb language plpgsql security definer set search_path = public as $$
declare pl dg_players;
begin
  pl := dg_duel_me(p_tok); perform dg_tc_lock();
  if dg_sp() is null and not dg_tc_on('pub') then raise exception 'pass_off'; end if;
  if not exists (select 1 from dg_inbox where aid = p_aid and player_id = pl.id and item->>'kind' in ('pack', 'tcgift')) then raise exception 'bad_gift'; end if;
  insert into dg_sp_claim(org_id, player_id, season, what) values (dg_org(), pl.id, 'gift', p_aid) on conflict do nothing;
  if not found then raise exception 'had_it'; end if;
  return jsonb_build_object('cards', dg_tc_roll2(pl, 0, 'team', null, 'gift'));
end $$;

-- a coach gives one of his players an award card
create or replace function dz_tc_award(p_tok text, p_player uuid, p_why text) returns jsonb language plpgsql security definer set search_path = public as $$
declare a dg_accounts; k text := 'spa-' || gen_random_uuid();
begin
  a := dg_me(p_tok); if a.role <> 'coach' or a.status <> 'active' then raise exception 'coach_only'; end if;
  if not exists (select 1 from dg_players where id = p_player) then raise exception 'bad_player'; end if;
  if p_why is null or p_why <> all (array['Hustle','Great teammate','Never quit','Big improvement','First to help','Brave try','Great question','Leader']) then raise exception 'bad_why'; end if;
  if (select count(*) from dg_inbox i join dg_players p on p.id = i.player_id where i.item->>'kind' = 'spa' and i.at > now() - interval '1 day') >= 30 then raise exception 'slow_down'; end if;
  insert into dg_inbox(aid, player_id, item) values (k, p_player, jsonb_build_object('kind', 'spa', 'why', p_why, 'at', current_date));
  return jsonb_build_object('ok', true, 'aid', k);
end $$;

-- sell cards back for XP
create or replace function dz_tc_back(p_tok text, p_u uuid[]) returns jsonb language plpgsql security definer set search_path = public as $$
declare pl dg_players; n int; w int;
begin
  pl := dg_duel_me(p_tok); perform dg_tc_lock();
  if coalesce(array_length(p_u, 1), 0) not between 1 and 200 then raise exception 'bad_card'; end if;
  select count(*), coalesce(sum(dg_tc_worth(d, par)), 0) into n, w from dg_tc_own where player_id = pl.id and u = any(p_u);
  if n <> (select count(distinct x) from unnest(p_u) x) then raise exception 'not_yours'; end if;
  perform dg_tc_free(p_u);
  insert into dg_tc_log(org_id, kind, player_id, card, par, sn, xp) select dg_org(), 'back', pl.id, 'tc:' || d || '-' || photo, par, sn, dg_tc_worth(d, par) from dg_tc_own where u = any(p_u);
  delete from dg_tc_own where u = any(p_u);
  return jsonb_build_object('n', n, 'xp', w, 'pay', dg_tc_pay(pl.id, w, ''));
end $$;

-- put a card up for sale, or change its price
create or replace function dz_tc_list(p_tok text, p_u uuid, p_price int) returns jsonb language plpgsql security definer set search_path = public as $$
declare pl dg_players; o dg_tc_own; w int;
begin
  pl := dg_duel_me(p_tok); perform dg_tc_lock();
  if not dg_tc_on('mkt') then raise exception 'market_off'; end if;
  select * into o from dg_tc_own where u = p_u and player_id = pl.id;
  if o.u is null then raise exception 'not_yours'; end if;
  w := dg_tc_worth(o.d, o.par);
  if p_price is null or p_price < w or p_price > w * 25 then raise exception 'bad_price'; end if;
  if (select count(*) from dg_tc_mkt where player_id = pl.id and u <> p_u) >= 12 then raise exception 'too_many'; end if;
  perform dg_tc_free(array[p_u]);
  insert into dg_tc_mkt(u, org_id, player_id, price) values (p_u, dg_org(), pl.id, p_price);
  return jsonb_build_object('ok', true);
end $$;

-- take a card off the market: the seller, or a coach
create or replace function dz_tc_unlist(p_tok text, p_u uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare a dg_accounts; m dg_tc_mkt;
begin
  a := dg_me(p_tok); if a.status <> 'active' then raise exception 'not_active'; end if; perform dg_tc_lock();
  select * into m from dg_tc_mkt where u = p_u and org_id = dg_org();
  if m.u is null then return jsonb_build_object('ok', true); end if;
  if a.role <> 'coach' and not exists (select 1 from dg_players where id = m.player_id and claimed_by = a.id and a.role = 'player') then raise exception 'not_yours'; end if;
  delete from dg_tc_mkt where u = p_u;
  if a.role = 'coach' then perform dg_tc_pay(m.player_id, 0, 'Coach took your card off the market. It''s back in your binder.'); end if;
  return jsonb_build_object('ok', true);
end $$;

-- buy a card. p_price is the price the buyer saw, so a changed price can't surprise him.
create or replace function dz_tc_buy(p_tok text, p_u uuid, p_price int) returns jsonb language plpgsql security definer set search_path = public as $$
declare pl dg_players; m dg_tc_mkt; o dg_tc_own; pay jsonb;
begin
  pl := dg_duel_me(p_tok); perform dg_tc_lock();
  if not dg_tc_on('mkt') then raise exception 'market_off'; end if;
  select * into m from dg_tc_mkt where u = p_u and org_id = dg_org();
  if m.u is null then raise exception 'gone'; end if;
  if m.player_id = pl.id then raise exception 'own_card'; end if;
  if m.price <> p_price then raise exception 'price_changed'; end if;
  if dg_tc_bank(pl.id) < m.price then raise exception 'not_enough'; end if;
  perform dg_tc_free(array[p_u]);
  update dg_tc_own set player_id = pl.id, at = now() where u = p_u returning * into o;
  pay := dg_tc_pay(pl.id, -m.price, '');
  perform dg_tc_pay(m.player_id, m.price, pl.name || ' bought your card on the market');
  insert into dg_tc_log(org_id, kind, player_id, other_id, card, par, sn, xp) values (dg_org(), 'sale', pl.id, m.player_id, 'tc:' || o.d || '-' || o.photo, o.par, o.sn, m.price);
  return jsonb_build_object('card', dg_tc_j(o), 'pay', pay);
end $$;

-- a teammate's binder, to pick what you want in a trade
create or replace function dz_tc_cards(p_tok text, p_player uuid) returns jsonb language plpgsql security definer set search_path = public as $$
declare a dg_accounts;
begin
  a := dg_me(p_tok); if a.status <> 'active' or a.role not in ('player', 'coach') then raise exception 'not_active'; end if;
  if not exists (select 1 from dg_players where id = p_player) then raise exception 'bad_player'; end if;
  return jsonb_build_object('own', coalesce((select jsonb_agg(dg_tc_j(o) order by o.at desc) from dg_tc_own o where o.player_id = p_player), '[]'::jsonb));
end $$;

-- offer a trade: 1 to 3 of yours for 1 to 3 of theirs
create or replace function dz_tc_offer(p_tok text, p_to uuid, p_give uuid[], p_want uuid[]) returns jsonb language plpgsql security definer set search_path = public as $$
declare pl dg_players; i uuid;
begin
  pl := dg_duel_me(p_tok); perform dg_tc_lock();
  if not dg_tc_on('mkt') then raise exception 'market_off'; end if;
  if p_to = pl.id or not exists (select 1 from dg_players where id = p_to and claimed_by is not null) then raise exception 'bad_player'; end if;
  if coalesce(array_length(p_give, 1), 0) not between 1 and 3 or coalesce(array_length(p_want, 1), 0) not between 1 and 3 then raise exception 'bad_trade'; end if;
  if (select count(*) from dg_tc_own where player_id = pl.id and u = any(p_give)) <> array_length(p_give, 1) then raise exception 'not_yours'; end if;
  if (select count(*) from dg_tc_own where player_id = p_to and u = any(p_want)) <> array_length(p_want, 1) then raise exception 'not_theirs'; end if;
  if (select count(*) from dg_tc_offer where from_player = pl.id and status = 'open') >= 5 then raise exception 'too_many_trades'; end if;
  insert into dg_tc_offer(org_id, from_player, to_player, give, want) values (dg_org(), pl.id, p_to, p_give, p_want) returning id into i;
  perform dg_tc_pay(p_to, 0, pl.name || ' wants to trade cards with you');
  return jsonb_build_object('ok', true, 'id', i);
end $$;

-- answer a trade offer: accept or decline (the one it was sent to), cancel (the one who sent it, or a coach)
create or replace function dz_tc_answer(p_tok text, p_id uuid, p_act text) returns jsonb language plpgsql security definer set search_path = public as $$
declare a dg_accounts; me uuid; t dg_tc_offer;
begin
  a := dg_me(p_tok); if a.status <> 'active' then raise exception 'not_active'; end if; perform dg_tc_lock();
  if a.role = 'player' then select id into me from dg_players where claimed_by = a.id; end if;
  select * into t from dg_tc_offer where id = p_id and org_id = dg_org();
  if t.id is null or t.status <> 'open' then raise exception 'gone'; end if;
  if p_act = 'cancel' then
    if a.role <> 'coach' and t.from_player is distinct from me then raise exception 'not_yours'; end if;
    update dg_tc_offer set status = 'cancelled', done_at = now() where id = t.id;
  elsif p_act = 'decline' then
    if t.to_player is distinct from me then raise exception 'not_yours'; end if;
    update dg_tc_offer set status = 'declined', done_at = now() where id = t.id;
  elsif p_act = 'accept' then
    if t.to_player is distinct from me then raise exception 'not_yours'; end if;
    if not dg_tc_on('mkt') then raise exception 'market_off'; end if;
    if (select count(*) from dg_tc_own where player_id = t.from_player and u = any(t.give)) <> array_length(t.give, 1)
      or (select count(*) from dg_tc_own where player_id = t.to_player and u = any(t.want)) <> array_length(t.want, 1) then
      update dg_tc_offer set status = 'cancelled', done_at = now() where id = t.id;
      return jsonb_build_object('ok', false, 'why', 'cards_moved');
    end if;
    update dg_tc_offer set status = 'done', done_at = now() where id = t.id;
    perform dg_tc_free(t.give || t.want);
    update dg_tc_own set player_id = t.to_player, at = now() where u = any(t.give);
    update dg_tc_own set player_id = t.from_player, at = now() where u = any(t.want);
    insert into dg_tc_log(org_id, kind, player_id, other_id, xp) values (dg_org(), 'trade', t.from_player, t.to_player, array_length(t.give || t.want, 1));
    perform dg_tc_pay(t.from_player, 0, dg_tc_name(t.to_player) || ' said yes to your trade');
  else raise exception 'bad_trade'; end if;
  return jsonb_build_object('ok', true);
end $$;

revoke execute on function dg_tc_kind(text), dg_tc_designs(text), dg_tc_run(text), dg_tc_worth(text, text), dg_tc_lock(), dg_tc_on(text), dg_tc_bank(uuid), dg_tc_pay(uuid, int, text), dg_tc_free(uuid[]), dg_tc_name(uuid), dg_tc_j(dg_tc_own), dg_tc_photo_gone(text), dg_tc_roll2(dg_players, int, text, text, text), dg_tc_pack(text), dg_tc_hwday(uuid), dg_sp(), dg_sp_n(jsonb, jsonb), dg_sp_goal(jsonb), dg_sp_team(jsonb) from public, anon, authenticated;
grant execute on function dz_tc_state(text), dz_tc_open(text, text, text), dz_tc_hw(text), dz_tc_swap(text, uuid[]), dz_tc_give(text, uuid), dz_tc_back(text, uuid[]), dz_tc_list(text, uuid, int), dz_tc_unlist(text, uuid), dz_tc_buy(text, uuid, int), dz_tc_cards(text, uuid), dz_tc_offer(text, uuid, uuid[], uuid[]), dz_tc_answer(text, uuid, text), dz_tc_pass(text, text), dz_tc_gift(text, text), dz_tc_award(text, uuid, text) to anon, authenticated;
