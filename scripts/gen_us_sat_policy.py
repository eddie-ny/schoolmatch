"""Build step338_us_sat_policy: the SAT rule for US bachelor's programmes that have none.

scripts/data/us_sat_policy_2026-12-25.json holds, per school id: the policy, the school's own page, and what it says in short.
The pages were read through a web search limited to each school's own site (most of these sites refuse our cloud requests).
required = first-year students must send a score. optional = they may. not_considered = the school does not look at scores for admission.
leave_empty = programmes at that school with a stricter or unclear rule of their own. Schools whose pages disagree are not in the file.

Run from the repo root: python3 scripts/gen_us_sat_policy.py
"""
import collections
import json

NAME, DATA = 'step338_us_sat_policy', 'scripts/data/us_sat_policy_2026-12-25.json'
D = json.load(open(DATA))
skip = sorted(i for r in D.values() for i in r.get('leave_empty', []))
by = collections.Counter(r['policy'] for r in D.values())
load = ("create temp table sat (school_id uuid primary key, policy text not null) on commit drop;\ninsert into sat values\n"
        + ',\n'.join(f"('{i}', '{r['policy']}')" for i, r in sorted(D.items())) + ';\n')
where = ("p.school_id = s.school_id and p.level = 'Undergraduate' and p.sat_policy is null\n  and p.id not in ("
         + ', '.join(f"'{i}'" for i in skip) + ')')
change = f"update public.programs p set sat_policy = s.policy from sat s where {where};\n"
N = 4521
open(f'supabase/{NAME}.sql', 'w').write(f"""-- step338: the SAT rule for {N} US bachelor's programmes at {len(D)} schools that had none, from each school's own pages on 25 Dec 2026.
-- Schools: {by['optional']} optional, {by['not_considered']} not considered, {by['required']} required. Only empty rules are filled. Nothing else changes.
-- Data: {DATA}. Run {NAME}_TEST.sql first. Running this twice changes nothing the second time.
-- The eligibility ranking picks the rules up at the next catalogue refresh, which runs by itself.
begin;
set local lock_timeout = '3s';
set local statement_timeout = '50s';
{load}{change}commit;
""")
copy = change.replace('public.programs', 'pg_temp.t')
open(f'supabase/{NAME}_TEST.sql', 'w').write(f"""-- step338 TEST. Makes the change twice on a temporary copy of those programmes, checks it, then throws everything away.
-- It only reads the live tables, so the live pages are never blocked.
-- It ends with the error "TEST PASSED, rolled back"; an error starting with FAIL means a check failed. Nothing is kept.
begin;
set local statement_timeout = '50s';
{load}create temp table t on commit drop as select p.id, p.school_id, p.level, p.sat_policy, p.sat_policy as before from public.programs p where p.school_id in (select school_id from sat);
{copy}do $$
declare n int;
begin
  select count(*) into n from sat s left join schools c on c.id = s.school_id and c.country = 'United States' where c.id is null;
  if n > 0 then raise exception 'FAIL: % schools are not US schools in the database', n; end if;
  select count(*) into n from pg_temp.t where sat_policy is distinct from before;
  if n <> {N} then raise exception 'FAIL: filled %, expected {N}', n; end if;
  select count(*) into n from pg_temp.t where sat_policy is distinct from before and (before is not null or level <> 'Undergraduate');
  if n > 0 then raise exception 'FAIL: % rules on the wrong programmes', n; end if;
  select count(*) into n from pg_temp.t where sat_policy is not null and sat_policy not in ('required', 'optional', 'not_considered');
  if n > 0 then raise exception 'FAIL: % unknown rules', n; end if;
  select count(*) into n from pg_temp.t where level = 'Undergraduate' and sat_policy is null;
  if n <> {len(skip)} then raise exception 'FAIL: % left empty at these schools, expected {len(skip)}', n; end if;
  {copy.strip()}
  get diagnostics n = row_count;
  if n > 0 then raise exception 'FAIL: the second run changed % rows', n; end if;
  raise exception 'TEST PASSED, rolled back';
end $$;
rollback;
""")
print(len(D), dict(by), len(skip))
