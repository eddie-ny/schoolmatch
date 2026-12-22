-- TEST for step 329: does everything, checks it, then undoes it. Ends with "TEST PASSED, rolled back". Nothing is kept.
-- Step 329. Eligibility abroad: the database picks the programmes, best chance first.
-- Before, the page took 120 programmes in A to Z order and sorted only those, so most had no rules to check.
-- Order: no rule failed and at least one met; then nothing met yet but only a test to take; then rules we cannot check yet;
-- then only the school's own words; then nothing; then a rule not met.
-- Inside each: most rules met first, then no test left to take, then schools with a scholarship. At most 5 per school while there are others.
-- The same rules are in src/pages/InternationalEligibility.jsx and mobile/src/IntlEligibilityScreen.js. Change all three together.
-- Adds two materialized views and one function and refreshes the views with the catalogue. No school or programme data changes.
-- Undo: put the old website back, put back refresh_catalogue from step290, drop materialized views public.intl_rule_programs and public.intl_rule_groups, drop function public.intl_eligibility(text, text, text[], text[], integer, text, numeric, text, numeric, integer);
begin;

-- Abroad programmes grouped by school, level and rules (about 2,000 rows instead of 90,000), so ranking them stays quick under load.
create materialized view if not exists public.intl_rule_groups as
  select (array_agg(g.id order by g.id))[1] as key, g.school_id, max(g.school_name) as school_name, lower(max(g.school_country)) as country, lower(coalesce(g.level,'Undergraduate')) as level,
    p.min_wassce_grade, p.sat_policy, k.sat_low, p.english_test_waiver, p.min_ielts, p.min_toefl, p.min_duolingo, p.min_degree_class, p.min_gpa,
    count(*) as n, array_agg(g.id order by g.name, g.id) as ids
  from program_groups g join programs p on p.id = g.id
  left join lateral (select c.sat_low from program_cutoffs c where c.program_id = p.id order by c.year desc limit 1) k on true
  where not g.is_local
  group by g.school_id, lower(coalesce(g.level,'Undergraduate')), p.min_wassce_grade, p.sat_policy, k.sat_low, p.english_test_waiver, p.min_ielts, p.min_toefl, p.min_duolingo, p.min_degree_class, p.min_gpa;
-- Entry rules are for members, so only the function below may read this.
revoke all on public.intl_rule_groups from public, anon, authenticated;
create unique index if not exists intl_rule_groups_key on public.intl_rule_groups (key);
analyze public.intl_rule_groups;

-- The search words of each programme and the group it is in. A search for "business" (11,000 programmes) is slow on the full table.
create materialized view if not exists public.intl_rule_programs as
  select i.id, b.key, i.ord::integer as ord, g.search
  from intl_rule_groups b cross join lateral unnest(b.ids) with ordinality as i(id, ord) join program_groups g on g.id = i.id;
revoke all on public.intl_rule_programs from public, anon, authenticated;
create unique index if not exists intl_rule_programs_id on public.intl_rule_programs (id);
create index if not exists intl_rule_programs_search on public.intl_rule_programs using gin (search extensions.gin_trgm_ops);
analyze public.intl_rule_programs;

-- Same as step290, plus the last two refreshes.
create or replace function public.refresh_catalogue(p_force boolean default false)
returns boolean
language plpgsql
set search_path to ''
as $function$
declare v_n bigint;
begin
  delete from public.catalogue_changes where id is not null;
  get diagnostics v_n = row_count;
  if v_n = 0 and not p_force then return false; end if;
  refresh materialized view concurrently public.program_groups;
  analyze public.program_groups;
  refresh materialized view public.program_group_counts;
  refresh materialized view concurrently public.program_field_counts;
  refresh materialized view concurrently public.school_program_counts;
  refresh materialized view concurrently public.intl_rule_groups;
  refresh materialized view concurrently public.intl_rule_programs;
  return true;
end $function$;

create or replace function public.intl_eligibility(
  p_level text, p_q text default '', p_countries text[] default '{}',
  p_grades text[] default '{}', p_sat integer default 0, p_test text default 'none', p_score numeric default null,
  p_class text default '', p_gpa numeric default null, p_limit integer default 120)
returns table(id uuid, total bigint)
language plpgsql stable security definer
set search_path to 'public', 'extensions'
as $function$
declare
  scale constant text[] := array['A1','B2','B3','C4','C5','C6','D7','E8','F9'];
  classes constant text[] := array['First Class','Second Class Upper','Second Class Lower','Third Class','Pass'];
  src text;
  worst integer; -- the lowest of the six grades, null when one is missing
