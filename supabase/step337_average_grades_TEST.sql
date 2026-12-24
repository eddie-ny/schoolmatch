-- step337, TEST of part 1: schools abroad that ask for an AVERAGE WASSCE grade.
-- Until now that average was stored as "this grade in all six subjects", which turns away students the school would take.
-- Adds one column, programs.wassce_average, for example {"grade":"C4","of":5,"core":[1],"floor":"E8"}:
--   grade = the average needed, of = how many subjects count (the best ones; 6 when the school names no number),
--   core = subjects that always count (1 English, 2 Mathematics), floor = no counted subject may be lower than this.
-- The average is taken over the grade numbers (A1 = 1 ... F9 = 9). Schools may use percentages, so a result close to the line can differ.
-- Read on 24 Dec 2026 on each school's own site: Ottawa, Laurentian, Memorial, Manitoba, Iowa, James Madison.
-- Brock and Winnipeg confirmed the same day through a web search of their own pages (they refuse the cloud). St. Thomas: our reading of its page in Nov 2026. UNBC: its Ghana sheet from Sept 2021, the newest found.
-- Sources: scripts/data/average_grade_rules_2026-12-24.json.
-- This TEST works on a temporary copy of those programmes and only reads the live tables, so the live pages are never blocked.
-- It ends with the error "TEST PASSED, rolled back"; an error starting with FAIL means a check failed. Nothing is kept.
begin;
set local statement_timeout = '50s';
create temp table avg_rule (ord int, school text, country text, pattern text, skip text, rule jsonb) on commit drop;
insert into avg_rule values
(1,'Brock University','Canada',null,null,'{"grade":"C4","of":6}'),
(2,'St. Thomas University','Canada',null,null,'{"grade":"C4","of":5,"core":[1]}'),
(3,'University of Ottawa','Canada',null,null,'{"grade":"B3","of":6}'),
(4,'Laurentian University','Canada',null,null,'{"grade":"C4","of":6}'),
(5,'Memorial University of Newfoundland and Labrador','Canada',null,null,'{"grade":"C4","of":5,"core":[1,2],"floor":"E8"}'),
(6,'The University of Winnipeg','Canada',null,null,'{"grade":"B3","of":5,"core":[1],"floor":"E8"}'),
(7,'University of Northern British Columbia','Canada',null,null,'{"grade":"D7","of":5,"core":[1]}'),
(8,'University of Iowa','United States',null,'\m(medicine|medical doctor|nurs|midwi|dent|pharmacy|physiotherapy|paramedic|occupational th|social work|veterinary|chiropractic|osteopath|radiograph|radiotherapy|diet|speech|optometry|audiology|nutrition|teach|education)','{"grade":"C4","of":6}'),
(9,'James Madison University','United States',null,'\m(medicine|medical doctor|nurs|midwi|dent|pharmacy|physiotherapy|paramedic|occupational th|social work|veterinary|chiropractic|osteopath|radiograph|radiotherapy|diet|speech|optometry|audiology|nutrition|teach|education)','{"grade":"B3","of":6}'),
-- Manitoba sets it for each course. The first line that fits is used. A null rule means its page has no rule for entry straight from school, so the old C5 goes.
(10,'University of Manitoba','Canada','after-degree|environmental design|human ecology|midwifery|nursing|respiratory|dental|dentist|social work',null,null),
(11,'University of Manitoba','Canada','health sciences|health studies|kinesiology|physical education|recreation',null,'{"grade":"B2","of":4,"core":[1,2],"floor":"C6"}'),
(12,'University of Manitoba','Canada','bcomm|engineering',null,'{"grade":"B3","of":4,"core":[1,2],"floor":"C5"}'),
(13,'University of Manitoba','Canada','^bfa',null,'{"grade":"C5","of":3,"core":[1],"floor":"C6"}'),
(14,'University of Manitoba','Canada','^ba |agri|agroecology|food science|nutritional|geology|geophysics|earth sciences|geoscience|environmental s|physical geography|music|jazz',null,'{"grade":"C5","of":4,"core":[1,2],"floor":"C6"}'),
(15,'University of Manitoba','Canada','^bsc|computer science',null,'{"grade":"B3","of":4,"core":[1,2],"floor":"C6"}');
create temp table avg_new on commit drop as
  select distinct on (p.id) p.id, r.ord, r.rule
  from avg_rule r join public.schools s on s.name = r.school and s.country = r.country
  join public.programs p on p.school_id = s.id and p.level = 'Undergraduate'
  where (r.pattern is null or p.name ~* r.pattern) and (r.skip is null or p.name !~* r.skip)
  order by p.id, r.ord;
