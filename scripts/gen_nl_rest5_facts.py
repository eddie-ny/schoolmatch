#!/usr/bin/env python3
# Builds supabase/step325_nl_rest5_facts.sql and its _TEST.sql: course length, non-EU tuition fee, IELTS score and school admission
# information for the 149 programmes that step320 added at the last 5 Dutch schools (tag nl-rest5-20261222).
# Same format as step322 (scripts/gen_ie_nl_facts.py).
# Data: scripts/data/nl_rest5_facts_2026-12-22.json, one row per programme:
#   [school, programme, level, null, years, fee in EUR, fee year, fee source, IELTS overall, extra note]
# Every value was read on the school's own site on 22 Dec 2026 in the owner's browser (these sites block cloud requests).
# Tilburg fees: the per-programme fee lists (PDF) on the rates page, matched by the CROHO code on each course page.
# Zuyd fees: zuyd-collegegeld.nl, Zuyd's own fee tool (its data file lists each programme). Not stated = null, never guessed.
import json, os
from urllib.parse import urlparse
HERE = os.path.dirname(os.path.abspath(__file__))
ROWS = json.load(open(os.path.join(HERE, 'data', 'nl_rest5_facts_2026-12-22.json')))
OLD = 'Tuition fees and full entry requirements are not in this record: read them on the course page (the link on this programme).'
SRC_TAG = 'nl-rest5-20261222'
TAG = 'nl-rest5-facts-20261222'
NUFFIC = 'https://www.nuffic.nl/en/education-systems/ghana/level-of-diplomas'
WO_UG = 'Nuffic, the Dutch diploma recognition body, rates a WASSCE with C6 or better in at least 6 subjects as equal to a Dutch HAVO diploma. Research universities build on the higher VWO diploma, so WASSCE alone is often not enough.'
WO_PG = 'Nuffic rates a 4-year Ghanaian bachelor degree like a Dutch HBO bachelor or 2 years of a research-university bachelor. The university decides case by case and may ask for a pre-master.'
HBO_UG = 'Nuffic, the Dutch diploma recognition body, rates a WASSCE with C6 or better in at least 6 subjects as equal to a Dutch HAVO diploma, the usual entry level here. Some programmes also ask for set subjects.'
HBO_PG = 'Nuffic rates a 4-year Ghanaian bachelor degree like a Dutch HBO bachelor, the usual entry level here. Most masters also ask for a related bachelor.'

def info(link, fees=None, more=(), **k):
    return dict(link=link, info={**{a: b for a, b in k.items() if b}, **({'fees_link': fees} if fees else {}),
                                 'sources': list(dict.fromkeys([u for u in (link, fees, *more) if u]))})
def wo(link, fees, english, **k): return info(link, fees, ug=WO_UG, pg=WO_PG, english=english, more=(NUFFIC, *k.pop('more', ())), **k)
def hbo(link, fees, english, **k): return info(link, fees, ug=HBO_UG, pg=HBO_PG, english=english, more=(NUFFIC, *k.pop('more', ())), **k)

SCHOOLS = {
 'Tilburg University': wo('https://www.tilburguniversity.edu/education/bachelors-programs/application-and-admission', 'https://www.tilburguniversity.edu/students/administration/tuition-fees/rates',
   'Bachelors: IELTS Academic 6.0 with 5.5 for writing and speaking (Data Science asks 6.5). Masters: IELTS Academic 6.5 with 6.0 for writing and speaking; research masters 7.0. IELTS Online is not accepted.',
   more=('https://www.tilburguniversity.edu/education/masters-programs/admission-application',)),
 'NHL Stenden University of Applied Sciences': hbo('https://www.nhlstenden.com/en/practical-information/admission-and-application', None,
   'IELTS Academic 6.0 overall, with an advised 5.0 for each part. The online version of the test is not accepted.'),
 'Breda University of Applied Sciences': hbo('https://www.buas.nl/en/international-students/admission-and-application', None,
   'IELTS Academic 6.0 overall with 6.0 for speaking for most programmes. The MSc Leisure and Tourism Studies asks 6.5.'),
 'Zuyd University of Applied Sciences': hbo('https://www.zuyd.nl/en/programme-choice/admission-and-registration', 'https://www.zuyd.nl/en/programme-choice/tuition-fees',
   'IELTS Academic 6.0 overall, taken at a test centre.', more=('https://zuyd-collegegeld.nl/en',)),
 'Van Hall Larenstein University of Applied Sciences': hbo('https://www.vhluas.com/programmes/bachelor/international-development-management/', 'https://www.vhluas.com/finances/tuition-fees/',
   'Bachelors: IELTS Academic 6.0 overall with no part below 5.0, taken at a test centre.'),
}

