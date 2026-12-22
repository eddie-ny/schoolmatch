"""Build step330: entry rules for UK undergraduate programmes (WASSCE and IELTS).

scripts/data/uk_entry_rules_2026-12-22.json holds what each university's own site said on 22 Dec 2026:
  rules:        {school: alone (is WASSCE alone enough for Year 1?), grade (lowest grade in every subject),
                 counts ([[grade, how many subjects at that grade or better]]), english (WASSCE English grade taken
                 in place of IELTS), english_up_to (highest course IELTS that grade covers, 6.5 if not given),
                 foundation (counts for the degrees with a foundation year), why}}
  school_ielts: one IELTS score for the whole school, where the old value was wrong
  ielts:        {school: {IELTS overall: [programme ids]}}, read on each programme's own course page
Anything a university does not state is left empty, never estimated.

Run from the repo root: python3 scripts/gen_uk_entry_rules.py
"""
import json

NAME, DATA, TAG = 'step330_uk_entry_rules', 'scripts/data/uk_entry_rules_2026-12-22.json', 'uk-entry-20261222'
D = json.load(open(DATA))


def q(v):
    if v is None:
        return 'null'
    if isinstance(v, (bool, float, int)):
        return str(v).lower()
    return "'" + (v if isinstance(v, str) else json.dumps(v)).replace("'", "''") + "'"


rules = [f"({q(s)},{q(r['alone'])},{q(r.get('grade'))},{q(r.get('counts'))},{q(r.get('english'))},{q(r.get('english_up_to', 6.5))},{q(r.get('foundation'))},{q(D['school_ielts'].get(s))})"
         for s, r in sorted(D['rules'].items())]
