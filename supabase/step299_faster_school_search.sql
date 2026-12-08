-- STEP 299 (NOT RUN YET. Needs the owner's approval. Run in the Supabase SQL editor, project "Pathfinder".)
-- Faster school search (search_schools). Measured 8 Dec 2026 with the database idle.
-- Problem: to count a school's matching programmes, the function joined program_groups to the school list in the
-- same step, so Postgres read every programme of every school (about 87,000 rows) and tested each one, instead of
-- using the text index (program_groups_search_idx) or the field index. One "computer science" search spent 0.6 s
-- there (EXPLAIN ANALYZE). On 7 Dec, with about 120 visitors, these searches took up to 8 s and timed out.
-- Fix: find the matching programme groups first, on their own (fm, qm), then count them per school. Same inputs,
-- same columns, same order. Only the inside of the function changes; grants stay as they are.
-- Checked before writing this file: 22 searches (Local and International, words, fields, levels, kinds, countries,
-- page 2) gave exactly the same rows from the old and the new version. International searches were 3 to 5 times
-- faster (nursing 76 -> 20 ms, Health 107 -> 24 ms, Engineering + Masters + "engineering" 177 -> 46 ms);
-- Local ones were about the same (6 to 12 ms).
-- search_programs_c is NOT changed: its searches took 2 to 18 ms when warm and a rewrite did not make them faster.

create or replace function public.search_schools(p_scope text default 'local'::text, p_q text default ''::text, p_field text default ''::text, p_level text default ''::text, p_kind text default ''::text, p_country text default ''::text, p_limit integer default 24, p_offset integer default 0)
 returns table(id uuid, name text, country text, city text, type text, category text, logo_url text, verified boolean, program_count integer, matched integer, matches text[], total bigint)
 language plpgsql
 stable security definer
 set search_path to 'public', 'extensions'
as $function$ begin return query execute $q$
  with sch as materialized (
    select s.id, s.name, s.country, s.city, s.type, s.category, s.logo_url, s.verified,
      coalesce(nullif(s.category,''),
        case when s.name ~* 'nurs|midwif' then 'Nursing college'
             when s.name ~* 'health' and s.name !~* 'universit' then 'Nursing college'
             when s.name ~* 'college of education' then 'College of Education'
             when s.name ~* 'technical university' then 'Technical University'
             else 'University' end) as kind,
      lower(s.name || ' ' || coalesce(s.city,'') || ' ' || coalesce(s.country,'')) as hay
    from schools s
    where (s.type is null or lower(s.type) = 'public' or (lower(s.type) = 'private' and lower(s.country) <> 'ghana'))
      and lower(s.name) <> 'public nursing and midwifery training colleges (ministry of health)'
      and (case lower($1) when 'local' then lower(s.country) = 'ghana' when 'intl' then lower(s.country) <> 'ghana' else true end)
      and (coalesce($6,'') = '' or lower(s.country) = lower($6))
  ), tot as materialized (
    select c.school_id, c.variant_count n, c.group_count gn
    from school_program_counts c join sch on sch.id = c.school_id
    where c.variant_count > 0
  ),
  -- Matching programme groups are found first, on their own, so the planner uses the text and field indexes.
  -- Joining them to the school list inside the same step made it read every programme of every school (8 Dec 2026: 0.6 s for one search).
  fm as materialized (
    select g.school_id
    from program_groups g
    where (coalesce($3,'') <> '' or coalesce($4,'') <> '')
      and (case lower($1) when 'local' then g.is_local when 'intl' then not g.is_local else true end)
      and (coalesce($3,'') = '' or lower(coalesce(g.field,'')) = any(public.field_matches($3)))
      and (coalesce($4,'') = '' or lower(coalesce(g.level,'Undergraduate')) = lower($4))
  ), qm as materialized (
    select g.school_id
    from program_groups g
    where coalesce(trim($2),'') <> ''
      and (case lower($1) when 'local' then g.is_local when 'intl' then not g.is_local else true end)
      and (coalesce($3,'') = '' or lower(coalesce(g.field,'')) = any(public.field_matches($3)))
      and (coalesce($4,'') = '' or lower(coalesce(g.level,'Undergraduate')) = lower($4))
      and g.search like '%' || lower(trim($2)) || '%'
  ), pf as materialized (
    select t.school_id, t.gn n from tot t
    where coalesce($3,'') = '' and coalesce($4,'') = ''
    union all
    (select fm.school_id, count(*)::int n from fm group by fm.school_id)
  ), pq as materialized (
    select qm.school_id, count(*)::int n from qm group by qm.school_id
  ), pg as (
    select s.id, s.name, s.country, s.city, s.type, s.kind, s.logo_url, s.verified, coalesce(t.n,0) program_count,
           (coalesce(trim($2),'') <> '' and s.hay not like '%' || lower(trim($2)) || '%') as by_query,
           case when coalesce(trim($2),'') <> '' and s.hay not like '%' || lower(trim($2)) || '%' then coalesce(pq.n,0) else coalesce(pf.n,0) end matched,
           count(*) over() total
    from sch s left join pf on pf.school_id = s.id left join pq on pq.school_id = s.id left join tot t on t.school_id = s.id
    where coalesce(t.n,0) > 0
      and (coalesce($5,'') = '' or lower(s.kind) = lower($5))
      and ((coalesce($3,'') = '' and coalesce($4,'') = '') or coalesce(pf.n,0) > 0)
      and (coalesce(trim($2),'') = '' or s.hay like '%' || lower(trim($2)) || '%' or coalesce(pq.n,0) > 0)
    order by s.name
    limit greatest(least($7, 100), 1) offset greatest($8, 0)
  )
  select pg.id, pg.name, pg.country, pg.city, pg.type, pg.kind, pg.logo_url, pg.verified, pg.program_count, pg.matched,
         case when pg.by_query or coalesce($3,'') <> '' or coalesce($4,'') <> '' then nm.names else null end matches,
         pg.total
  from pg
  left join lateral (
    select array_agg(x.name order by x.name) names
    from (
      select g.name from program_groups g
      where (pg.by_query or coalesce($3,'') <> '' or coalesce($4,'') <> '')
        and g.school_id = pg.id
        and (coalesce($3,'') = '' or lower(coalesce(g.field,'')) = any(public.field_matches($3)))
        and (coalesce($4,'') = '' or lower(coalesce(g.level,'Undergraduate')) = lower($4))
        and (not pg.by_query or g.search like '%' || lower(trim($2)) || '%')
      order by g.name limit 3
    ) x
  ) nm on true
  order by pg.name
$q$ using p_scope, p_q, p_field, p_level, p_kind, p_country, p_limit, p_offset; end 
$function$;

-- Check (should return 597 and a few school names; the count can change after new data is loaded):
select max(total) as nursing_schools, array_agg(name) as first_page from public.search_schools('intl', 'nursing', '', '', '', '', 12, 0);