def tail(r):
    school, _, _, _, _, fee, year, src, _, extra = r
    out = []
    if fee:
        out.append(f"Fee: what students from outside the EU pay per year{' in ' + year if year else ''} ({urlparse(src).netloc}, read 22 Dec 2026).")
    elif 'fee' not in extra.lower():
        out.append('The fee is not in this record: check it on the course page.')
    if extra: out.append(extra)
    out.append('Full entry requirements are on the course page (the link on this programme).')
    return ' '.join(out)

def q(v): return 'null' if v is None or v == '' else str(v) if isinstance(v, (int, float)) else "'" + v.replace("'", "''") + "'"
def values(rows): return ',\n'.join('(' + ','.join(q(c) for c in r) + ')' for r in rows)

tails = {t: i + 1 for i, t in enumerate(dict.fromkeys(tail(r) for r in ROWS))}
srcs = {u: i + 1 for i, u in enumerate(dict.fromkeys(r[7] for r in ROWS if r[7]))}
facts = [(r[0], r[1], r[2], r[4], r[5], srcs.get(r[7]), r[8], tails[tail(r)]) for r in ROWS]
schools = [(n, v['link'], json.dumps(v['info'], ensure_ascii=False)) for n, v in SCHOOLS.items()]
assert set(SCHOOLS) == {r[0] for r in ROWS}
assert not any('\u2014' in str(x) for x in list(tails) + schools + [r[9] for r in ROWS])
n = lambda i: sum(1 for r in ROWS if r[i] is not None and r[i] != '')
N, YEARS, FEES, IELTS = len(ROWS), n(4), n(5), n(8)
NAMES = ','.join(q(s) for s in SCHOOLS)

