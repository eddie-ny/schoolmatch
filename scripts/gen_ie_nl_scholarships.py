"""Writes supabase/stepNNN_ie_nl_scholarships.sql and its _TEST file.

Usage: python3 scripts/gen_ie_nl_scholarships.py [STEP DATA_JSON]
Default (step318): scripts/data/ie_nl_scholarships_2026-12-21.json.
step319 (Maynooth, SETU, Leiden, Tilburg, read in a normal browser because their
sites block cloud requests): 319 scripts/data/ie_nl_scholarships_2_2026-12-21.json.
Each row was read on the
school's own page (link) on 21 Dec 2026. Only scholarships open to non-EU/EEA
students that a student from Ghana can get (country-only awards for other
countries left out). funding_type is 'Full' only where the page says full.
"""
import json, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
DATA = os.path.join(HERE, 'data', 'ie_nl_scholarships_2026-12-21.json')

# Short course tags used while reading the pages, mapped to the programme field
# names the eligibility match compares against (src/lib/scholarshipMatch.js).
FIELD_MAP = {
    'Business': ['Business'],
    'Law': ['Legal Studies'],
    'Engineering': ['Engineering'],
    'Computer Science': ['Computer and Information Sciences'],
    'Science': ['Physical Sciences', 'Biological and Biomedical Sciences', 'Mathematics and Statistics'],
    'Natural Sciences': ['Physical Sciences', 'Biological and Biomedical Sciences', 'Natural Resources and Conservation'],
    'Arts': ['Visual and Performing Arts', 'English Language and Literature', 'History',
             'Foreign Languages and Linguistics', 'Philosophy and Religious Studies'],
    'Social Sciences': ['Social Sciences', 'Psychology', 'Public Administration and Social Service'],
    'Health': ['Health Professions'], 'Nursing': ['Health Professions'],
    'Medicine': ['Health Professions'], 'Pharmacy': ['Health Professions'],
    'Education': ['Education'], 'Design': ['Visual and Performing Arts'],
}


def field(tags):
    if not tags:
        return None
    out = []
    for t in tags.split('|'):
        for f in FIELD_MAP[t]:
            if f not in out:
                out.append(f)
    return '|'.join(out)


def q(v):
    if v is None:
        return 'NULL'
    assert '$q$' not in v
    return '$q$' + v + '$q$'


def values(rows):
    lines = []
    for r in rows:
        assert '\u2014' not in json.dumps(r, ensure_ascii=False), 'em dash'
        dl = f"'{r['deadline']}'::date" if r['deadline'] else 'NULL::date'
        lines.append('(' + ','.join([q(r['school'] or ''), q(r['name']), q(r['funder'] or r['school']),
                                      q(r['funding_type']), q(r['level']), q(r['criteria']), dl,
                                      q(r['link']), q(r['award_note']), q(field(r['field']))]) + ')')
    return ',\n'.join(lines)


def insert(rows):
    return f"""insert into public.scholarships (name, funder, country, funding_type, level, criteria, deadline, link, source_url, award_note, field, school_id, verified, demo)
select v.name, v.funder, s.country, v.funding_type, v.level, v.criteria, v.deadline, v.link, v.link, v.award_note, v.field, s.id, true, false
from (values
{values(rows)}
) as v(school, name, funder, funding_type, level, criteria, deadline, link, award_note, field)
join public.schools s on s.name = v.school and s.country in ('Ireland', 'Netherlands')
where not exists (select 1 from public.scholarships x where x.school_id = s.id and lower(x.name) = lower(v.name));
"""


def funder_insert(rows):
    # Funder rows (not tied to one school), Ireland only.
    return f"""insert into public.scholarships (name, funder, country, funding_type, level, criteria, deadline, link, source_url, award_note, field, school_id, verified, demo)
select v.name, v.funder, 'Ireland', v.funding_type, v.level, v.criteria, v.deadline, v.link, v.link, v.award_note, v.field, null, true, false
from (values
{values(rows)}
) as v(school, name, funder, funding_type, level, criteria, deadline, link, award_note, field)
where not exists (select 1 from public.scholarships x where x.school_id is null and lower(x.name) = lower(v.name));
"""


def main():
    step = sys.argv[1] if len(sys.argv) > 1 else '318'
    data = os.path.join(ROOT, sys.argv[2]) if len(sys.argv) > 2 else DATA
    allrows = json.load(open(data, encoding='utf-8'))
    rows = [r for r in allrows if r['school']]
    funders = [r for r in allrows if not r['school']]
    n = len(allrows)
    schools = len({r['school'] for r in rows})
    what = f"{len(funders)} Irish government award plus {len(rows)}" if funders else f"{len(rows)}"
    head = (f"-- step{step}: {n} scholarships ({what} at {schools} Irish and Dutch schools), open to non-EU/EEA students (Ghana included).\n"
            "-- Each row was read on the school's own page (link) on 21 Dec 2026. Generator: scripts/gen_ie_nl_scholarships.py.\n"
            "-- 'Full' only where the page says full. Deadlines already past are kept (the app shows them as closed).\n"
            "-- Adds rows only; a rerun adds nothing. Run the whole file once in the Supabase SQL editor.\n")
    ins = insert(rows) + ('\n' + funder_insert(funders) if funders else '')
    with open(os.path.join(ROOT, 'supabase', f'step{step}_ie_nl_scholarships.sql'), 'w', encoding='utf-8') as f:
        f.write(head + '\nbegin;\n\n' + ins + '\ncommit;\n')
    test = f"""-- step{step} TEST. Run as one piece in the SQL editor. It adds the rows inside this run (twice, to prove a rerun adds nothing), checks them, then throws everything away.
-- Ends with the error "TEST PASSED, rolled back" plus the numbers; any error starting with FAIL means a check failed. Nothing is kept.
begin;
create temp table t{step}_before as select (select count(*) from public.scholarships) n,
  (select count(distinct x.school_id) from public.scholarships x join public.schools s on s.id = x.school_id where s.country in ('Ireland','Netherlands')) sch0;
{ins}
{ins}
do $test$
declare added int; sch int; d int; bad int;
begin
  select count(*) - (select n from t{step}_before) into added from public.scholarships;
  select count(distinct x.school_id) into sch from public.scholarships x join public.schools s on s.id = x.school_id where s.country in ('Ireland','Netherlands');
  sch := sch - (select sch0 from t{step}_before);
  select count(*) into d from (select school_id, lower(name) from public.scholarships where school_id is not null group by 1, 2 having count(*) > 1) z;
  select count(*) into bad from public.scholarships x join public.schools s on s.id = x.school_id
    where s.country in ('Ireland','Netherlands') and (x.link is null or x.criteria is null or x.country is distinct from s.country or x.funding_type not in ('Full','Partial','Not stated'));
  if added <> {n} then raise exception 'FAIL: expected {n} new rows, got %', added; end if;
  if sch <> {schools} then raise exception 'FAIL: expected {schools} more schools with scholarships, got %', sch; end if;
  if d <> 0 then raise exception 'FAIL: % duplicate scholarship names at one school', d; end if;
  if bad <> 0 then raise exception 'FAIL: % rows miss link or criteria, or have a wrong country or funding type', bad; end if;
  raise exception 'TEST PASSED, rolled back: % new rows at % more schools, 0 duplicates, all with link and criteria', added, sch;
end $test$;
rollback;
"""
    with open(os.path.join(ROOT, 'supabase', f'step{step}_ie_nl_scholarships_TEST.sql'), 'w', encoding='utf-8') as f:
        f.write(test)
    print(n, 'rows', schools, 'schools')


if __name__ == '__main__':
    main()