begin
  -- Same people as the programs table: full access or staff.
  if not (coalesce(has_full_access(), false) or coalesce(is_admin(), false)) then return; end if;
  if cardinality(p_grades) = 6 then
    select case when count(array_position(scale, g)) = 6 then max(array_position(scale, g)) end into worst from unnest(p_grades) g;
  end if;
  -- With search words, each group keeps only its matching programmes.
  if coalesce(trim(p_q),'') = '' then src := 'select * from intl_rule_groups';
  else src := $s$
    select b.key, b.school_id, b.school_name, b.country, b.level, b.min_wassce_grade, b.sat_policy, b.sat_low, b.english_test_waiver,
      b.min_ielts, b.min_toefl, b.min_duolingo, b.min_degree_class, b.min_gpa, m.n, m.ids
    from (select x.key, count(*) as n, array_agg(x.id order by x.ord) as ids from intl_rule_programs x
          where x.search like '%' || lower(trim($2)) || '%' group by x.key) m
    join intl_rule_groups b on b.key = m.key$s$;
  end if;
  return query execute 'with src as (' || src || $q$),
  aid as (
    select s.school_id, min(case s.funding_type when 'Full' then 0 when 'Partial' then 1 when 'Not stated' then 2 else 3 end) as r
    from scholarships s
    where s.school_id is not null and (s.deadline is null or s.deadline >= current_date)
      and (coalesce(s.level,'') = '' or lower(s.level) ~ case when lower($1) = 'masters' then 'postgrad|master|graduate' else 'undergrad|bachelor|first-year' end)
    group by s.school_id
  ),
  c as (
    -- Each rule: p met, f not met, t a test still to take, u cannot tell yet, m we do not have the rule.
    select p.*,
      case when lower($1) = 'masters' then
        case when p.min_gpa is not null and $9 < p.min_gpa then 'f'
             when coalesce(p.min_degree_class,'') = '' then case when p.min_gpa is null then 'm' when $9 is null then 'u' else 'p' end
             when array_position($11, $8) <= array_position($11, p.min_degree_class) then 'p' else 'f' end
        when coalesce(p.min_wassce_grade,'') = '' then 'm'
        -- UK: the stored grade is often only for English or a foundation year (Surrey, Leeds, Cambridge), so it proves nothing until the values are corrected.
        when $4 is null or p.country = 'united kingdom' then 'u'
        when $4 <= array_position($10, p.min_wassce_grade) then 'p' else 'f' end as w,
      case when lower($1) = 'masters' or coalesce(p.sat_policy,'') = '' then 'm'
        when p.sat_policy <> 'required' then 'p'
        when coalesce($5,0) = 0 then 't'
        when $5 < p.sat_low then 'f' else 'p' end as s,
      case when lower($1) = 'masters' then 'm'
        when p.english_test_waiver then 'p'
        when coalesce(p.min_ielts, p.min_toefl, p.min_duolingo) is null then 'm'
        when $6 = 'none' or $7 is null then 't'
        else (select case when x.v is null then 'u' when $7 >= x.v then 'p' else 'f' end
              from (select case $6 when 'ielts' then p.min_ielts when 'toefl' then p.min_toefl when 'duolingo' then p.min_duolingo end as v) x) end as e
    from src p
    where p.level = lower($1) and (cardinality($3) = 0 or p.country = any($3))
  ),
  ranked as (
    select c.*, (w = 'p')::int + (s = 'p')::int + (e = 'p')::int as met,
      -- "SAT is optional" and "no English test needed" are ticks, but a result that meets a stated minimum counts first on a tie.
      (w = 'p')::int + (s = 'p' and c.sat_policy = 'required')::int + (e = 'p' and not coalesce(c.english_test_waiver, false))::int as proved,
      case when 'f' in (w, s, e) then 5 when 'p' in (w, s, e) then 0 when 't' in (w, s, e) then 1 when 'u' in (w, s, e) then 2
           when exists (select 1 from schools h where h.id = c.school_id and case when lower($1) = 'masters' then coalesce(h.admission_info->>'pg','')
                        else coalesce(h.admission_info->>'ug','') || coalesce(h.admission_info->>'english','') end <> '') then 3 else 4 end as tier
    from c
  ),
  placed as (
    select r.*, rank() over (order by r.tier, r.met desc, ('t' in (r.w, r.s, r.e)), r.proved desc, coalesce(aid.r, 9)) as place
    from ranked r left join aid on aid.school_id = r.school_id
  ),
  -- At most 5 programmes from each group while there are others, so one big school does not take the whole page. Only the groups needed are opened.
  need as (select x.*, sum(least(x.n, 5)) over (order by x.place) - sum(least(x.n, 5)) over (partition by x.place) as before, sum(x.n) over () as total from placed x),
  page as (
    select i.id, i.ord, need.place, need.school_name, need.total
    from need cross join lateral unnest(need.ids) with ordinality as i(id, ord)
    where need.before < $12 and i.ord <= 120
    order by i.ord > 5, need.place, i.ord, need.school_name, i.id
    limit greatest(least($12, 120), 1)
  )
  select page.id, page.total::bigint from page order by page.place, page.ord, page.school_name, page.id
  $q$ using p_level, p_q, (select coalesce(array_agg(lower(x)), '{}') from unnest(p_countries) x), worst, p_sat, p_test, p_score, p_class, p_gpa, scale, classes, p_limit;
