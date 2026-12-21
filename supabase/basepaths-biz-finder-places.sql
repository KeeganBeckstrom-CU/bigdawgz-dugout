-- =====================================================================
-- Basepaths: Find sponsors near you, from any place (Dec 20, 2026)
--
-- The finder searched around a zip code. These let it search around an exact
-- spot (a street address, a school, a field: the app looks the place up like a
-- maps search) and find a city by name.
--
-- HOW TO RUN: Supabase > SQL Editor > paste all of this > Run.
-- Run it AFTER basepaths-biz-finder.sql. Safe to run again. Changes nothing that's there.
-- =====================================================================

-- businesses within p_miles of a point, closest first (same rows and columns as dz_biz_near)
create or replace function dz_biz_near_pt(p_tok text, p_lat double precision, p_lon double precision, p_miles double precision default 10,
  p_groups text[] default null, p_q text default null, p_limit int default 300)
returns table (id text, name text, grp text, kind text, addr text, city text, zip text,
  phone text, web text, email text, miles double precision)
language plpgsql security definer set search_path = public as $$
declare a dg_accounts; dl double precision; dn double precision; m double precision;
begin
  a := dg_me(p_tok);
  if a.id is null or a.status <> 'active' or a.role <> 'coach' then raise exception 'coaches_only'; end if;
  if p_lat is null or p_lon is null or p_lat not between -90 and 90 or p_lon not between -180 and 180 then raise exception 'bad_place'; end if;
  m := least(greatest(coalesce(p_miles, 10), 1), 50);
  dl := m / 69.0;
  dn := m / (69.0 * cos(radians(p_lat)));
  return query
  select b.id, b.name, b.grp, b.kind, b.addr, b.city, b.zip, b.phone, b.web, b.email,
         round((3958.8 * 2 * asin(sqrt(power(sin(radians(b.lat - p_lat) / 2), 2)
           + cos(radians(p_lat)) * cos(radians(b.lat)) * power(sin(radians(b.lon - p_lon) / 2), 2))))::numeric, 1)::double precision as miles
  from dg_biz b
  where b.lat between p_lat - dl and p_lat + dl
    and b.lon between p_lon - dn and p_lon + dn
    and (p_groups is null or b.grp = any(p_groups))
    and (p_q is null or trim(p_q) = '' or b.name ilike '%' || trim(p_q) || '%' or b.kind ilike '%' || trim(p_q) || '%')
    and 3958.8 * 2 * asin(sqrt(power(sin(radians(b.lat - p_lat) / 2), 2)
           + cos(radians(p_lat)) * cos(radians(b.lat)) * power(sin(radians(b.lon - p_lon) / 2), 2))) <= m
  order by 11, b.name
  limit least(greatest(coalesce(p_limit, 300), 1), 1000);
end $$;

-- how many of each kind around a point (for the kind picker)
create or replace function dz_biz_count_pt(p_tok text, p_lat double precision, p_lon double precision, p_miles double precision default 10, p_q text default null)
returns table (grp text, n bigint)
language plpgsql security definer set search_path = public as $$
declare a dg_accounts; dl double precision; dn double precision; m double precision;
begin
  a := dg_me(p_tok);
  if a.id is null or a.status <> 'active' or a.role <> 'coach' then raise exception 'coaches_only'; end if;
  if p_lat is null or p_lon is null or p_lat not between -90 and 90 or p_lon not between -180 and 180 then raise exception 'bad_place'; end if;
  m := least(greatest(coalesce(p_miles, 10), 1), 50);
  dl := m / 69.0;
  dn := m / (69.0 * cos(radians(p_lat)));
  return query
  select b.grp, count(*)::bigint
  from dg_biz b
  where b.lat between p_lat - dl and p_lat + dl
    and b.lon between p_lon - dn and p_lon + dn
    and (p_q is null or trim(p_q) = '' or b.name ilike '%' || trim(p_q) || '%' or b.kind ilike '%' || trim(p_q) || '%')
    and 3958.8 * 2 * asin(sqrt(power(sin(radians(b.lat - p_lat) / 2), 2)
           + cos(radians(p_lat)) * cos(radians(b.lat)) * power(sin(radians(b.lon - p_lon) / 2), 2))) <= m
  group by b.grp;
end $$;

-- a city by name (the middle of its businesses), for when the maps lookup can't be reached
create or replace function dz_biz_city(p_tok text, p_city text)
returns table (city text, lat double precision, lon double precision, n bigint)
language plpgsql security definer set search_path = public as $$
declare a dg_accounts; q text := lower(regexp_replace(trim(coalesce(p_city, '')), '[,].*$', ''));
begin
  a := dg_me(p_tok);
  if a.id is null or a.status <> 'active' or a.role <> 'coach' then raise exception 'coaches_only'; end if;
  if length(q) < 2 then return; end if;
  return query
  select initcap(lower(b.city)), avg(b.lat), avg(b.lon), count(*)::bigint
  from dg_biz b where lower(b.city) = q or lower(b.city) like q || '%'
  group by lower(b.city) order by (lower(b.city) = q) desc, count(*) desc limit 5;
end $$;

revoke all on function dz_biz_near_pt(text, double precision, double precision, double precision, text[], text, int) from public;
revoke all on function dz_biz_count_pt(text, double precision, double precision, double precision, text) from public;
revoke all on function dz_biz_city(text, text) from public;
grant execute on function dz_biz_near_pt(text, double precision, double precision, double precision, text[], text, int) to anon, authenticated;
grant execute on function dz_biz_count_pt(text, double precision, double precision, double precision, text) to anon, authenticated;
grant execute on function dz_biz_city(text, text) to anon, authenticated;