create temp table t on commit drop as select p.id, p.level, p.school_id, p.min_wassce_grade, p.internal_note, null::jsonb as wassce_average from public.programs p where p.id in (select id from avg_new);
do $$
declare n int; m int;
begin
  select count(*) into n from pg_temp.avg_rule r where not exists (select 1 from pg_temp.avg_new a where a.ord = r.ord);
  if n > 0 then raise exception 'FAIL: % rules fit no programme', n; end if;
  select count(*) into n from pg_temp.t where internal_note like '%avg-grade-20261224%';
  if n > 0 then raise exception 'FAIL: % programmes are already done (was step337 already run?)', n; end if;
end $$;
update pg_temp.t p set wassce_average = n.rule, min_wassce_grade = null,
  internal_note = concat_ws(' ', nullif(p.internal_note, ''), 'Average grade rule from the school site (avg-grade-20261224).')
from avg_new n where p.id = n.id and coalesce(p.internal_note, '') not like '%avg-grade-20261224%';
do $$
declare n int; m int; scale constant text[] := array['A1','B2','B3','C4','C5','C6','D7','E8','F9'];
begin
  select count(*), count(wassce_average) into n, m from pg_temp.t where internal_note like '%avg-grade-20261224%';
  if n <> 693 or m <> 684 then raise exception 'FAIL: % programmes changed, % with an average rule, expected 693 and 684', n, m; end if;
  select count(*) into n from pg_temp.t where min_wassce_grade is not null;
  if n > 0 then raise exception 'FAIL: % programmes keep the old grade', n; end if;
  select count(*) into n from pg_temp.t where array_position(scale, wassce_average->>'grade') is null and wassce_average is not null;
  if n > 0 then raise exception 'FAIL: % rules have a wrong grade', n; end if;
  select count(*) into n from (values
    -- rule, six grades (English first, Mathematics second), expected
    ('{"grade":"C4","of":6}'::jsonb, '{1,2,3,4,5,9}'::int[], true),
    ('{"grade":"C4","of":6}', '{4,4,4,4,4,5}', false),
    ('{"grade":"C4","of":5,"core":[1]}', '{4,4,4,4,4,9}', true),
    ('{"grade":"C4","of":5,"core":[1]}', '{9,4,4,4,4,4}', false),
    ('{"grade":"C4","of":5,"core":[1,2],"floor":"E8"}', '{1,9,1,1,1,1}', false),
    ('{"grade":"C5","of":4,"core":[1,2],"floor":"C6"}', '{6,6,9,9,4,4}', true),
    ('{"grade":"C5","of":4,"core":[1,2],"floor":"C6"}', '{7,1,1,1,1,1}', false)) c(rule, marks, want)
  where want is distinct from (select avg(t.mark) <= array_position(scale, rule->>'grade') and max(t.mark) <= coalesce(array_position(scale, rule->>'floor'), 9)
    from (select mark from unnest(marks) with ordinality u(mark, i) order by coalesce(rule->'core' @> to_jsonb(i), false) desc, mark limit (rule->>'of')::int) t);
  if n > 0 then raise exception 'FAIL: % example students got the wrong answer', n; end if;
  raise exception 'TEST PASSED, rolled back: 684 programmes get an average rule, 9 at Manitoba lose a grade its page does not give for them';
end $$;
rollback;
