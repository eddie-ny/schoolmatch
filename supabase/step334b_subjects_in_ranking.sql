-- Step 334, part 2 of 2. Eligibility abroad: the ranking uses the subjects a course needs. Run part 1 (step334_subject_needs.sql) first.
-- subject_needs: null = we do not have the rule, [] = the school sets no subjects, otherwise groups such as
-- [{"any":["Elective Mathematics"],"need":1},{"any":["Physics","Chemistry"],"need":1}]. Every group must be met.
-- A student who gave fewer than three electives and misses a group is "cannot tell yet", not "not met".
-- The same rules are in src/lib/subjectNeeds.js and mobile/src/lib/subjectNeeds.js, and the ranking in src/pages/InternationalEligibility.jsx
-- and mobile/src/IntlEligibilityScreen.js. Change them together.
-- The function gets one more input, p_subjects, with a default, so the website and the public app that do not send it keep working.
-- Also fixed: a scholarship for undergraduates no longer counts as one for masters in a tie ("undergraduate" contains "graduate").
-- Rebuilds the two views from step332 with one more column. The old ones stay in use until the new ones are ready. No school or programme data changes.
-- Undo: drop function public.intl_eligibility, drop materialized views public.intl_rule_programs and public.intl_rule_groups, run step332 again.
begin;
set local lock_timeout = '3s';

-- Abroad programmes grouped by school, level and rules (about 2,000 rows instead of 90,000), so ranking them stays quick under load.
create materialized view public.intl_rule_groups_new as
  select (array_agg(g.id order by g.id))[1] as key, g.school_id, max(g.school_name) as school_name, lower(max(g.school_country)) as country, lower(coalesce(g.level,'Undergraduate')) as level,
    p.min_wassce_grade, p.wassce_alone, p.wassce_counts, p.min_wassce_english, p.sat_policy, k.sat_low, p.english_test_waiver, p.min_ielts, p.min_toefl, p.min_duolingo, p.min_degree_class, p.min_gpa, p.subject_needs,
    count(*) as n, array_agg(g.id order by g.name, g.id) as ids
  from program_groups g join programs p on p.id = g.id
  left join lateral (select c.sat_low from program_cutoffs c where c.program_id = p.id order by c.year desc limit 1) k on true
  where not g.is_local
  group by g.school_id, lower(coalesce(g.level,'Undergraduate')), p.min_wassce_grade, p.wassce_alone, p.wassce_counts, p.min_wassce_english, p.sat_policy, k.sat_low, p.english_test_waiver, p.min_ielts, p.min_toefl, p.min_duolingo, p.min_degree_class, p.min_gpa, p.subject_needs;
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

-- One function only: two versions side by side would confuse the calls that leave p_subjects out.
drop function if exists public.intl_eligibility(text, text, text[], text[], integer, text, numeric, text, numeric, integer);
create or replace function public.intl_eligibility(
  p_level text, p_q text default '', p_countries text[] default '{}',
  p_grades text[] default '{}', p_sat integer default 0, p_test text default 'none', p_score numeric default null,
  p_class text default '', p_gpa numeric default null, p_limit integer default 120,
  p_subjects text[] default '{}') -- the student's electives, lower case, as subjectKeys() writes them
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
      b.min_ielts, b.min_toefl, b.min_duolingo, b.min_degree_class, b.min_gpa, b.subject_needs, m.n, m.ids
    from (select x.key, count(*) as n, array_agg(x.id order by x.ord) as ids from intl_rule_programs x
          where x.search like '%' || lower(trim($2)) || '%' group by x.key) m
    join intl_rule_groups b on b.key = m.key$s$;
  end if;
  return query execute 'with src as (' || src || $q$),
  aid as (
    select s.school_id, min(case s.funding_type when 'Full' then 0 when 'Partial' then 1 when 'Not stated' then 2 else 3 end) as r
    from scholarships s
    where s.school_id is not null and (s.deadline is null or s.deadline >= current_date)
      and (coalesce(s.level,'') = '' or lower(s.level) ~ case when lower($1) = 'masters' then 'postgrad|master|\mgraduate' else 'undergrad|bachelor|first-year' end)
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
              from (select case $6 when 'ielts' then p.min_ielts when 'toefl' then p.min_toefl when 'duolingo' then p.min_duolingo end as v) x) end as e,
      case when lower($1) = 'masters' or p.subject_needs is null or p.subject_needs = '[]' then 'm'
        when not exists (select 1 from jsonb_array_elements(p.subject_needs) x
                         where (select count(*) from jsonb_array_elements_text(x->'any') as v(subject) where lower(v.subject) = any($15)) < (x->>'need')::int) then 'p'
        when cardinality(array_remove($15, 'a foreign language')) < 3 then 'u' else 'f' end as b
    from src p
    where p.level = lower($1) and (cardinality($3) = 0 or p.country = any($3))
  ),
  ranked as (
    select c.*, (w = 'p')::int + (s = 'p')::int + (e = 'p')::int + (b = 'p')::int as met,
      -- "SAT is optional" and "no English test needed" are ticks, but a result that meets a stated minimum counts first on a tie.
      (w = 'p')::int + (s = 'p' and c.sat_policy = 'required')::int + (e = 'p' and not coalesce(c.english_test_waiver, false))::int + (b = 'p')::int as proved,
      case when 'f' in (w, s, e, b) then 5 when 'p' in (w, s, e, b) then 0 when 't' in (w, s, e, b) then 1 when 'u' in (w, s, e, b) then 2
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
  $q$ using p_level, p_q, (select coalesce(array_agg(lower(x)), '{}') from unnest(p_countries) x), worst, p_sat, p_test, p_score, p_class, p_gpa, scale, classes, p_limit, eng, marks, coalesce(p_subjects, '{}');
end
$function$;

revoke all on function public.intl_eligibility(text, text, text[], text[], integer, text, numeric, text, numeric, integer, text[]) from public, anon;
grant execute on function public.intl_eligibility(text, text, text[], text[], integer, text, numeric, text, numeric, integer, text[]) to authenticated;

commit;
