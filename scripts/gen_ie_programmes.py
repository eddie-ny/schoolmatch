# Builds step310 (Ireland programmes) from the CAO course lists (www.cao.ie, one page per institution) and the CAO Handbook 2027.
# CAO is the national undergraduate admissions body, so its list covers all 17 schools in step309, with each school's own course link.
# usage: python3 scripts/gen_ie_programmes.py <folder with CAO pages AD.html ... US.html> <pdftotext -layout of hb.pdf> <output .sql>
# Fetch a page: curl -X POST --data-urlencode url=TR --data-urlencode college=TR --data-urlencode flag=hei 'https://www.cao.ie/courses.php?bb=courses'
# Handbook: https://www2.cao.ie/handbook/handbook2027/hb.pdf (used only to tell Level 7 from Level 6 when the CAO page does not say).
import collections, html, os, re, sys
D, HB, OUT = sys.argv[1], sys.argv[2], sys.argv[3]

SCHOOL = {'AD': 'National College of Art and Design', 'AU': 'Atlantic Technological University', 'CK': 'University College Cork',
          'DC': 'Dublin City University', 'DK': 'Dundalk Institute of Technology', 'DL': 'Dún Laoghaire Institute of Art, Design and Technology',
          'DN': 'University College Dublin', 'GY': 'University of Galway', 'LM': 'University of Limerick', 'MH': 'Maynooth University',
          'MI': 'Mary Immaculate College', 'MT': 'Munster Technological University', 'RC': 'RCSI University of Medicine and Health Sciences',
          'SE': 'South East Technological University', 'TR': 'Trinity College Dublin', 'TU': 'Technological University Dublin',
          'US': 'Technological University of the Shannon'}

# Ghana (WASSCE) entry, from each school's official international page, checked 19 and 20 Dec 2026.
UNKNOWN = ('We could not confirm on the official site whether %s accepts WASSCE alone for first-year entry. '
           'Most Irish universities we checked ask WASSCE holders to do a foundation year or one year of university first. Ask the university before applying.')
GHANA = {
 'TR': 'Ghana: Trinity does not list WASSCE for direct entry (it lists GCE A Levels, IB, or a US diploma with SAT or ACT). WASSCE holders can join through its International Foundation Programme (tcd.ie/study/country/ghana).',
 'CK': 'Ghana: UCC takes WASSCE only together with one year at bachelor degree level at a recognised university, with competitive grades (ucc.ie Ghana entry page).',
 'DN': 'Ghana: UCD does not accept WASSCE alone for first-year entry; a foundation year is needed first (UCD country page, checked 19 Dec 2026).',
 'GY': 'Ghana: University of Galway takes WASSCE (grades 1 to 6 in 5 or more subjects, including Maths and English) for its foundation level only. First-year entry needs one year at a GTEC accredited university plus a WASSCE average, or a Ghanaian HND or Polytechnic National Diploma (universityofgalway.ie Ghana page).',
 'TU': 'Ghana: TU Dublin asks for WASSCE plus its own or another recognised foundation programme (60 to 65%), or one year of a bachelor degree, or a Polytechnic National Diploma (tudublin.ie entry requirements, Africa).',
 'DC': 'Ghana: DCU says WASSCE holders will generally need to complete its International Foundation Year before the degree (dcu.ie international undergraduate admissions).',
 'AU': 'Ghana: ATU asks for WAEC with six subjects at C6 or better AND a recognised foundation programme with at least 60% for honours degrees (Level 8) (atu.ie international entry requirements).',
 'US': 'Ghana: TUS takes WASSCE (55% or at least C in 6 subjects) for its foundation programme. First-year entry needs WASSCE plus one year at bachelor level or an approved foundation programme, or a Ghanaian HND or Polytechnic National Diploma (tus.ie entry requirements, Africa).',
 'MI': 'Ghana: Mary Immaculate College asks Ghanaian applicants for GCE A Levels with good grades, including English, Mathematics and one other language (mic.ul.ie, Your Country). WASSCE alone is not listed.',
}
for c, n in SCHOOL.items():
    GHANA.setdefault(c, 'Ghana: ' + UNKNOWN % n)

def q(s): return "'" + str(s).replace("'", "''") + "'"

hb = open(HB, encoding='utf-8', errors='replace').read()
HBLV = collections.defaultdict(set)
for m in re.finditer(r'(?<![\dA-Za-z])([678])\s+(?:[678]{2,}\s+)?([A-Z]{2}\d{3})\b', hb): HBLV[m.group(2)].add(m.group(1))
# Two Level 7 courses not in the handbook: level from the MTU course pages (checked 20 Dec 2026).
EXTRA = {'MT712': '7', 'MT783': '7'}