scores = [f"('{i}',{v})" for s in sorted(D['ielts']) for v, ids in sorted(D['ielts'][s].items()) for i in ids]
N = len(scores)
columns = """alter table public.programs
  add column if not exists wassce_alone boolean,
  add column if not exists wassce_counts jsonb,
  add column if not exists min_wassce_english text;
comment on column public.programs.wassce_alone is 'false = the school does not take WASSCE alone for this programme (a foundation year or another qualification comes first), true = it does, null = not known';
comment on column public.programs.wassce_counts is 'On top of min_wassce_grade: [[grade, number of subjects at that grade or better], ...]';
comment on column public.programs.min_wassce_english is 'WASSCE English grade the school takes in place of an English test, null = not known';
"""
load = f"""create temp table uk_rule (school text primary key, alone boolean, grade text, counts jsonb, english text, english_up_to numeric, foundation jsonb, ielts numeric) on commit drop;
insert into uk_rule values
{(','+chr(10)).join(rules)};
create temp table uk_ielts (id uuid primary key, ielts numeric) on commit drop;
insert into uk_ielts values
{(','+chr(10)).join(scores)};
create temp table uk_new on commit drop as
select id, case when fy then (foundation is not null and not clinical) or null when alone and clinical then null else alone end as wassce_alone,
  case when fy and not clinical then foundation when not fy and alone and not clinical then counts end as wassce_counts,
  case when not fy and alone and not clinical then grade end as min_wassce_grade,
  case when not fy and not clinical and coalesce(new_ielts, 6) <= english_up_to then english end as min_wassce_english,
  new_ielts as min_ielts, has_rule
from (
  select p.id, r.*, r.school is not null as has_rule,
    p.name ~* 'foundation|year 0|year zero' or coalesce(p.entry_note, '') like 'This course includes a compulsory foundation year%' as fy,
    p.name ~* '\\m(medicine|medical doctor|nurs|midwi|dent|pharmacy|physiotherapy|paramedic|occupational th|social work|veterinary|chiropractic|osteopath|radiograph|radiotherapy|operating department|podiatry|diet|speech and language|optometry|orthoptic|audiology|nutrition)' as clinical,
    coalesce(i.ielts, r.ielts, p.min_ielts) as new_ielts
  from public.programs p join public.schools s on s.id = p.school_id
  left join uk_rule r on r.school = s.name left join uk_ielts i on i.id = p.id
  where s.country = 'United Kingdom' and (r.school is not null or i.id is not null)
) x;
"""
change = f"""update public.programs p set
  wassce_alone = n.wassce_alone,
  wassce_counts = n.wassce_counts,
  min_wassce_grade = case when n.has_rule then n.min_wassce_grade else p.min_wassce_grade end,
  min_wassce_english = n.min_wassce_english,
  min_ielts = n.min_ielts,
  internal_note = coalesce(p.internal_note || ' ', '') || 'Entry rules read on the university site 22 Dec 2026 ({TAG}).'
from uk_new n
where p.id = n.id and coalesce(p.internal_note, '') not like '%{TAG}%'
  and (p.wassce_alone, p.wassce_counts, p.min_wassce_grade, p.min_wassce_english, p.min_ielts)
    is distinct from (n.wassce_alone, n.wassce_counts, case when n.has_rule then n.min_wassce_grade else p.min_wassce_grade end, n.min_wassce_english, n.min_ielts);
"""
SAME = 'select count(*) c, md5(string_agg(md5(row(p.min_ielts, p.min_wassce_grade, p.wassce_alone, p.wassce_counts, p.min_wassce_english)::text), \'\' order by p.id)) h from public.programs p where p.id not in (select id from uk_new)'
check = f"""  select count(*) into n from uk_ielts i join uk_new x using (id) join public.programs p using (id) where p.min_ielts = i.ielts;
  if n <> {N} then raise exception 'FAIL: % IELTS scores (expected {N})', n; end if;
  select count(*) into n from uk_rule r where not exists (select 1 from public.schools s where s.name = r.school and s.country = 'United Kingdom');
  if n <> 0 then raise exception 'FAIL: % schools not found', n; end if;
  select count(*) into n from public.programs p join uk_new x using (id) where x.has_rule and (p.wassce_alone is distinct from true and p.min_wassce_grade is not null or p.wassce_alone and p.min_wassce_grade is null and p.wassce_counts is null);
  if n <> 0 then raise exception 'FAIL: % programmes with a grade that does not fit the rule', n; end if;
  select count(*) filter (where p.wassce_alone = false), count(*) filter (where p.wassce_alone), count(*) filter (where p.min_wassce_english is not null), count(*) filter (where p.min_ielts is not null)
    into no_, yes_, eng, n from public.programs p join public.schools s on s.id = p.school_id where s.country = 'United Kingdom';
"""
open(f'supabase/{NAME}.sql', 'w').write(f"""-- step330: entry rules for UK undergraduate programmes, read from each university's own site on 22 Dec 2026.
-- Adds three columns (wassce_alone, wassce_counts, min_wassce_english), sets the IELTS score of {N} programmes from their
-- course pages, and removes WASSCE grades that were only the English or foundation year grade. Data: {DATA}.
-- Run {NAME}_TEST.sql first. Running this twice changes nothing the second time.
begin;
{columns}{load}{change}do $check$
declare n int; no_ int; yes_ int; eng int;
begin
{check}end $check$;
commit;
""")
open(f'supabase/{NAME}_TEST.sql', 'w').write(f"""-- step330 TEST. Makes the change twice, checks it, then throws everything away.
-- It ends with the error "TEST PASSED, rolled back"; an error starting with FAIL means a check failed. Nothing is kept.
begin;
{columns}{load}create temp table uk_before on commit drop as {SAME};
{change}create temp table uk_first on commit drop as select md5(string_agg(md5(p::text), '' order by p.id)) h from public.programs p;
{change}do $check$
declare n int; no_ int; yes_ int; eng int;
begin
{check}  if (select md5(string_agg(md5(p::text), '' order by p.id)) from public.programs p) is distinct from (select h from uk_first) then raise exception 'FAIL: the second run changed something'; end if;
  if exists ({SAME} except select * from uk_before) then raise exception 'FAIL: other programmes changed'; end if;
  raise exception 'TEST PASSED, rolled back: % UK programmes need more than WASSCE, % take WASSCE alone, % take the WASSCE English grade, % have an IELTS score, nothing else changed', no_, yes_, eng, n;
end $check$;
rollback;
""")
print(len(rules), 'schools,', N, 'IELTS scores')
