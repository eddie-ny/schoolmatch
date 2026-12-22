"""Build step334_subject_needs: the elective subjects a programme abroad needs.

scripts/data/subject_needs_2026-12-22.json holds, for each school, the course pages read on 22 Dec 2026:
  url    the school's own page
  needs  groups of subjects, every group must be met: [{"any": ["Physics", "Chemistry"], "need": 1}]. [] = the page says no set subjects.
  words  the school's own words the rule was read from
  ids    our programmes that point to that page
A page with no clear rule, or with rules that do not agree, is not in the file, so those programmes stay empty (not known).
A level subjects are written as the WASSCE elective of the same subject (A level Mathematics = Elective Mathematics). Subjects with
no WASSCE elective are left out of an "any of" group when the group has others that do. Core Mathematics never counts as Elective Mathematics.
Canada: the school's own WASSCE or Ghana rules (Toronto Metropolitan: its table for American and British students). A plain "Mathematics" sets no elective;
"Elective Mathematics" or calculus does. Australia: Mathematical Methods or Specialist Mathematics = Elective Mathematics, General Mathematics sets no elective,
and "assumed knowledge" or "recommended" is not a rule. The University of Sydney's mathematics rule does not apply to international students with a WASSCE.

Run from the repo root: python3 scripts/gen_subject_needs.py
"""
import collections
import json

NAME, DATA, TAG = 'step334_subject_needs', 'scripts/data/subject_needs_2026-12-22.json', 'subjects-20261222'
D = json.load(open(DATA))
rules = collections.defaultdict(list)
for pages in D.values():
    for p in pages:
        rules[json.dumps(p['needs'])] += p['ids']
N = sum(map(len, rules.values()))
SET = sum(len(i) for r, i in rules.items() if r != '[]')
assert len({i for ids in rules.values() for i in ids}) == N, 'a programme is listed twice'
q = lambda s: "'" + s.replace("'", "''") + "'"
column = """alter table public.programs add column if not exists subject_needs jsonb;
comment on column public.programs.subject_needs is 'Elective subjects the school asks for, every group must be met: [{"any":["Physics","Chemistry"],"need":1}]. [] = the school sets no subjects, null = not known';
"""
rows = ',\n'.join(f"({q(r)}, '{{{','.join(sorted(ids))}}}')" for r, ids in sorted(rules.items()))
load = f"""create temp table subj (needs jsonb, ids uuid[]) on commit drop;
insert into subj values
{rows};
"""
change = "update public.programs p set subject_needs = s.needs from (select needs, unnest(ids) as id from subj) s where p.id = s.id and p.subject_needs is distinct from s.needs;\n"
head = f"""-- step334, part 1 of 2: the elective subjects {N} programmes in the UK, Ireland, the Netherlands, Canada, Australia and China ask for,
-- read from each school's own course page on 22 Dec 2026. {SET} need certain subjects, {N - SET} pages say no subjects are set.
-- Adds one column (subject_needs) and fills it. Nothing else changes. Data: {DATA}.
-- Then run part 2, step334b_subjects_in_ranking.sql. Run {NAME}_TEST.sql first. Running this twice changes nothing the second time.
-- Undo: alter table public.programs drop column subject_needs; (after undoing part 2)
"""
open(f'supabase/{NAME}.sql', 'w').write(head + "-- The column goes in first and on its own, so the live pages are never blocked while the rows are filled.\nbegin;\nset local lock_timeout = '3s';\n" + column + "commit;\nbegin;\nset local lock_timeout = '3s';\n" + load + change + 'commit;\n')
test = f"""-- step334 TEST (part 1). Makes the change twice on a temporary copy of those programmes, checks it, then throws everything away.
-- It only reads the live tables, so the live pages are never blocked.
-- It ends with the error "TEST PASSED, rolled back"; an error starting with FAIL means a check failed. Nothing is kept.
begin;
set local statement_timeout = '50s';
{load}create temp table t on commit drop as select p.id, p.school_id, p.level, null::jsonb as subject_needs from public.programs p where p.id in (select unnest(ids) from subj);
{change.replace('public.programs', 'pg_temp.t')}do $$
declare n int; m int;
begin
  select count(*) into n from subj s, unnest(s.ids) i left join pg_temp.t p on p.id = i where p.id is null;
  if n > 0 then raise exception 'FAIL: % programmes are not in the database', n; end if;
  select count(*), count(*) filter (where subject_needs <> '[]') into n, m from pg_temp.t where subject_needs is not null;
  if n <> {N} or m <> {SET} then raise exception 'FAIL: filled % with % rules, expected {N} and {SET}', n, m; end if;
  select count(*) into n from pg_temp.t p join schools s on s.id = p.school_id where p.subject_needs is not null and (s.country not in ('United Kingdom', 'Ireland', 'Netherlands', 'Canada', 'Australia', 'China') or p.level = 'Masters');
  if n > 0 then raise exception 'FAIL: % rules on the wrong programmes', n; end if;
  select count(*) into n from pg_temp.t p, jsonb_array_elements(p.subject_needs) g where jsonb_array_length(g->'any') < (g->>'need')::int;
  if n > 0 then raise exception 'FAIL: % rules cannot be met', n; end if;
  update pg_temp.t p set subject_needs = s.needs from (select needs, unnest(ids) as id from subj) s where p.id = s.id and p.subject_needs is distinct from s.needs;
  get diagnostics n = row_count;
  if n > 0 then raise exception 'FAIL: the second run changed % rows', n; end if;
  raise exception 'TEST PASSED, rolled back';
end $$;
rollback;
"""
open(f'supabase/{NAME}_TEST.sql', 'w').write(test)
print(N, SET, len(rules))