# Field from the course title. First match wins, so the order matters.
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

TAGS = {'Portfolio': 'A portfolio is required.', 'Interview': 'An interview is required.', 'Audition': 'An audition is required.',
        'Interview/test': 'An interview or test is required.', 'HPAT required': 'The HPAT admissions test is required for EU applicants through CAO.'}

rows = []; seen = collections.Counter()
for code_hei in SCHOOL:
    h = open(os.path.join(D, code_hei + '.html'), encoding='utf-8', errors='replace').read()
    body = h[h.find("<ul class='course-list'>"):]
    sec = None
    for m in re.finditer(r"<h4>([^<]*)</h4>|<li class='course-card'>(.*?)</li>", body, re.S):
        if m.group(1): sec = '8' if 'Level 8' in m.group(1) else '76'; continue
        li = m.group(2)
        code = re.search(r"(?:course-code'>|<b>)([A-Z]{2}\d{3})<", li).group(1)
        href = re.search(r'href="([^"]*)"', li)
        t = re.search(r"course-title'>(.*?)(?:<span data-tooltip|</span></div>)", li, re.S).group(1)
        t = html.unescape(re.sub('<[^>]+>', '', t)).replace('\xa0', ' ')
        tip = re.search(r"data-tooltip title='([^']*)'", li); tip = html.unescape(tip.group(1)) if tip else ''
        campus = None
        if ' · ' in t: t, campus = t.rsplit(' · ', 1); campus = campus.strip()
        restricted = '(Restricted)' in t
        t = t.replace('(Restricted)', '')
        tags = re.findall(r'\[([^\]]+)\]', t); t = re.sub(r'\s*\[[^\]]+\]', '', t)
        t = re.sub(r'\(\s+', '(', re.sub(r'\s+', ' ', t)).strip().replace('`', "'")
        if sec == '8': lv = '8'
        else:
            tl = re.search(r'\(Level (\d)\)', tip)
            lv = tl.group(1) if tl else EXTRA.get(code) or (min(HBLV[code]) if HBLV.get(code) else None)
            if lv not in ('6', '7'): raise SystemExit('no level for ' + code)
        name = t + {'8': '', '7': ' (Ordinary degree)', '6': ' (Higher Certificate)'}[lv]
        url = html.unescape(href.group(1)) if href else 'https://www.cao.ie/courses.php'
        if url.startswith('http://'): url = 'https://' + url[7:]
        notes = ['CAO code %s.' % code, {'8': 'Honours bachelor degree (NFQ Level 8).', '7': 'Ordinary bachelor degree (NFQ Level 7).', '6': 'Higher Certificate (NFQ Level 6).'}[lv]]
        if campus: notes.append('Campus: %s.' % campus)
        notes += [TAGS.get(x, x + '.') for x in tags]
        if restricted: notes.append('CAO lists this as a restricted course (extra assessment, earlier deadline).')
        if 'Garda Vetting' in tip: notes.append('Garda (police) vetting is required.')
        notes.append(GHANA[code_hei])
        notes.append('Students from outside the EU usually apply to the university directly, not through CAO. Tuition fees and full entry requirements are not in this record: read them on the course page (the link on this programme).')
        rows.append(dict(school=SCHOOL[code_hei], code=code, name=name, field=field(t), level='Undergraduate' if lv in '78' else 'Diploma',
                         campus=campus, note=' '.join(notes), url=url))
        seen[(SCHOOL[code_hei], name, campus)] += 1

# Same title, level and campus under two CAO codes (for example TU Dublin entry routes): add the code so each row stays separate.
for r in rows:
    if seen[(r['school'], r['name'], r['campus'])] > 1: r['name'] += ' (%s)' % r['code']

def line(r): return '(%s,%s,%s,%s,%s,%s,%s,%s)' % (q(r['school']), q(r['name']), q(r['field']) if r['field'] else 'null', q(r['level']),
                                                   q(r['campus']) if r['campus'] else 'null', q(r['note']), q(r['url']), q(r['code']))
