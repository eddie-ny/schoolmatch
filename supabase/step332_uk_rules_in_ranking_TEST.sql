-- TEST for step 332: does everything, checks it, then undoes it. Ends with "TEST PASSED, rolled back". Nothing is kept.
-- Step 332. Eligibility abroad: the ranking uses the UK entry rules from step330 (needs step330 first).
-- wassce_alone false: WASSCE is not enough for direct entry (foundation year or another qualification first), so the rule is not met.
-- wassce_counts [["A1",1],["B3",3]]: at least 1 grade at A1 or better and at least 3 at B3 or better. Comes on top of min_wassce_grade.
-- min_wassce_english: this WASSCE English grade is accepted in place of an English test.
-- A UK grade with wassce_alone empty is still not confirmed, so it stays "cannot tell" (183 Bedfordshire programmes).
-- The same rules are in src/pages/InternationalEligibility.jsx and mobile/src/IntlEligibilityScreen.js. Change all three together.
-- Rebuilds the two views from step329 with three more columns. The old ones stay in use until the new ones are ready. No school or programme data changes.
-- refresh_catalogue() is not changed: it refreshes the views by name.
-- Undo: put the old website back, drop materialized views public.intl_rule_programs and public.intl_rule_groups, run step329 again.
begin;

-- Abroad programmes grouped by school, level and rules (about 2,000 rows instead of 90,000), so ranking them stays quick under load.
create materialized view public.intl_rule_groups_new as
  select (array_agg(g.id order by g.id))[1] as key, g.school_id, max(g.school_name) as school_name, lower(max(g.school_country)) as country, lower(coalesce(g.level,'Undergraduate')) as level,
    p.min_wassce_grade, p.wassce_alone, p.wassce_counts, p.min_wassce_english, p.sat_policy, k.sat_low, p.english_test_waiver, p.min_ielts, p.min_toefl, p.min_duolingo, p.min_degree_class, p.min_gpa,
    count(*) as n, array_agg(g.id order by g.name, g.id) as ids
  from program_groups g join programs p on p.id = g.id
  left join lateral (select c.sat_low from program_cutoffs c where c.program_id = p.id order by c.year desc limit 1) k on true
  where not g.is_local
  group by g.school_id, lower(coalesce(g.level,'Undergraduate')), p.min_wassce_grade, p.wassce_alone, p.wassce_counts, p.min_wassce_english, p.sat_policy, k.sat_low, p.english_test_waiver, p.min_ielts, p.min_toefl, p.min_duolingo, p.min_degree_class, p.min_gpa;
-- Entry rules are for members, so only the function below may read this.
revoke all on public.intl_rule_groups_new from public, anon, authenticated;
create unique index intl_rule_groups_new_key on public.intl_rule_groups_new (key);
analyze public.intl_rule_groups_new;

-- The search words of each programme and the group it is in. A search for "business" (11,000 programmes) is slow on the full table.
create materialized view public.intl_rule_programs_new as
  select i.id, b.key, i.ord::integer as ord, g.search
  from intl_rule_groups_new b cross join lateral unnest(b.ids) with ordinality as i(id, ord) join program_groups g on g.id = i.id;
revoke all on public.intl_rule_programs_new from public, anon, authenticated;
create unique index intl_rule_programs_new_id on public.intl_rule_programs_new (id);
create index intl_rule_programs_new_search on public.intl_rule_programs_new using gin (search extensions.gin_trgm_ops);
analyze public.intl_rule_programs_new;

-- Put the new views in place of the old ones.
drop materialized view public.intl_rule_programs;
drop materialized view public.intl_rule_groups;
alter materialized view public.intl_rule_groups_new rename to intl_rule_groups;
alter materialized view public.intl_rule_programs_new rename to intl_rule_programs;
alter index public.intl_rule_groups_new_key rename to intl_rule_groups_key;
alter index public.intl_rule_programs_new_id rename to intl_rule_programs_id;
alter index public.intl_rule_programs_new_search rename to intl_rule_programs_search;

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
  eng integer; -- the English grade, the first of the six
  marks integer[]; -- the six grades as places on the scale
