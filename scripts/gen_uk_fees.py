"""Build step324 and step326: yearly fee for international students on UK undergraduate programmes.

scripts/data/uk_fees_2026-12-22.json (step324) and uk_fees2_2026-12-22.json (step326, sites read through
the owner's browser) hold the fees read on 22 Dec 2026 from each university's own site:
  sources: the page the fee was read on (null = the programme's own course page, already linked on it)
  extras:  a sentence to add when the fee is not the same every year of the course
  schools: {school: [[programme id, fee in pounds, first year of the fee year or null, source index, extra index]]}
Programmes with no clear single fee on the page were left out, never estimated.

Run from the repo root: python3 scripts/gen_uk_fees.py 324 (or 326)
"""
import json
import sys

STEP = sys.argv[1]
NAME, DATA, TAG = {
    '324': ('step324_uk_fees', 'scripts/data/uk_fees_2026-12-22.json', 'uk-fees-20261222'),
    '326': ('step326_uk_fees2', 'scripts/data/uk_fees2_2026-12-22.json', 'uk-fees2-20261222'),
}[STEP]
D = json.load(open(DATA))
N = sum(map(len, D['schools'].values()))
S = len(D['schools'])
UK = "p.school_id in (select id from public.schools where country = 'United Kingdom')"


def q(s):
    return 'null' if s is None else "'" + s.replace("'", "''") + "'"


def note(year, src, extra):
    where = f'the university fees page {src}' if src else 'the university course page (the link on this programme)'
    who = 'The fee is the price per year for international students'
    when = f' starting in {year}/{(year + 1) % 100}, read on {where} in December 2026.' if year else f', read on {where} in December 2026. No year is shown next to the fee.'
    later = ' The fee for later starts can be different.' if year == 2026 else ''
    return (who + when + later + extra
            + ' Entry requirements are not in this record. Read them on the university course page (the link on this programme).')


notes, rows = {}, []
for school in sorted(D['schools']):
    for pid, fee, year, src, extra in D['schools'][school]:
        text = note(year, D['sources'][src], D['extras'][extra])
        rows.append(f"('{pid}',{fee},{notes.setdefault(text, len(notes) + 1)})")

load = f"""create temp table uk_note (n int, note text) on commit drop;
insert into uk_note values
{(','+chr(10)).join(f'({n},{q(t)})' for t, n in notes.items())};
create temp table uk_fee (id uuid primary key, fee int, n int) on commit drop;
insert into uk_fee values
{(','+chr(10)).join(rows)};
"""
change = f"""update public.programs p set
  fee_amount = f.fee,
  fee_currency = 'GBP',
  entry_note = regexp_replace(p.entry_note, 'Tuition fees and entry requirements are not in this record\\..*$', '') || k.note,
  internal_note = coalesce(p.internal_note || ' ', '') || 'Fee read on the university site 22 Dec 2026 ({TAG}).'
from uk_fee f join uk_note k on k.n = f.n
where p.id = f.id and {UK}
  and p.fees_usd is null and p.fee_amount is null and p.fees_ghs is null
  and p.entry_note like '%Tuition fees and entry requirements are not in this record.%';
"""
check = f"""  select count(*), count(distinct school_id) into n, sc from public.programs where internal_note like '%{TAG}%';
  select count(*) into bad from public.programs p where internal_note like '%{TAG}%' and (not ({UK}) or fee_currency <> 'GBP' or fee_amount not between 10000 and 75000 or fees_usd is not null
    or entry_note not like '%The fee is the price per year for international students%' or entry_note not like '%Entry requirements are not in this record.%' or entry_note like '%Tuition fees and entry%');
  if n <> {N} or sc <> {S} then raise exception 'FAIL: % programmes at % schools (expected {N} at {S})', n, sc; end if;
  if bad <> 0 then raise exception 'FAIL: % rows with a wrong fee or note', bad; end if;
"""
open(f'supabase/{NAME}.sql', 'w').write(f"""-- step{STEP}: yearly fee for international students on {N} UK undergraduate programmes at {S} schools, read from each university's own site.
-- Fills empty fees only and changes the "not in this record" sentence to match. Data: {DATA}.
-- Run {NAME}_TEST.sql first. Running this twice changes nothing the second time.
begin;
{load}{change}do $check$
declare n int; sc int; bad int;
begin
{check}end $check$;
commit;
""")
OTHER = f"select count(*) n, sum(p.fee_amount) f, sum(p.fees_usd) u, md5(string_agg(md5(coalesce(p.entry_note, '')), '' order by p.id)) e from public.programs p where not exists (select 1 from uk_fee f where f.id = p.id)"
open(f'supabase/{NAME}_TEST.sql', 'w').write(f"""-- step{STEP} TEST. Makes the change twice, checks it, then throws everything away.
-- It ends with the error "TEST PASSED, rolled back"; an error starting with FAIL means a check failed. Nothing is kept.
begin;
{load}create temp table uk_before on commit drop as {OTHER};
{change}{change}do $check$
declare n int; sc int; bad int;
begin
{check}  select count(*) into bad from ({OTHER} except select * from uk_before) x;
  if bad <> 0 then raise exception 'FAIL: other programmes changed'; end if;
  raise exception 'TEST PASSED, rolled back: fee for % UK programmes at % schools, nothing else changed', n, sc;
end $check$;
rollback;
""")
print(N, S, len(notes))
