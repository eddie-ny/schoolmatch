"""Build a step that corrects SAT rules that are out of date on US bachelor's programmes.

The data file holds, per school id: the old rule, the new rule, the number of programmes, the school's own page and what it says in short,
as it applies to students from outside the US. The pages were read through a web search limited to each school's own site.
Dartmouth stays optional on purpose: it wants a test score, but accepts final WASSCE results in place of the SAT.

Run from the repo root: python3 scripts/gen_us_sat_fixes.py 339 scripts/data/us_sat_fixes_2026-12-25.json
"""
import json
import sys

STEP, DATA = sys.argv[1:]
NAME = f'step{STEP}_us_sat_fixes'
D = json.load(open(DATA))
N = sum(r['programmes'] for r in D.values())
REQ = sum(r['programmes'] for r in D.values() if r['to'] == 'required')
names = '\n'.join(f"-- {r['school']}: {r['from']} -> {r['to']}" for r in sorted(D.values(), key=lambda r: r['school']))
load = ("create temp table fix (school_id uuid primary key, old text not null, new text not null) on commit drop;\ninsert into fix values\n"
        + ',\n'.join(f"('{i}', '{r['from']}', '{r['to']}')" for i, r in sorted(D.items())) + ';\n')
change = "update public.programs p set sat_policy = f.new from fix f where p.school_id = f.school_id and p.level = 'Undergraduate' and p.sat_policy = f.old;\n"
copy = change.replace('public.programs', 'pg_temp.t')
open(f'supabase/{NAME}.sql', 'w').write(f"""-- step{STEP}: corrects the SAT rule of {N} US bachelor's programmes at {len(D)} schools, from each school's own pages.
{names}
-- Only rows that still hold the old rule are changed. Data: {DATA}.
-- Run {NAME}_TEST.sql first. Running this twice changes nothing the second time.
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
{load}create temp table t on commit drop as select p.id, p.school_id, p.level, p.sat_policy, p.sat_policy as before from public.programs p where p.school_id in (select school_id from fix);
{copy}do $$
declare n int; m int;
begin
  select count(*) into n from fix f left join schools c on c.id = f.school_id and c.country = 'United States' where c.id is null;
  if n > 0 then raise exception 'FAIL: % schools are not US schools in the database', n; end if;
  select count(*), count(*) filter (where sat_policy = 'required') into n, m from pg_temp.t where sat_policy is distinct from before;
  if n <> {N} or m <> {REQ} then raise exception 'FAIL: changed %, % to required; expected {N} and {REQ}', n, m; end if;
  select count(*) into n from pg_temp.t where sat_policy is distinct from before and level <> 'Undergraduate';
  if n > 0 then raise exception 'FAIL: % rules on the wrong programmes', n; end if;
  {copy.strip()}
  get diagnostics n = row_count;
  if n > 0 then raise exception 'FAIL: the second run changed % rows', n; end if;
  raise exception 'TEST PASSED, rolled back';
end $$;
rollback;
""")
print(len(D), N, REQ)
