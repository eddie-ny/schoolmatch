# Builds step313 (Netherlands programmes) for the 12 Dutch research universities of step312 (Tilburg University is not covered:
# its website blocks requests from our cloud computers).
# Input: scripts/data/nl_programmes_2026-12-21.json = for each university, [level, name, url] of every programme whose OWN page
# (fetched 21 Dec 2026) states English as the language of instruction. Programmes taught in Dutch, or in Dutch and English, are left out,
# and so are part-time only, online, pre-master, minor and honours offerings.
# usage: python3 scripts/gen_nl_programmes.py <output folder>
import collections, json, os, re, sys

OUT = sys.argv[1]
DATA = json.load(open(os.path.join(os.path.dirname(__file__), 'data', 'nl_programmes_2026-12-21.json'), encoding='utf-8'))

# Nuffic (the Dutch organisation for diploma recognition), Ghana, level of diplomas:
# https://www.nuffic.nl/en/education-systems/ghana/level-of-diplomas (read 21 Dec 2026).
NUFFIC = 'https://www.nuffic.nl/en/education-systems/ghana/level-of-diplomas'
GHANA = {
 'Undergraduate': ('Ghana: Nuffic, the Dutch diploma recognition body, rates a WASSCE with C6 or better in at least 6 subjects as equal to a Dutch '
                   'HAVO diploma. Bachelor programmes at Dutch research universities are built on the higher VWO diploma, so WASSCE alone is often '
                   'not enough: the university may ask for more, such as A Levels, a foundation year or a year of university study. '
                   'Check the Ghana entry requirements on the course page.'),
 'Masters': ('Ghana: Nuffic, the Dutch diploma recognition body, rates a 4-year Ghanaian bachelor degree like a Dutch HBO (applied sciences) '
             'bachelor or 2 years of a research-university bachelor. Master programmes at Dutch research universities usually expect a '
             'research-university bachelor, so the university decides case by case and may ask for a pre-master first. '
             'Check the entry requirements on the course page.'),
}
TAIL = 'Taught in English (stated on the university\'s own course page, checked 21 Dec 2026). Tuition fees and full entry requirements are not in this record: read them on the course page (the link on this programme).'
SKIP = re.compile(r'(?i)pre-?master|\bminor\b|honours ?module|part-?time|\bonline\b|summer school|exchange')

