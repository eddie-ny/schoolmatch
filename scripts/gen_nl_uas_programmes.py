# Builds step316 (Netherlands programmes at universities of applied sciences) for the schools of step315.
# Input: scripts/data/nl_uas_programmes_2026-12-21.json = for each school, [level, name, url] of every full-time programme that the
# school's own international website (fetched 21 Dec 2026) lists as English-taught. Evidence per school: Fontys, Hanze, HZ, Avans, Inholland
# and The Hague UAS course pages say "Language English"; Rotterdam, Windesheim and Amsterdam UAS pages say the programme is taught in English
# or ask for English proficiency; Saxion pages carry "language": "English" in their programme data; HAN and HU course and admission pages ask
# for English proficiency (IELTS or CEFR level) on the English-programme site. Dutch-taught or Dutch/English programmes, part-time only, online,
# minor, exchange and pre-master offerings are left out. NHL Stenden, Zuyd and Breda UAS block our requests, Van Hall Larenstein did not answer.
# usage: python3 scripts/gen_nl_uas_programmes.py <output folder>
import collections, json, os, re, sys

OUT = sys.argv[1]
DATA = json.load(open(os.path.join(os.path.dirname(__file__), 'data', 'nl_uas_programmes_2026-12-21.json'), encoding='utf-8'))
TAG = 'nl-uas-20261221'

# Nuffic (the Dutch organisation for diploma recognition), Ghana, level of diplomas:
# https://www.nuffic.nl/en/education-systems/ghana/level-of-diplomas (read 21 Dec 2026).
NUFFIC = 'https://www.nuffic.nl/en/education-systems/ghana/level-of-diplomas'
BASE = ('Ghana: Nuffic, the Dutch diploma recognition body, rates a WASSCE with C6 or better in at least 6 subjects as equal to a Dutch '
        'HAVO diploma, the usual entry level for programmes at Dutch universities of applied sciences. ')
GHANA = {
 'Undergraduate': BASE + 'The school may still ask for set subjects (often mathematics) and an English test. Check the Ghana entry requirements on the course page.',
 'Diploma': BASE + 'This is a 2-year associate degree; the school may still ask for set subjects and an English test. Check the entry requirements on the course page.',
 'Masters': ('Ghana: Nuffic, the Dutch diploma recognition body, rates a 4-year Ghanaian bachelor degree like a Dutch HBO (applied sciences) '
             'bachelor, the usual entry level for master programmes at universities of applied sciences. Most also ask for a related bachelor, '
             'and some for work experience. Check the entry requirements on the course page.'),
}
TAIL = 'Taught in English (listed as English-taught on the school\'s own international website, checked 21 Dec 2026). Tuition fees and full entry requirements are not in this record: read them on the course page (the link on this programme).'
SKIP = re.compile(r'(?i)pre-?master|\bminor\b|part-?time|\bonline\b|summer school|exchange')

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
# Extra keywords for names in this file only, checked before FIELDS.
EXTRA = [
 (r'\bICT\b|AI-Translator|gamified', 'Computer and Information Sciences'),
 (r'quantum|nanotech', 'Physical Sciences'),
 (r'publishing', 'Visual and Performing Arts'),
 (r'water management|river delta|circular economy', 'Natural Resources and Conservation'),
 (r'food technology', 'Engineering'),
]
def field(t):
    for rx, f in EXTRA + FIELDS:
        if re.search(rx, t, re.I): return f
    return None

def q(s): return "'" + str(s).replace("'", "''") + "'"

rows, seen, skipped = [], set(), collections.Counter()
for school in sorted(DATA):
    for level, name, url in DATA[school]:
        name = re.sub(r'\s+', ' ', name).strip()
        if SKIP.search(name): skipped['offering type'] += 1; continue
        k = (school, name.lower(), level)
        if k in seen: skipped['duplicate'] += 1; continue
        seen.add(k)
        rows.append(dict(school=school, name=name, level=level, field=field(name), url=url, note=GHANA[level] + ' ' + TAIL))