begin
  -- Same people as the programs table: full access or staff.
  if not (coalesce(has_full_access(), false) or coalesce(is_admin(), false)) then return; end if;
  if cardinality(p_grades) = 6 then
    select case when count(array_position(scale, g)) = 6 then max(array_position(scale, g)) end, array_agg(array_position(scale, g)) into worst, marks from unnest(p_grades) g;
    eng := array_position(scale, p_grades[1]);
  end if;
  -- With search words, each group keeps only its matching programmes.
  if coalesce(trim(p_q),'') = '' then src := 'select * from intl_rule_groups';
  else src := $s$
    select b.key, b.school_id, b.school_name, b.country, b.level, b.min_wassce_grade, b.wassce_alone, b.wassce_counts, b.min_wassce_english, b.sat_policy, b.sat_low, b.english_test_waiver,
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
        when p.wassce_alone = false then 'f'
        when coalesce(p.min_wassce_grade,'') = '' and p.wassce_counts is null then 'm'
        when $4 is null or (p.country = 'united kingdom' and p.wassce_alone is null) then 'u'
        when $4 > array_position($10, p.min_wassce_grade) then 'f'
        when exists (select 1 from jsonb_array_elements(p.wassce_counts) x where (select count(*) from unnest($14) g where g <= array_position($10, x->>0)) < (x->>1)::int) then 'f'
        else 'p' end as w,
      case when lower($1) = 'masters' or coalesce(p.sat_policy,'') = '' then 'm'
        when p.sat_policy <> 'required' then 'p'
        when coalesce($5,0) = 0 then 't'
        when $5 < p.sat_low then 'f' else 'p' end as s,
      case when lower($1) = 'masters' then 'm'
        when p.english_test_waiver then 'p'
        when $13 <= array_position($10, p.min_wassce_english) then 'p'
        when coalesce(p.min_ielts, p.min_toefl, p.min_duolingo) is null then
          case when p.min_wassce_english is null then 'm' when $13 is null or $6 <> 'none' then 'u' else 't' end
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
  $q$ using p_level, p_q, (select coalesce(array_agg(lower(x)), '{}') from unnest(p_countries) x), worst, p_sat, p_test, p_score, p_class, p_gpa, scale, classes, p_limit, eng, marks;
end
$function$;

revoke all on function public.intl_eligibility(text, text, text[], text[], integer, text, numeric, text, numeric, integer) from public, anon;
grant execute on function public.intl_eligibility(text, text, text[], text[], integer, text, numeric, text, numeric, integer) to authenticated;

do $test$
declare
  u uuid; n int; uk_yes int; uk_no int; tot bigint; want bigint; t0 timestamptz; ms_all int; ms_word int;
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
             where (p.min_ielts > 7 and p.min_wassce_english is null) or (p.sat_policy is null and p.min_ielts is null and p.min_wassce_grade is null and p.wassce_counts is null and p.min_wassce_english is null and not coalesce(p.english_test_waiver, false)))
    then raise exception 'TEST FAILED: a programme with no rule met is on the first page'; end if;

  t0 := clock_timestamp();
  select max(e.total) into tot from intl_eligibility('Undergraduate', 'business', array['Canada','Ireland'], b3) e;
  ms_word := extract(milliseconds from clock_timestamp() - t0);
  select count(*) into want from program_groups where school_country in ('Canada','Ireland') and lower(coalesce(level,'Undergraduate')) = 'undergraduate' and search like '%business%';
  if coalesce(tot, 0) <> want then raise exception 'TEST FAILED: search found % of %', tot, want; end if;

  if has_function_privilege('anon', 'public.intl_eligibility(text, text, text[], text[], integer, text, numeric, text, numeric, integer)', 'execute')
     or has_table_privilege('authenticated', 'public.intl_rule_groups', 'select') or has_table_privilege('authenticated', 'public.intl_rule_programs', 'select')
     then raise exception 'TEST FAILED: visitors or members can read the views directly'; end if;

  -- UK rules from step330. Every UK bachelor is on the list, and none that needs more than WASSCE comes before one that does not fail.
  select max(e.total) into tot from intl_eligibility('Undergraduate', '', array['United Kingdom'], b3) e;
  select count(*) into want from program_groups where school_country = 'United Kingdom' and lower(coalesce(level,'Undergraduate')) = 'undergraduate';
  if coalesce(tot, 0) <> want then raise exception 'TEST FAILED: UK list has % of %', tot, want; end if;
  select count(*), count(*) filter (where p.wassce_alone), count(*) filter (where p.wassce_alone = false) into n, uk_yes, uk_no
    from intl_eligibility('Undergraduate', '', array['United Kingdom'], b3) e join programs p on p.id = e.id;
  if uk_yes = 0 or uk_no > 0 then raise exception 'TEST FAILED: first UK page has % that take WASSCE and % that need more', uk_yes, uk_no; end if;
  if has_table_privilege('anon', 'public.intl_rule_groups', 'select') or has_table_privilege('anon', 'public.intl_rule_programs', 'select') then raise exception 'TEST FAILED: visitors can read the views'; end if;
  refresh materialized view concurrently public.intl_rule_groups;
  refresh materialized view concurrently public.intl_rule_programs;

  raise exception 'TEST PASSED, rolled back. Groups: %, all programmes % ms, search % ms, UK first page: % take WASSCE', (select count(*) from intl_rule_groups), ms_all, ms_word, uk_yes;
end $test$;

rollback;
