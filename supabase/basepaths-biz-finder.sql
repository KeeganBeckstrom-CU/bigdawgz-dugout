-- =====================================================================
-- Basepaths: business finder (Dec 18, 2026)
-- Businesses that usually sponsor youth baseball, from Overture Maps places
-- (release 2026-12-16.0, CDLA Permissive 2.0), loaded state by state. Michigan first.
--   dg_biz      one row per business (grp: food, home, auto, health, sports, realty, insure, bank, fun)
--   dg_biz_zip  zip code -> center point, worked out from the businesses in it
--   dz_biz_near(tok, zip, miles, groups, q, lim)  coaches only; nearest first
-- Data goes in with Table Editor -> Import data from CSV. Safe to run again.
-- =====================================================================
create table if not exists dg_biz (
  id text primary key,
  name text not null,
  grp text not null,
  kind text,
  addr text,
  city text,
  zip text,
  phone text,
  web text,
  email text,
  lat double precision not null,
  lon double precision not null,
  conf real,
  state text not null default 'MI',
  loaded date not null default current_date
);
create index if not exists dg_biz_ll_ix on dg_biz(lat, lon);
create index if not exists dg_biz_zip_ix on dg_biz(zip);

create table if not exists dg_biz_zip (
  zip text primary key,
  city text,
  lat double precision not null,
  lon double precision not null,
  n int
);

-- no direct reads: the app goes through dz_biz_near
alter table dg_biz enable row level security;
alter table dg_biz_zip enable row level security;
revoke all on dg_biz, dg_biz_zip from anon, authenticated;

create or replace function dz_biz_near(p_tok text, p_zip text, p_miles double precision default 10,
  p_groups text[] default null, p_q text default null, p_limit int default 300)
returns table (id text, name text, grp text, kind text, addr text, city text, zip text,
  phone text, web text, email text, miles double precision)
language plpgsql security definer set search_path = public as $$
declare a dg_accounts; z dg_biz_zip; dl double precision; dn double precision; m double precision;
begin
  a := dg_me(p_tok);
  if a.id is null or a.status <> 'active' or a.role <> 'coach' then raise exception 'coaches_only'; end if;
  select * into z from dg_biz_zip where dg_biz_zip.zip = left(trim(p_zip), 5);
  if z.zip is null then raise exception 'unknown_zip'; end if;
  m := least(greatest(coalesce(p_miles, 10), 1), 50);
  dl := m / 69.0;
  dn := m / (69.0 * cos(radians(z.lat)));
  return query
  select b.id, b.name, b.grp, b.kind, b.addr, b.city, b.zip, b.phone, b.web, b.email,
         round((3958.8 * 2 * asin(sqrt(power(sin(radians(b.lat - z.lat) / 2), 2)
           + cos(radians(z.lat)) * cos(radians(b.lat)) * power(sin(radians(b.lon - z.lon) / 2), 2))))::numeric, 1)::double precision as miles
  from dg_biz b
  where b.lat between z.lat - dl and z.lat + dl
    and b.lon between z.lon - dn and z.lon + dn
    and (p_groups is null or b.grp = any(p_groups))
    and (p_q is null or trim(p_q) = '' or b.name ilike '%' || trim(p_q) || '%' or b.kind ilike '%' || trim(p_q) || '%')
    and 3958.8 * 2 * asin(sqrt(power(sin(radians(b.lat - z.lat) / 2), 2)
           + cos(radians(z.lat)) * cos(radians(b.lat)) * power(sin(radians(b.lon - z.lon) / 2), 2))) <= m
  order by 11, b.name
  limit least(greatest(coalesce(p_limit, 300), 1), 1000);
end $$;
revoke all on function dz_biz_near(text, text, double precision, text[], text, int) from public;
grant execute on function dz_biz_near(text, text, double precision, text[], text, int) to anon, authenticated;

-- Basepaths business finder: how many businesses of each kind are near a zip (Dec 20, 2026). Coaches only. Safe to run again.
create or replace function dz_biz_count(p_tok text, p_zip text, p_miles double precision default 10, p_q text default null)
returns table (grp text, n bigint)
language plpgsql security definer set search_path = public as $$
declare a dg_accounts; z dg_biz_zip; dl double precision; dn double precision; m double precision;
begin
  a := dg_me(p_tok);
  if a.id is null or a.status <> 'active' or a.role <> 'coach' then raise exception 'coaches_only'; end if;
  select * into z from dg_biz_zip where dg_biz_zip.zip = left(trim(p_zip), 5);
  if z.zip is null then raise exception 'unknown_zip'; end if;
  m := least(greatest(coalesce(p_miles, 10), 1), 50);
  dl := m / 69.0;
  dn := m / (69.0 * cos(radians(z.lat)));
  return query
  select b.grp, count(*)::bigint
  from dg_biz b
  where b.lat between z.lat - dl and z.lat + dl
    and b.lon between z.lon - dn and z.lon + dn
    and (p_q is null or trim(p_q) = '' or b.name ilike '%' || trim(p_q) || '%' or b.kind ilike '%' || trim(p_q) || '%')
    and 3958.8 * 2 * asin(sqrt(power(sin(radians(b.lat - z.lat) / 2), 2)
           + cos(radians(z.lat)) * cos(radians(b.lat)) * power(sin(radians(b.lon - z.lon) / 2), 2))) <= m
  group by b.grp;
end $$;
revoke all on function dz_biz_count(text, text, double precision, text) from public;
grant execute on function dz_biz_count(text, text, double precision, text) to anon, authenticated;