def line(r): return '(%s,%s,%s,%s,%s,%s)' % (q(r['school']), q(r['name']), q(r['field']) if r['field'] else 'null', q(r['level']), q(r['note']), q(r['url']))
VALUES = """drop table if exists nl_uas_prog;
create temp table nl_uas_prog as select * from (values
%s
) as v(school,name,field,level,note,url);
""" % ',\n'.join(line(r) for r in rows)
INSERT = """insert into programs(school_id,name,field,level,mode,campus,verified,demo,entry_note,intl_source_url,internal_note)
select s.id, v.name, v.field, v.level, 'Regular', null, false, false, v.note, v.url,
  'Imported from the school''s own international website (fetched 21 Dec 2026): listed as English-taught. Ghana note from Nuffic """ + NUFFIC + """. Source: """ + TAG + """'
from nl_uas_prog v
join schools s on s.name=v.school and s.country='Netherlands'
where not exists (select 1 from programs x where x.school_id=s.id and x.name=v.name and x.level=v.level and x.mode='Regular');
"""
n = len(rows); nschools = len({r['school'] for r in rows})
HEAD = ("""-- step316: Netherlands programmes at universities of applied sciences (%d), English-taught, full-time, for %d of the 16 schools of step315.
-- Run step315 first. Safe to run twice. Source: each school's own international website (fetched 21 Dec 2026); see scripts/gen_nl_uas_programmes.py
-- for the evidence used per school. Dutch-taught and mixed Dutch/English programmes, part-time only, online, minor and exchange offerings are left out.
-- NHL Stenden, Zuyd and Breda UAS block our requests and Van Hall Larenstein did not answer, so they have no programmes yet.
-- Level: associate degree 'Diploma', bachelor 'Undergraduate', master 'Masters'. Field from the name (keywords), null when unclear.
-- No fees, durations or grades. verified false. entry_note: Ghana note from Nuffic (""" + NUFFIC + """), then where to check.
""") % (n, nschools)
SQL = HEAD + VALUES + INSERT + """drop table nl_uas_prog;

-- Check: expect %d
select count(*) as nl_uas_programmes from programs where internal_note like '%%%s%%';
""" % (n, TAG)
TEST = """-- step316 TEST. Run as one piece in the SQL editor AFTER step315 is applied. It adds the programmes inside this run (twice, to prove a rerun
-- adds nothing), checks them, then throws everything away. Ends with the error "TEST PASSED, rolled back" plus the numbers; any error starting with FAIL
-- means a check failed. Nothing is kept.
begin;
""" + VALUES + INSERT + INSERT + """do $test$
declare n int; per int; d int; bad int; nolink int; v_schools int; other int;
begin
  select count(*) into n from public.programs p where p.internal_note like '%%%s%%';
  select count(distinct p.school_id) into v_schools from public.programs p where p.internal_note like '%%%s%%';
  select count(*) into d from (select p.school_id, p.name, p.level from public.programs p join public.schools s on s.id=p.school_id where s.country='Netherlands' group by 1,2,3 having count(*)>1) x;
  select count(*) into bad from public.programs p where p.internal_note like '%%%s%%' and (p.level not in ('Undergraduate','Masters','Diploma') or p.verified or p.demo or p.entry_note not like 'Ghana:%%');
  select count(*) into nolink from public.programs p where p.internal_note like '%%%s%%' and (p.intl_source_url is null or p.intl_source_url not like 'https://%%');
  select count(*) into other from public.programs p join public.schools s on s.id=p.school_id where p.internal_note like '%%%s%%' and s.name not like '%%University of Applied Sciences%%';
  select count(*) into per from nl_uas_prog;
  if per <> %d then raise exception 'FAIL: expected %d source rows, got %%', per; end if;
  if n <> %d then raise exception 'FAIL: expected %d programmes, got %%. Is step315 applied?', n; end if;
  if v_schools <> %d then raise exception 'FAIL: programmes reach %% of %d schools', v_schools; end if;
  if d <> 0 then raise exception 'FAIL: %% duplicate Dutch programmes', d; end if;
  if bad <> 0 then raise exception 'FAIL: %% rows with wrong level, verified, demo or no Ghana note', bad; end if;
  if nolink <> 0 then raise exception 'FAIL: %% rows without an https course link', nolink; end if;
  if other <> 0 then raise exception 'FAIL: %% rows went to a school that is not a university of applied sciences', other; end if;
  raise exception 'TEST PASSED, rolled back: %% programmes at %% universities of applied sciences, rerun added nothing, 0 duplicates, all with course link and Ghana note', n, v_schools;
end $test$;
rollback;
""" % ((TAG,)*5 + (n, n, n, n, nschools, nschools))
open(os.path.join(OUT, 'step316_netherlands_uas_programmes.sql'), 'w', encoding='utf-8').write(SQL)
open(os.path.join(OUT, 'step316_netherlands_uas_programmes_TEST.sql'), 'w', encoding='utf-8').write(TEST)
print('programmes', n, 'schools', nschools, 'skipped', dict(skipped))
print('by school', collections.Counter(r['school'] for r in rows))
print('by level', collections.Counter(r['level'] for r in rows))
print('fields', collections.Counter(r['field'] for r in rows).most_common())
for r in rows:
    if not r['field']: print('  no field:', r['name'])
