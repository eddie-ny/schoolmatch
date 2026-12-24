"""Build step333: entry rules outside the UK (Australia, Canada, Ireland, Netherlands, US).

scripts/data/abroad_entry_rules_2026-12-22.json holds what each school's own site said on 22 Dec 2026:
  exceptions:   courses that often ask for a higher English score; a school's general score is not used for them
  clinical:     courses where a school's general WASSCE or "no English test" rule is not used
  school_ielts: general IELTS score per school and level. pattern = only courses with this name, skip = never these,
                exceptions = false when the page gives the score for exactly these courses. The first match counts.
  ielts:        {school: {IELTS overall: [programme ids]}}, read on each programme's own page
  wassce:       bachelor's degrees. alone (is WASSCE alone enough?), grade (lowest grade in every subject),
                counts ([[grade, how many subjects at that grade or better]]), english (WASSCE English grade taken in
                place of a test), waiver (students from Ghana need no English test). Where alone is true, grade and
                counts replace the old grade.
Only empty IELTS scores are filled. Anything a school does not state is left empty, never estimated.

Run from the repo root: python3 scripts/gen_abroad_entry_rules.py
"""
import json

NAME, DATA, TAG = 'step333_abroad_entry_rules', 'scripts/data/abroad_entry_rules_2026-12-22.json', 'abroad-entry-20261222'
D = json.load(open(DATA))
COUNTRIES = "('Australia','Canada','Ireland','Netherlands','United States')"


def q(v):
    if v is None:
        return 'null'
    if isinstance(v, (bool, float, int)):
        return str(v).lower()
    return "'" + (v if isinstance(v, str) else json.dumps(v)).replace("'", "''") + "'"


general = [f"({n},{q(r['school'])},{q('{' + ','.join(r['levels']) + '}')},{r['ielts']},{q(r['pattern'])},{q(r['exceptions'])},{q(r['skip'])})"
           for n, r in enumerate(D['school_ielts'], 1)]
scores = [f"('{i}',{v})" for s in sorted(D['ielts']) for v, ids in sorted(D['ielts'][s].items()) for i in ids]
wassce = [f"({q(s)},{q(r.get('alone'))},{q(r.get('grade'))},{q(r.get('counts'))},{q(r.get('english'))},{q(r.get('waiver'))})"
          for s, r in sorted(D['wassce'].items())]