VALUES = """drop table if exists ie_prog;
create temp table ie_prog as select * from (values
%s
) as v(school,name,field,level,campus,note,url,code);
""" % ',\n'.join(line(r) for r in rows)
INSERT = """insert into programs(school_id,name,field,level,mode,campus,verified,demo,entry_note,intl_source_url,internal_note)
select s.id, v.name, v.field, v.level, 'Regular', v.campus, false, false, v.note, v.url,
  'Imported from the CAO course list for 2027 entry (fetched 20 Dec 2026). CAO code '||v.code||'. Source: cao-2027-20261220'
from ie_prog v
join schools s on s.name=v.school and s.country='Ireland'
where not exists (select 1 from programs x where x.school_id=s.id and x.name=v.name and coalesce(x.campus,'')=coalesce(v.campus,'') and x.mode='Regular');
"""
HEAD = """-- step310: Ireland programmes (%d), for the 17 schools of step309. Run step309 first. Safe to run twice.
-- Source: CAO course lists for 2027 entry (www.cao.ie/courses.php, one page per institution, fetched 20 Dec 2026) and the CAO Handbook 2027
-- (https://www2.cao.ie/handbook/handbook2027/hb.pdf) for Level 7 or 6. CAO is the national undergraduate admissions body; its list links each course to the
-- school's own course page, which is intl_source_url here. Built by scripts/gen_ie_programmes.py.
-- Level 8 (honours bachelor) and Level 7 (ordinary bachelor) are 'Undergraduate'; Level 6 (Higher Certificate) is 'Diploma'.
-- Field is from the course title (keywords), null when unclear. No fees, durations or grades: CAO does not give them. verified false.
-- entry_note says what each school's official page says about WASSCE (checked 19 and 20 Dec 2026), or that we could not confirm it.
-- Taught master's are not included (CAO covers undergraduate only).
""" % len(rows)
SQL = HEAD + VALUES + INSERT + """drop table ie_prog;

-- Check: expect %d programmes for Ireland
select count(*) as ireland_programmes from programs p join schools s on s.id=p.school_id where s.country='Ireland';
""" % len(rows)
TEST = """-- step310 TEST. Run as one piece in the SQL editor. It adds the Irish programmes inside this run (twice, to prove a rerun adds nothing), checks them,
-- then throws everything away. Ends with the error "TEST PASSED, rolled back" plus the numbers; any error starting with FAIL means a check failed. Nothing is kept.
begin;
""" + VALUES + INSERT + INSERT + """do $test$
declare n int; per int; d int; bad int; nolink int; v_schools int;
begin
  select count(*) into n from public.programs p join public.schools s on s.id=p.school_id where s.country='Ireland';
  select count(distinct s.id) into v_schools from public.programs p join public.schools s on s.id=p.school_id where s.country='Ireland';
  select count(*) into d from (select p.school_id, p.name, coalesce(p.campus,'') from public.programs p join public.schools s on s.id=p.school_id where s.country='Ireland' group by 1,2,3 having count(*)>1) x;
  select count(*) into bad from public.programs p join public.schools s on s.id=p.school_id where s.country='Ireland' and (p.level not in ('Undergraduate','Diploma') or p.verified or p.demo or p.entry_note not like '%%Ghana:%%');
  select count(*) into nolink from public.programs p join public.schools s on s.id=p.school_id where s.country='Ireland' and (p.intl_source_url is null or p.intl_source_url not like 'https://%%');
  select count(*) into per from ie_prog;
  if per <> %d then raise exception 'FAIL: expected %d source rows, got %%', per; end if;
  if n <> %d then raise exception 'FAIL: expected %d Irish programmes, got %%', n; end if;
  if v_schools <> 17 then raise exception 'FAIL: programmes reach %% of 17 schools', v_schools; end if;
  if d <> 0 then raise exception 'FAIL: %% duplicate programmes', d; end if;
  if bad <> 0 then raise exception 'FAIL: %% rows with wrong level, verified, demo or no Ghana note', bad; end if;
  if nolink <> 0 then raise exception 'FAIL: %% rows without an https course link', nolink; end if;
  raise exception 'TEST PASSED, rolled back: %% Irish programmes at %% schools, rerun added nothing, 0 duplicates, all with course link and Ghana note', n, v_schools;
end $test$;
rollback;
""" % (len(rows), len(rows), len(rows), len(rows))
open(OUT.replace('.sql', '_TEST.sql'), 'w', encoding='utf-8').write(TEST)
open(OUT, 'w', encoding='utf-8').write(SQL)
print('programmes', len(rows))
print('by school', collections.Counter(r['school'] for r in rows).most_common())
print('by level', collections.Counter(r['level'] for r in rows))
print('fields', collections.Counter(r['field'] for r in rows).most_common())
print('urls', collections.Counter(re.sub(r'https?://([^/]+).*', r'\1', r['url']) for r in rows).most_common())
for r in rows:
    if r['field'] is None: print('NOFIELD', r['code'], r['name'])
