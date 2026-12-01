-- step290: faster school list, school search and Ghana programme list (1 Dec 2026). APPLIED 1 Dec 2026, results checked against the previous version.
--
-- Measured on the live database (explain analyze, read-only):
--   programs_summary for Ghana walked 30,440 programmes to return 1,000 (6.7 s; the limit is 8 s).
--   schools_summary counted programmes once per school. search_schools recounted the catalogue on every call.
--   refresh-program-groups ran every 30 minutes (about 14 s) even when nothing had changed.
--
-- 1. school_program_counts: the counts, worked out once per refresh.
-- 2. schools_summary and search_schools read those counts. Same columns.
-- 3. eligibility_programs(): the Ghana programme list in one call, found by school instead of by walking every programme.
-- 4. The 30 minute job refreshes only if programs or schools changed since its last run.
--
-- Counts can be up to 30 minutes old (search was already like this; schools_summary was live before).
-- After a data load, to see it at once: select public.refresh_catalogue(true);
-- Run SEPARATELY, on its own (vacuum cannot run in a transaction):  vacuum (analyze) public.programs;
-- Safe to run more than once. Revert notes are at the end.

begin;

-- 1. Counts per school
create materialized view if not exists public.school_program_counts as
select s.id as school_id,
       coalesce(p.n, 0)::int as program_count,       -- every programme row (schools_summary)
       coalesce(g.groups, 0)::int as group_count,    -- listed programmes, modes merged (search_schools "matched")
       coalesce(g.variants, 0)::int as variant_count -- listed programme rows (search_schools "program_count")
from public.schools s
left join (select school_id, count(*) as n from public.programs group by school_id) p on p.school_id = s.id
left join (select school_id, count(*) as groups, sum(variants) as variants from public.program_groups group by school_id) g on g.school_id = s.id;
create unique index if not exists school_program_counts_key on public.school_program_counts (school_id);
revoke all on public.school_program_counts from public, anon, authenticated;

-- 2. Same columns, order and types as before, so grants are kept.
create or replace view public.schools_summary as
select s.id, s.name, s.country, s.type, s.city, s.verified, s.demo, s.logo_url, s.category,
       coalesce(c.program_count, 0) as program_count
from public.schools s
left join public.school_program_counts c on c.school_id = s.id;

-- Differs from the live version in tot and pf (stored counts when no field or level is set) and in skipping unused names.
create or replace function public.search_schools(p_scope text default 'local'::text, p_q text default ''::text, p_field text default ''::text, p_level text default ''::text, p_kind text default ''::text, p_country text default ''::text, p_limit integer default 24, p_offset integer default 0)
 returns table(id uuid, name text, country text, city text, type text, category text, logo_url text, verified boolean, program_count integer, matched integer, matches text[], total bigint)
 language plpgsql stable security definer set search_path to 'public', 'extensions'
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
  ), pf as materialized (
    select t.school_id, t.gn n from tot t
    where coalesce($3,'') = '' and coalesce($4,'') = ''
    union all
    (select g.school_id, count(*)::int n
     from program_groups g join sch on sch.id = g.school_id
     where (coalesce($3,'') <> '' or coalesce($4,'') <> '')
       and (coalesce($3,'') = '' or lower(coalesce(g.field,'')) = any(public.field_matches($3)))
       and (coalesce($4,'') = '' or lower(coalesce(g.level,'Undergraduate')) = lower($4))
     group by g.school_id)
  ), pq as materialized (
    select g.school_id, count(*)::int n
    from program_groups g join sch on sch.id = g.school_id
    where coalesce(trim($2),'') <> ''
      and (coalesce($3,'') = '' or lower(coalesce(g.field,'')) = any(public.field_matches($3)))
      and (coalesce($4,'') = '' or lower(coalesce(g.level,'Undergraduate')) = lower($4))
      and g.search like '%' || lower(trim($2)) || '%'
    group by g.school_id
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
$q$ using p_scope, p_q, p_field, p_level, p_kind, p_country, p_limit, p_offset; end $function$;

-- 3. One JSON array, so the 1,000 row cap does not apply. Only columns the two summary views already show to visitors.
create or replace function public.eligibility_programs()
 returns jsonb language sql stable security definer set search_path to '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', p.id, 'school_id', p.school_id, 'name', p.name, 'level', p.level, 'field', p.field, 'demo', p.demo,
    'group_name', coalesce(p.group_name, p.name), 'mode', p.mode, 'campus', p.campus,
    'entry_qualification', p.entry_qualification, 'school_name', s.name, 'school_country', s.country) order by p.id), '[]'::jsonb)
  from public.programs p join public.schools s on s.id = p.school_id
  where p.school_id = any (array(select x.id from public.schools x where lower(x.country) = 'ghana'));
$$;
revoke all on function public.eligibility_programs() from public;
grant execute on function public.eligibility_programs() to anon, authenticated;

-- 4. Remember that something changed. Rows are inserted, never updated, so writers do not wait for a refresh.
create table if not exists public.catalogue_changes (
  id bigint generated always as identity primary key,
  at timestamptz not null default now()
);
alter table public.catalogue_changes enable row level security; -- no policies: server only
revoke all on public.catalogue_changes from public, anon, authenticated;

create or replace function public.note_catalogue_change()
 returns trigger language plpgsql security definer set search_path to '' as $$
begin
  insert into public.catalogue_changes default values;
  return null;
end $$;
revoke all on function public.note_catalogue_change() from public, anon, authenticated;

drop trigger if exists note_catalogue_change on public.programs;
create trigger note_catalogue_change after insert or update or delete or truncate on public.programs
  for each statement execute function public.note_catalogue_change();
drop trigger if exists note_catalogue_change on public.schools;
create trigger note_catalogue_change after insert or update or delete or truncate on public.schools
  for each statement execute function public.note_catalogue_change();

-- Changes are cleared before refreshing, so one that commits later leaves its row for the next run.
-- If a refresh fails, the whole call rolls back and the rows stay.
create or replace function public.refresh_catalogue(p_force boolean default false)
 returns boolean language plpgsql set search_path to '' as $$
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
  return true;
end $$;
revoke all on function public.refresh_catalogue(boolean) from public, anon, authenticated, service_role;

insert into public.catalogue_changes default values; -- so the first run refreshes once
select cron.schedule('refresh-program-groups', '*/30 * * * *', 'select public.refresh_catalogue()');

commit;

notify pgrst, 'reload schema';

-- Revert, in this order:
--   select cron.schedule('refresh-program-groups', '*/30 * * * *', 'refresh materialized view concurrently public.program_groups; refresh materialized view public.program_group_counts; refresh materialized view concurrently public.program_field_counts');
--   drop trigger note_catalogue_change on public.programs; drop trigger note_catalogue_change on public.schools;
--   drop function public.refresh_catalogue(boolean), public.note_catalogue_change(), public.eligibility_programs(); drop table public.catalogue_changes;
--   Recreate the earlier schools_summary (step90) and search_schools, THEN drop materialized view public.school_program_counts.
