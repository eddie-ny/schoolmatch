"""Build step323: average graduate fee per US public school, from IPEDS 2024-25 (provisional).

Source: https://nces.ed.gov/ipeds/tablefiles/zipfiles/IPEDS_2024-25_Provisional.zip
Table Cost1_2024: TUITION7 (out-of-state average tuition, full-time graduates) + FEE7 (required fees).
scripts/data/us_graduate_fees_2024-25.json holds [school name in our database, city or null, IPEDS unit id, tuition, required fees].

Run from the repo root: python3 scripts/gen_us_masters_fees.py
"""
import json

ROWS = json.load(open('scripts/data/us_graduate_fees_2024-25.json'))
PROGRAMMES = 17867  # US master's at these schools, counted on the live database 22 Dec 2026
OLD = "Minimum grades, test scores, English requirements and fees are set by the school, so check them on the school's website before you apply."
NEW = ("Minimum grades, test scores and English requirements are set by the school, so check them on the school's website before you apply. "
       "The fee shown is the school's average for full-time graduate students from outside the state in 2024/25 (tuition and required fees, from US government data). "
       "This programme can cost more or less, so check its price with the school.")
TAG = 'us-masters-fees-20261222'


def q(s):
    return 'null' if s is None else "'" + s.replace("'", "''") + "'"


values = ',\n'.join(f'({q(n)},{q(c)},{u},{int(t + f)})' for n, c, u, t, f in ROWS)
load = f"""create temp table uf (school text, city text, unitid int, fee int) on commit drop;
insert into uf values
{values};
"""
change = f"""update public.programs p set
  fees_usd = uf.fee,
  entry_note = replace(p.entry_note, {q(OLD)}, {q(NEW)}),
  internal_note = coalesce(p.internal_note || ' ', '') || 'Fee: IPEDS 2024-25 provisional, Cost1_2024 TUITION7 + FEE7, unit ' || uf.unitid || ' ({TAG}).'
from uf join public.schools s on s.name = uf.school and s.country = 'United States' and (uf.city is null or s.city = uf.city)
where p.school_id = s.id and p.level = 'Masters' and p.fees_usd is null and p.fee_amount is null;
"""
check = f"""  select count(*), count(distinct school_id) into n, sc from public.programs where internal_note like '%{TAG}%';
  select count(*) into bad from public.programs where internal_note like '%{TAG}%' and (level <> 'Masters' or fees_usd not between 5000 and 70000 or entry_note not like '%The fee shown is the school''s average%' or entry_note like '%requirements and fees are set by the school%');
  if n <> {PROGRAMMES} or sc <> {len(ROWS)} then raise exception 'FAIL: % programmes at % schools (expected {PROGRAMMES} at {len(ROWS)})', n, sc; end if;
  if bad <> 0 then raise exception 'FAIL: % rows with a wrong fee or note', bad; end if;
"""
open('supabase/step323_us_masters_fees.sql', 'w').write(f"""-- step323: average graduate fee for US master's (public schools), 2024/25, from the US government's IPEDS data.
-- Fills empty fees only and says in the note that it is a school average. Merge the website and app change first: they label it as an average.
-- Run step323_us_masters_fees_TEST.sql first. Running this twice changes nothing the second time.
begin;
{load}{change}do $check$
declare n int; sc int; bad int;
begin
{check}end $check$;
commit;
""")
open('supabase/step323_us_masters_fees_TEST.sql', 'w').write(f"""-- step323 TEST. Makes the change twice, checks it, then throws everything away.
-- It ends with the error "TEST PASSED, rolled back"; an error starting with FAIL means a check failed. Nothing is kept.
begin;
create temp table uf_before on commit drop as select count(*) n, sum(p.fees_usd) f from public.programs p join public.schools s on s.id = p.school_id where not (s.country = 'United States' and p.level = 'Masters');
{load}{change}{change}do $check$
declare n int; sc int; bad int;
begin
{check}  select count(*) into bad from (select count(*) n, sum(p.fees_usd) f from public.programs p join public.schools s on s.id = p.school_id where not (s.country = 'United States' and p.level = 'Masters') except select * from uf_before) x;
  if bad <> 0 then raise exception 'FAIL: other programmes changed'; end if;
  raise exception 'TEST PASSED, rolled back: average fee for % US master''s at % schools, nothing else changed', n, sc;
end $check$;
rollback;
""")