# Field from the programme name. First match wins, so the order matters. Same list as scripts/gen_ie_programmes.py.
FIELDS = [
 (r'nurs|midwif', 'Health Professions'), (r'medicine|physician associate|pharmac|physiother|occupational therap|radiograph|radiation therap|dental|dentist|speech and language|podiatr|optom|paramedic|health and social care|healthcare|human nutrition|dietetic|clinical|health science|biomedical science|medical science|veterinary nursing|sport and exercise sci|exercise|athletic therap', 'Health Professions'),
 (r'criminal justice', 'Legal Studies'),
 (r'information systems', 'Computer and Information Sciences'),
 (r'strength and conditioning|athletic and rehab', 'Parks, Recreation and Fitness'),
 (r'addiction', 'Public Administration and Social Service'),
 (r'\bhealth\b|nutrition|nutraceutical|optician|medical|biomedical diag|advanced therapeutic|drug', 'Health Professions'),
 (r'aviation', 'Engineering'),
 (r'auctioneer|brewing', 'Business'),
 (r'heritage', 'History'),
 (r'television|voice', 'Visual and Performing Arts'),
 (r'veterinary|agri|horticult|equine|food science|food innovation|dairy|animal|forestry|aquacult', 'Agriculture'),
 (r'teach|education|primary|early childhood|early years', 'Education'),
 (r'\blaw\b|legal|criminolog', 'Legal Studies'),
 (r'psycholog', 'Psychology'),
 (r'architect|interior architecture|quantity survey|construction|property|built environment|planning|surveying', 'Architecture'),
 (r'comput|software|data science|cyber|information tech|informatics|games|artificial intelligence|\bit\b|digital forensics|networ|cloud', 'Computer and Information Sciences'),
 (r'engineer|mechatron|robotics|aeronaut|aircraft|manufactur|electronic|electrical|automation|energy|renewable', 'Engineering'),
 (r'math|statistic|actuar|financial math', 'Mathematics and Statistics'),
 (r'accounting|business|commerce|management|marketing|finance|financial|economics|hospitality|tourism|entrepreneur|retail|supply chain|logistics|human resource|insurance|banking|fintech|culinary', 'Business'),
 (r'journalism|media|communication|public relations|broadcast|radio|film|animation|photograph|visual|design|fine art|\bart\b|arts? and design|music|drama|theatre|dance|performance|performing|creative|fashion|textile|illustration|craft|ceramic|jewell', 'Visual and Performing Arts'),
 (r'biolog|bioscience|biotech|genetic|microbio|zoolog|botany|marine|biochem|neuroscience|life science|pharmacolog|physiolog|immunolog|bioanaly|forensic', 'Biological and Biomedical Sciences'),
 (r'chemi|physic|geolog|geoscience|earth|astro|nanoscience|science', 'Physical Sciences'),
 (r'environment|sustainab|climate|ecolog|conservation', 'Natural Resources and Conservation'),
 (r'english|literature|creative writing', 'English Language and Literature'),
 (r'language|french|german|spanish|italian|chinese|japanese|irish|gaeilge|linguistic|translation|korean|russian|polish|celtic|european studies|global studies', 'Foreign Languages and Linguistics'),
 (r'histor|archaeolog|classic|ancient', 'History'),
 (r'philosoph|religio|theolog', 'Philosophy and Religious Studies'),
 (r'social work|social care|community|youth|applied social|social studies', 'Public Administration and Social Service'),
 (r'sport|recreation|leisure|outdoor|physical activity|coaching|fitness', 'Parks, Recreation and Fitness'),
 (r'police|security|policing', 'Homeland Security and Law Enforcement'),
 (r'social science|sociolog|politic|geograph|anthropolog|international relations|government|public policy|PPES|BESS', 'Social Sciences'),
 (r'\barts\b|humanities|liberal', 'Liberal Arts and General Studies'),
]
def field(t):
    for rx, f in FIELDS:
        if re.search(rx, t, re.I): return f
    return None

def q(s): return "'" + str(s).replace("'", "''") + "'"

rows, seen, skipped = [], set(), collections.Counter()
for school in sorted(DATA):
    for level, name, url in DATA[school]:
        name = re.sub(r'\s+', ' ', name).strip().replace('`', "'")
        if SKIP.search(name): skipped['offering type'] += 1; continue
        k = (school, name.lower(), level)
        if k in seen: skipped['duplicate'] += 1; continue
        seen.add(k)
        rows.append(dict(school=school, name=name, level=level, field=field(name), url=url, note=GHANA[level] + ' ' + TAIL))

