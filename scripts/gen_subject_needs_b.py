"""Build a later batch of subject rules (step335 on), same format and same reading rules as scripts/gen_subject_needs.py.
It only fills programmes that have no rule yet. Data: scripts/data/subject_needs_<date><letter>.json, one file per batch.

More reading rules:
- Pre-calculus, Advanced Functions (Ontario MHF4U) or Alberta Math 30-1 is not said to be Elective Mathematics, so it sets no elective by itself,
  and a programme where it is the only open question is left out. Only New Brunswick says that Ghana's "further Math" is needed for it.
- Canadian computer science = Information and Communication Technology, exercise science or kinesiology = Physical Education.
- New South Wales and UTS say no degree has subject prerequisites. Western Sydney: students without the assumed knowledge can still apply.

- Saskatchewan lets students in agriculture start with one subject missing, so one of Biology or Chemistry is the least they need.

Run from the repo root with the step number, data file, countries and reading date, for example:
python3 scripts/gen_subject_needs_b.py 335 scripts/data/subject_needs_2026-12-22b.json "Canada, Australia" "22 Dec 2026"
"""
import collections
import glob
import json
import sys

STEP, DATA, COUNTRIES, READ = sys.argv[1:]
NAME = f'step{STEP}_more_subject_needs'
PLACES = COUNTRIES.replace(', ', ' and ')
SQL_IN = ', '.join(f"'{c}'" for c in COUNTRIES.split(', '))
D = json.load(open(DATA))
rules = collections.defaultdict(list)
for pages in D.values():
    for p in pages:
        rules[json.dumps(p['needs'])] += p['ids']
ids = [i for l in rules.values() for i in l]
N, SET = len(ids), sum(len(l) for r, l in rules.items() if r != '[]')
old = {i for f in glob.glob('scripts/data/subject_needs_*.json') if f != DATA for pages in json.load(open(f)).values() for p in pages for i in p['ids']}
assert len(set(ids)) == N and not old & set(ids), 'a programme is listed twice'
rows = ',\n'.join(f"('{r}', '{{{','.join(sorted(l))}}}')" for r, l in sorted(rules.items()))
load = f"""create temp table subj (needs jsonb, ids uuid[]) on commit drop;
insert into subj values
{rows};
"""
change = "update public.programs p set subject_needs = s.needs from (select needs, unnest(ids) as id from subj) s where p.id = s.id and p.subject_needs is null;\n"
open(f'supabase/{NAME}.sql', 'w').write(f"""-- step{STEP}: the subjects {N} more programmes in {PLACES} ask for, read from the {len(D)} schools' own pages on {READ}.
-- {SET} need certain subjects, {N - SET} set no elective subjects. Fills the column subject_needs of step334 where it is still empty. Nothing else changes.
-- Data: {DATA}. Run {NAME}_TEST.sql first. Running this twice changes nothing the second time.
-- The eligibility ranking picks the rules up at the next catalogue refresh, which runs by itself.
begin;
set local lock_timeout = '3s';
set local statement_timeout = '50s';
{load}{change}commit;
""")
open(f'supabase/{NAME}_TEST.sql', 'w').write(f"""-- step{STEP} TEST. Makes the change twice on a temporary copy of those programmes, checks it, then throws everything away.
-- It only reads the live tables, so the live pages are never blocked.
-- It ends with the error "TEST PASSED, rolled back"; an error starting with FAIL means a check failed. Nothing is kept.
begin;
set local statement_timeout = '50s';
{load}create temp table t on commit drop as select p.id, p.school_id, p.level, p.subject_needs from public.programs p where p.id in (select unnest(ids) from subj);
do $$
declare n int; m int;
begin
  select count(*) into n from subj s, unnest(s.ids) i left join pg_temp.t p on p.id = i where p.id is null;
  if n > 0 then raise exception 'FAIL: % programmes are not in the database', n; end if;
  select count(*) into n from pg_temp.t where subject_needs is not null;
  if n > 0 then raise exception 'FAIL: % programmes already have a rule (was step{STEP} already run?)', n; end if;
end $$;
{change.replace('public.programs', 'pg_temp.t')}do $$
declare n int; m int;
begin
  select count(*), count(*) filter (where subject_needs <> '[]') into n, m from pg_temp.t where subject_needs is not null;
  if n <> {N} or m <> {SET} then raise exception 'FAIL: filled % with % rules, expected {N} and {SET}', n, m; end if;
  select count(*) into n from pg_temp.t p join schools s on s.id = p.school_id where s.country not in ({SQL_IN}) or p.level = 'Masters';
  if n > 0 then raise exception 'FAIL: % rules on the wrong programmes', n; end if;
  select count(*) into n from pg_temp.t p, jsonb_array_elements(p.subject_needs) g where jsonb_array_length(g->'any') < (g->>'need')::int;
  if n > 0 then raise exception 'FAIL: % rules cannot be met', n; end if;
  {change.replace('public.programs', 'pg_temp.t').strip()}
  get diagnostics n = row_count;
  if n > 0 then raise exception 'FAIL: the second run changed % rows', n; end if;
  raise exception 'TEST PASSED, rolled back';
end $$;
rollback;
""")
print(N, SET, len(rules), len(D))