SETUP = f"""drop table if exists fx; drop table if exists fx_tail; drop table if exists fx_src; drop table if exists fx_school;
create temp table fx_tail as select * from (values
{values([(i, t) for t, i in tails.items()])}
) as v(id,txt);
create temp table fx_src as select * from (values
{values([(i, u) for u, i in srcs.items()])}
) as v(id,url);
create temp table fx as select v.school,v.name,v.level,v.years::numeric,v.fee::numeric,v.src::int,v.ielts::numeric,v.tail from (values
{values(facts)}
) as v(school,name,level,years,fee,src,ielts,tail);
create temp table fx_school as select * from (values
{values(schools)}
) as v(school,link,info);
"""
# Only empty columns are filled, so a value someone typed in by hand is never replaced and a rerun changes nothing.
UPDATE = f"""update public.programs p set
  duration_years = coalesce(p.duration_years, f.years),
  fee_amount = case when p.fees_usd is null and p.fee_amount is null then f.fee else p.fee_amount end,
  fee_currency = case when p.fees_usd is null and p.fee_amount is null and f.fee is not null then 'EUR' else p.fee_currency end,
  min_ielts = coalesce(p.min_ielts, f.ielts),
  entry_note = replace(p.entry_note, {q(OLD)}, t.txt),
  internal_note = p.internal_note || ' Facts read 22 Dec 2026 ({TAG}).' || coalesce(' Fee: ' || u.url, '')
from fx f
join public.schools s on s.name = f.school and s.country = 'Netherlands'
join fx_tail t on t.id = f.tail
left join fx_src u on u.id = f.src
where p.school_id = s.id and p.name = f.name and p.level = f.level and p.mode = 'Regular'
  and p.internal_note like '%{SRC_TAG}%' and p.internal_note not like '%{TAG}%';
update public.schools s set admission_info = f.info::jsonb, admission_link = coalesce(s.admission_link, f.link), admission_checked = date '2026-12-22'
from fx_school f where s.name = f.school and s.country = 'Netherlands' and s.admission_info is null;
"""
HEAD = f"""-- step325: course length, tuition fee for non-EU students, IELTS score and school admission information for the 149 programmes
-- that step320 added at Tilburg, NHL Stenden, Breda, Zuyd and Van Hall Larenstein.
-- {N:,} programmes: length for {YEARS:,}, fee for {FEES:,}, IELTS for {IELTS:,}. Admission information for {len(SCHOOLS)} schools.
-- Everything was read on the schools' own sites on 22 Dec 2026. What a school does not state stays empty.
-- Fills empty columns only; a rerun changes nothing. Run after step320. Generator: scripts/gen_nl_rest5_facts.py.
"""
CHECK = f"""do $check$
declare n int; y int; f int; i int; a int; bad int; left_ int;
begin
  select count(*), count(duration_years), count(fee_amount), count(min_ielts) into n, y, f, i from public.programs where internal_note like '%{TAG}%';
  select count(*) into a from public.schools where country = 'Netherlands' and name in ({NAMES}) and admission_checked = date '2026-12-22' and admission_info is not null;
  select count(*) into bad from public.programs where internal_note like '%{TAG}%' and ((fee_amount is null) <> (fee_currency is null) or fee_amount not between 2000 and 30000 or duration_years not between 1 and 6 or min_ielts not between 6 and 8);
  select count(*) into left_ from public.programs where internal_note like '%{TAG}%' and entry_note like '%are not in this record: read them%';
"""
RULES = f"""  if n <> {N} then raise exception 'FAIL: expected {N} programmes, got %. Is step320 applied?', n; end if;
  if y <> {YEARS} or f <> {FEES} or i <> {IELTS} then raise exception 'FAIL: length %, fee %, IELTS % (expected {YEARS}, {FEES}, {IELTS})', y, f, i; end if;
  if a <> {len(SCHOOLS)} then raise exception 'FAIL: admission information at % of {len(SCHOOLS)} schools', a; end if;
  if bad <> 0 then raise exception 'FAIL: % rows with a value out of range', bad; end if;
  if left_ <> 0 then raise exception 'FAIL: % rows still have the old note', left_; end if;
"""
OUT = os.path.join(HERE, '..', 'supabase', 'step325_nl_rest5_facts')
open(OUT + '.sql', 'w').write(HEAD + 'begin;\n' + SETUP + UPDATE + CHECK + RULES + '  raise notice \'step325 done: % programmes\', n;\nend $check$;\ncommit;\n')
open(OUT + '_TEST.sql', 'w').write("""-- step325 TEST. Run as one piece in the SQL editor. It makes the change (twice, to prove a rerun changes nothing), checks it, then throws
-- everything away. It ends with the error "TEST PASSED, rolled back" plus the numbers; an error starting with FAIL means a check failed. Nothing is kept.
begin;
create temp table fx_before as select count(*) n, count(fee_amount) f, count(duration_years) y, count(min_ielts) i, count(admission_info) s from public.programs p join public.schools s on s.id = p.school_id where p.internal_note not like '%""" + SRC_TAG + """%';
""" + SETUP + UPDATE + UPDATE + CHECK + RULES + """  select count(*) into bad from (select count(*), count(p.fee_amount), count(p.duration_years), count(p.min_ielts), count(s.admission_info) from public.programs p join public.schools s on s.id = p.school_id where p.internal_note not like '%""" + SRC_TAG + """%' and s.name not in (""" + NAMES + """) except select b.n, b.f, b.y, b.i, b.s from fx_before b) x;
  if bad <> 0 then raise exception 'FAIL: other programmes changed'; end if;
  raise exception 'TEST PASSED, rolled back: % programmes, length for %, fee for %, IELTS for %, admission information at % schools, other programmes untouched', n, y, f, i, a;
end $check$;
rollback;
""")
print(N, YEARS, FEES, IELTS, len(SCHOOLS), 'schools', len(tails), 'notes', len(srcs), 'sources')
