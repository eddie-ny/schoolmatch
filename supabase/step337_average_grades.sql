-- step337, part 1 of 2: schools abroad that ask for an AVERAGE WASSCE grade.
-- Until now that average was stored as "this grade in all six subjects", which turns away students the school would take.
-- Adds one column, programs.wassce_average, for example {"grade":"C4","of":5,"core":[1],"floor":"E8"}:
--   grade = the average needed, of = how many subjects count (the best ones; 6 when the school names no number),
--   core = subjects that always count (1 English, 2 Mathematics), floor = no counted subject may be lower than this.
-- The average is taken over the grade numbers (A1 = 1 ... F9 = 9). Schools may use percentages, so a result close to the line can differ.
-- Read on 24 Dec 2026 on each school's own site: Ottawa, Laurentian, Memorial, Manitoba, Iowa, James Madison.
-- Brock and Winnipeg confirmed the same day through a web search of their own pages (they refuse the cloud). St. Thomas: our reading of its page in Nov 2026. UNBC: its Ghana sheet from Sept 2021, the newest found.
-- Sources: scripts/data/average_grade_rules_2026-12-24.json.
-- Run step337_average_grades_TEST.sql first, and step337b_average_in_ranking.sql right after. Running this twice changes nothing the second time.
-- Undo: update public.programs set min_wassce_grade = 'C4' ... (old grades: C4 Brock, St. Thomas, Laurentian, Memorial; B3 Ottawa, Winnipeg; C5 Manitoba; D7 UNBC; none Iowa, James Madison),
--   then drop the column (after undoing part 2).
-- The column goes in first and on its own, so the live pages are never blocked while the rows are filled.
begin;
set local lock_timeout = '3s';
alter table public.programs add column if not exists wassce_average jsonb;
comment on column public.programs.wassce_average is 'Average WASSCE grade the school asks for: {"grade":"C4","of":5,"core":[1],"floor":"E8"}. The best "of" subjects count, core (1 English, 2 Mathematics) always, none below floor. null = no such rule';
commit;
begin;
set local lock_timeout = '5s';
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
update public.programs p set wassce_average = n.rule, min_wassce_grade = null,
  internal_note = concat_ws(' ', nullif(p.internal_note, ''), 'Average grade rule from the school site (avg-grade-20261224).')
from avg_new n where p.id = n.id and coalesce(p.internal_note, '') not like '%avg-grade-20261224%';
commit;