# A name used at both levels by one school (for example Leiden 'Archaeology'): keep both, they are different programmes.
def line(r): return '(%s,%s,%s,%s,%s,%s)' % (q(r['school']), q(r['name']), q(r['field']) if r['field'] else 'null', q(r['level']), q(r['note']), q(r['url']))
VALUES = """drop table if exists nl_prog;
create temp table nl_prog as select * from (values
%s
) as v(school,name,field,level,note,url);
""" % ',\n'.join(line(r) for r in rows)
INSERT = """insert into programs(school_id,name,field,level,mode,campus,verified,demo,entry_note,intl_source_url,internal_note)
select s.id, v.name, v.field, v.level, 'Regular', null, false, false, v.note, v.url,
  'Imported from the university''s own course pages (fetched 21 Dec 2026): English stated as language of instruction. Ghana note from Nuffic """ + NUFFIC + """. Source: nl-unis-20261221'
from nl_prog v
join schools s on s.name=v.school and s.country='Netherlands'
where not exists (select 1 from programs x where x.school_id=s.id and x.name=v.name and x.level=v.level and x.mode='Regular');
"""
n = len(rows); nschools = len({r['school'] for r in rows})
HEAD = ("""-- step313: Netherlands programmes (%d), English-taught, for %d of the 13 schools of step312. Run step312 first. Safe to run twice.
-- Source: each university's own course page (fetched 21 Dec 2026); a programme is in only if its page states English as the language of
-- instruction. Dutch-taught and mixed Dutch/English programmes, part-time only, online, pre-master, minor and honours offerings are left out.
-- Tilburg University is not covered: its website blocks our requests. Built by scripts/gen_nl_programmes.py from scripts/data/nl_programmes_2026-12-21.json.
-- Some universities list each specialisation or track as its own page; those are their own rows (for example 'Economics: Financial Economics').
-- Level: bachelor 'Undergraduate', master 'Masters'. Field from the name (keywords), null when unclear. No fees, durations or grades. verified false.
-- entry_note: Ghana note from Nuffic's official comparison of Ghanaian diplomas (""" + NUFFIC + """), then where to check.
""") % (n, nschools)
SQL = HEAD + VALUES + INSERT + """drop table nl_prog;

-- Check: expect %d programmes for the Netherlands
select count(*) as netherlands_programmes from programs p join schools s on s.id=p.school_id where s.country='Netherlands';
""" % n
TEST = """-- step313 TEST. Run as one piece in the SQL editor AFTER step312 is applied. It adds the Dutch programmes inside this run (twice, to prove a rerun
-- adds nothing), checks them, then throws everything away. Ends with the error "TEST PASSED, rolled back" plus the numbers; any error starting with FAIL
-- means a check failed. Nothing is kept.
begin;
""" + VALUES + INSERT + INSERT + """do $test$
declare n int; per int; d int; bad int; nolink int; v_schools int;
begin
  select count(*) into n from public.programs p join public.schools s on s.id=p.school_id where s.country='Netherlands';
  select count(distinct s.id) into v_schools from public.programs p join public.schools s on s.id=p.school_id where s.country='Netherlands';
  select count(*) into d from (select p.school_id, p.name, p.level from public.programs p join public.schools s on s.id=p.school_id where s.country='Netherlands' group by 1,2,3 having count(*)>1) x;
  select count(*) into bad from public.programs p join public.schools s on s.id=p.school_id where s.country='Netherlands' and (p.level not in ('Undergraduate','Masters') or p.verified or p.demo or p.entry_note not like 'Ghana:%%');
  select count(*) into nolink from public.programs p join public.schools s on s.id=p.school_id where s.country='Netherlands' and (p.intl_source_url is null or p.intl_source_url not like 'https://%%');
  select count(*) into per from nl_prog;
  if per <> %d then raise exception 'FAIL: expected %d source rows, got %%', per; end if;
  if n <> %d then raise exception 'FAIL: expected %d Dutch programmes, got %%. Is step312 applied?', n; end if;
  if v_schools <> %d then raise exception 'FAIL: programmes reach %% of %d schools', v_schools; end if;
  if d <> 0 then raise exception 'FAIL: %% duplicate programmes', d; end if;
  if bad <> 0 then raise exception 'FAIL: %% rows with wrong level, verified, demo or no Ghana note', bad; end if;
  if nolink <> 0 then raise exception 'FAIL: %% rows without an https course link', nolink; end if;
  raise exception 'TEST PASSED, rolled back: %% Dutch programmes at %% schools, rerun added nothing, 0 duplicates, all with course link and Ghana note', n, v_schools;
end $test$;
rollback;
""" % (n, n, n, n, nschools, nschools)
open(os.path.join(OUT, 'step313_netherlands_programmes.sql'), 'w', encoding='utf-8').write(SQL)
open(os.path.join(OUT, 'step313_netherlands_programmes_TEST.sql'), 'w', encoding='utf-8').write(TEST)
print('programmes', n, 'schools', nschools, 'skipped', dict(skipped))
print('by school', collections.Counter(r['school'] for r in rows))
print('by level', collections.Counter(r['level'] for r in rows))
print('fields', collections.Counter(r['field'] for r in rows).most_common())