end
$function$;

revoke all on function public.intl_eligibility(text, text, text[], text[], integer, text, numeric, text, numeric, integer) from public, anon;
grant execute on function public.intl_eligibility(text, text, text[], text[], integer, text, numeric, text, numeric, integer) to authenticated;

do $test$
declare
  u uuid; n int; tot bigint; want bigint; t0 timestamptz; ms_all int; ms_word int;
  b3 constant text[] := array['B3','B3','B3','B3','B3','B3'];
begin
  select count(*) into want from program_groups where not is_local;
  if (select sum(g.n) from intl_rule_groups g) <> want or (select count(*) from intl_rule_programs) <> want then raise exception 'TEST FAILED: programmes missing from the groups'; end if;

  -- A visitor with no account sees nothing.
  perform set_config('request.jwt.claims', '{}', true);
  select count(*) into n from intl_eligibility('Undergraduate');
  if n <> 0 then raise exception 'TEST FAILED: rules shown without access'; end if;

  -- An account with full access gets the list.
  for u in select p.id from public.profiles p order by p.id loop
    perform set_config('request.jwt.claims', jsonb_build_object('sub', u, 'role', 'authenticated', 'aal', 'aal1')::text, true);
    exit when public.has_full_access();
  end loop;
  if not public.has_full_access() then raise exception 'TEST FAILED: no account with full access to test with'; end if;

  t0 := clock_timestamp();
  select count(distinct e.id), max(e.total) into n, tot from intl_eligibility('Undergraduate', '', '{}', b3, 1200, 'ielts', 7) e;
  ms_all := extract(milliseconds from clock_timestamp() - t0);
  select count(*) into want from program_groups where not is_local and lower(coalesce(level,'Undergraduate')) = 'undergraduate';
  if n <> 120 or tot <> want then raise exception 'TEST FAILED: expected 120 of %, got % of %', want, n, tot; end if;
  -- With IELTS 7 and SAT 1200 the whole first page must have at least one rule met and none failed.
  if exists (select 1 from intl_eligibility('Undergraduate', '', '{}', b3, 1200, 'ielts', 7) e join programs p on p.id = e.id
             where p.min_ielts > 7 or (p.sat_policy is null and p.min_ielts is null and p.min_wassce_grade is null and not coalesce(p.english_test_waiver, false)))
    then raise exception 'TEST FAILED: a programme with no rule met is on the first page'; end if;

  t0 := clock_timestamp();
  select max(e.total) into tot from intl_eligibility('Undergraduate', 'business', array['Canada','Ireland'], b3) e;
  ms_word := extract(milliseconds from clock_timestamp() - t0);
  select count(*) into want from program_groups where school_country in ('Canada','Ireland') and lower(coalesce(level,'Undergraduate')) = 'undergraduate' and search like '%business%';
  if coalesce(tot, 0) <> want then raise exception 'TEST FAILED: search found % of %', tot, want; end if;

  if has_function_privilege('anon', 'public.intl_eligibility(text, text, text[], text[], integer, text, numeric, text, numeric, integer)', 'execute')
     or has_table_privilege('authenticated', 'public.intl_rule_groups', 'select') or has_table_privilege('authenticated', 'public.intl_rule_programs', 'select')
     then raise exception 'TEST FAILED: visitors or members can read the views directly'; end if;

  raise exception 'TEST PASSED, rolled back. Groups: %, all programmes % ms, search % ms', (select count(*) from intl_rule_groups), ms_all, ms_word;
end $test$;

rollback;