NL = ',\n'
load = f"""create temp table ab_general (ord int, school text, levels text[], ielts numeric, pattern text, exceptions boolean, skip text) on commit drop;
insert into ab_general values
{NL.join(general)};
create temp table ab_ielts (id uuid primary key, ielts numeric) on commit drop;
insert into ab_ielts values
{NL.join(scores)};
create temp table ab_wassce (school text primary key, alone boolean, grade text, counts jsonb, english text, waiver boolean) on commit drop;
insert into ab_wassce values
{NL.join(wassce)};
create temp table ab_new on commit drop as
with x as materialized (
  select p.*, s.name as school, coalesce(p.entry_note, '') like 'Taught in French%' as french, p.name ~* {q(D['clinical'])} as clinical, p.name ~* {q(D['exceptions'])} as special
  from public.programs p join public.schools s on s.id = p.school_id where s.country in {COUNTRIES}
    and (s.name in (select school from ab_general union select school from ab_wassce) or p.id in (select id from ab_ielts))
)
select x.id,
  coalesce(x.min_ielts, i.ielts, (
    select g.ielts from ab_general g
    where g.school = x.school and x.level = any (g.levels) and not x.french
      and (g.pattern is null or x.name ~* g.pattern) and (g.skip is null or x.name !~* g.skip)
      and (not g.exceptions or not x.special)
    order by g.ord limit 1)) as min_ielts,
  case when w.alone then case when not x.clinical then true end when w.alone = false then false else x.wassce_alone end as wassce_alone,
  case when w.alone then case when not x.clinical then w.grade end when w.alone = false then null else x.min_wassce_grade end as min_wassce_grade,
  case when w.alone then case when not x.clinical then w.counts end when w.alone = false then null else x.wassce_counts end as wassce_counts,
  case when x.clinical then x.min_wassce_english else coalesce(w.english, x.min_wassce_english) end as min_wassce_english,
  case when w.waiver and not x.clinical then true else x.english_test_waiver end as english_test_waiver
from x
left join ab_ielts i on i.id = x.id
left join ab_wassce w on w.school = x.school and x.level = 'Undergraduate';
delete from ab_new n using public.programs p where p.id = n.id
  and (p.min_ielts, p.wassce_alone, p.min_wassce_grade, p.wassce_counts, p.min_wassce_english, p.english_test_waiver)
    is not distinct from (n.min_ielts, n.wassce_alone, n.min_wassce_grade, n.wassce_counts, n.min_wassce_english, n.english_test_waiver);
"""
change = f"""update public.programs p set
  min_ielts = n.min_ielts, wassce_alone = n.wassce_alone, min_wassce_grade = n.min_wassce_grade, wassce_counts = n.wassce_counts,
  min_wassce_english = n.min_wassce_english, english_test_waiver = n.english_test_waiver,
  internal_note = coalesce(p.internal_note || ' ', '') || 'Entry rules read on the school site 22 Dec 2026 ({TAG}).'
from ab_new n where p.id = n.id;
"""
check = f"""  select count(*) into n from ab_ielts i left join public.programs p using (id) where p.min_ielts is distinct from i.ielts;
  if n <> 0 then raise exception 'FAIL: % programme scores not set', n; end if;
  select count(*) into n from (select school from ab_general union select school from ab_wassce) r where not exists (select 1 from public.schools s where s.name = r.school and s.country in {COUNTRIES});
  if n <> 0 then raise exception 'FAIL: % schools not found', n; end if;
  select count(*) into n from ab_new n0 join public.programs p using (id) where p.wassce_alone = false and (p.min_wassce_grade is not null or p.wassce_counts is not null);
  if n <> 0 then raise exception 'FAIL: % programmes with a grade that does not fit the rule', n; end if;
"""
HEAD = f"""-- Fills entry rules in Australia, Canada, Ireland, the Netherlands and the US from each school's own site (22 Dec 2026).
-- Data and sources: {DATA}.
"""
LIMITS = "set local lock_timeout = '5s';\nset local statement_timeout = '110s';\n"
open(f'supabase/{NAME}.sql', 'w').write(f"""-- step333: entry rules outside the UK.
{HEAD}-- Run {NAME}_TEST.sql first. Running this twice changes nothing the second time.
begin;
{LIMITS}{load}{change}do $check$
declare n int;
begin
{check}end $check$;
commit;
""")
open(f'supabase/{NAME}_TEST.sql', 'w').write(f"""-- step333 TEST. Makes the change, checks it, then throws everything away.
-- It ends with the error "TEST PASSED, rolled back"; an error starting with FAIL means a check failed. Nothing is kept.
{HEAD}begin;
{LIMITS}{load}create temp table ab_old on commit drop as select p.id, p.min_ielts from public.programs p join ab_new using (id);
{change}do $check$
declare n int; rows_ int; score int; more int; alone_ int; waive int; eng int;
begin
{check}  select count(*) into n from ab_old o join public.programs p using (id) where o.min_ielts is distinct from p.min_ielts and o.min_ielts is not null;
  if n <> 0 then raise exception 'FAIL: % scores that were already there changed', n; end if;
  select count(*), count(*) filter (where o.min_ielts is null and p.min_ielts is not null), count(*) filter (where p.wassce_alone = false), count(*) filter (where p.wassce_alone),
    count(*) filter (where p.english_test_waiver), count(*) filter (where p.min_wassce_english is not null)
    into rows_, score, more, alone_, waive, eng from ab_old o join public.programs p using (id);
  raise exception 'TEST PASSED, rolled back: % programmes change, % get an IELTS score, % need more than WASSCE, % take WASSCE alone, % need no English test, % take a WASSCE English grade', rows_, score, more, alone_, waive, eng;
end $check$;
rollback;
""")
print(len(general), 'general scores,', len(scores), 'programme scores,', len(wassce), 'WASSCE rules')
