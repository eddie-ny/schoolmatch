#!/usr/bin/env python3
# Builds supabase/step322_ie_nl_facts.sql and its _TEST.sql: course length, non-EU tuition fee, IELTS score and school admission
# information for the Irish and Dutch programmes loaded by step310, step313 and step316.
# Data: scripts/data/ie_nl_facts_2026-12-22.json, one row per programme:
#   [school, programme, level, CAO code or null, years, fee in EUR, fee year, fee source, IELTS overall, extra note]
# Every value was read on the school's own site on 22 Dec 2026. Not stated there = null, never guessed.
import json, os
from urllib.parse import urlparse
HERE = os.path.dirname(os.path.abspath(__file__))
ROWS = json.load(open(os.path.join(HERE, 'data', 'ie_nl_facts_2026-12-22.json')))
OLD = 'Tuition fees and full entry requirements are not in this record: read them on the course page (the link on this programme).'
TAG = 'ie-nl-facts-20261222'
# step310 told SETU applicants we could not confirm WASSCE. SETU's own non-EU entry page does list it, so that sentence goes.
SETU_OLD = ('Ghana: We could not confirm on the official site whether South East Technological University accepts WASSCE alone for first-year entry. '
            'Most Irish universities we checked ask WASSCE holders to do a foundation year or one year of university first. Ask the university before applying. ')
NUFFIC = 'https://www.nuffic.nl/en/education-systems/ghana/level-of-diplomas'
WO_UG = 'Nuffic, the Dutch diploma recognition body, rates a WASSCE with C6 or better in at least 6 subjects as equal to a Dutch HAVO diploma. Research universities build on the higher VWO diploma, so WASSCE alone is often not enough.'
WO_PG = 'Nuffic rates a 4-year Ghanaian bachelor degree like a Dutch HBO bachelor or 2 years of a research-university bachelor. The university decides case by case and may ask for a pre-master.'
HBO_UG = 'Nuffic, the Dutch diploma recognition body, rates a WASSCE with C6 or better in at least 6 subjects as equal to a Dutch HAVO diploma, the usual entry level here. Some programmes also ask for set subjects.'
HBO_PG = 'Nuffic rates a 4-year Ghanaian bachelor degree like a Dutch HBO bachelor, the usual entry level here. Most masters also ask for a related bachelor.'
PER = 'Set per programme. The IELTS score is on the programme where the school states it.'

def info(link, fees=None, ghana=None, more=(), **k):
    return dict(link=link, info={**{a: b for a, b in k.items() if b}, **({'fees_link': fees} if fees else {}), **({'ghana_page_link': ghana} if ghana else {}),
                                 'sources': list(dict.fromkeys([u for u in (link, fees, ghana, *more) if u]))})
def wo(link, fees, english=PER, ug=WO_UG, pg=WO_PG, **k): return info(link, fees, ug=ug, pg=pg, english=english, more=(NUFFIC, *k.pop('more', ())), **k)
def hbo(link, fees, english=PER, **k): return info(link, fees, ug=HBO_UG, pg=HBO_PG, english=english, more=(NUFFIC, *k.pop('more', ())), **k)

SCHOOLS = {
 # Ireland
 'Trinity College Dublin': info('https://www.tcd.ie/study/country/ghana/', 'https://www.tcd.ie/courses/undergraduate/fees/', 'https://www.tcd.ie/study/country/ghana/',
   ['https://www.tcd.ie/study/english-language-requirements/', 'https://www.tcd.ie/study/international/foundation-programme/entry.php'],
   ug='WASSCE is not listed for direct entry. WASSCE holders can join the International Foundation Programme: 5 high passes at B3 or above in relevant subjects, and 70% or equivalent in Mathematics.',
   english='Most courses: IELTS 6.5 overall with 6.0 in each band, Duolingo 120, or TOEFL iBT 90 (test taken before January 2026). Some courses ask for IELTS 7.0.'),
 'University College Cork': info('https://www.ucc.ie/en/study/comparison/undergrad/africa-me-india/ghana/', 'https://www.ucc.ie/en/financeoffice/fees/schedules/internationalundergraduatefees202728/',
   'https://www.ucc.ie/en/study/comparison/undergrad/africa-me-india/ghana/', ['https://www.ucc.ie/en/international/studyatucc/undergraduateprogrammes/'],
   ug='WASSCE together with one year at bachelor degree level at a recognised university, with competitive grades. Some programmes ask for more.',
   how_to_apply='Apply directly to UCC online (up to 2 programmes). Applications for 2027/28 opened on 1 December 2026.',
   deadlines='31 May 2027, except Medicine, Dentistry, Applied Psychology and Pharmacy.', application_fee='€50'),
 'University College Dublin': info('https://www.ucd.ie/global/study-at-ucd/undergraduate/entryrequirements/ghana/', 'https://www.ucd.ie/students/fees/noneucoursefees/internationalnon-euundergraduatefees202728/',
   'https://www.ucd.ie/global/study-at-ucd/undergraduate/entryrequirements/ghana/', ['https://www.ucd.ie/registry/prospectivestudents/admissions/policiesandgeneralregulations/generalrequirements/minimumenglishlanguagerequirements/'],
   ug='WASSCE holders will generally need to complete the UCD International Foundation Year before a bachelor degree.', english='IELTS Academic 6.5 overall, with at least 6.0 in each band. Some courses ask for more.'),
 'University of Galway': info('https://www.universityofgalway.ie/global-galway/studyinireland/entryrequirements/', 'https://www.universityofgalway.ie/student-fees/', None, [],
   ug='WASSCE (grades 1 to 6 in 5 or more subjects, including Maths and English) is taken for the foundation level only. First-year entry needs one year at a GTEC accredited university plus a WASSCE average, or a Ghanaian HND or Polytechnic National Diploma.',
   english='IELTS 6.5 overall with no part below 6.0; some courses ask for more. WASSCE English at C6 is listed as accepted for Ghana.'),
 'Technological University Dublin': info('https://www.tudublin.ie/study/international/how-to-apply/entry-requirements/undergraduate-entry-requirements/africa-middle-east-india/', 'https://www.tudublin.ie/study/international/fees--registration/fees---funding/', None,
   ['https://www.tudublin.ie/study/international/how-to-apply/entry-requirements/english-language-requirements/'],
   ug='WASSCE alone does not meet the minimum. It is taken with a recognised foundation programme (60 to 65%), or with one year of a bachelor degree. A Polytechnic National Diploma is also considered.',
   english='The Ghana entry says proof of English is not required. Elsewhere the minimum is IELTS 6.0 with 6 in each part, and some programmes ask for more.'),
 'Dublin City University': info('https://www.dcu.ie/registry/international-undergraduate-admissions', 'https://www.dcu.ie/fees/noticeboard-fees', None, ['https://www.dcu.ie/registry/english-language-requirements-non-native-speakers-english-registry'],
   ug='WASSCE holders will generally need to complete the International Foundation Year first. Other qualifications may be considered.', english='IELTS Academic 6.5 overall with no part below 6.0. Communications programmes ask for 6.5 in writing and speaking.'),
 'Atlantic Technological University': info('https://www.atu.ie/study/global/language-requirements', None, None, [],
   ug='WAEC with six subjects at C6 or above AND a recognised foundation programme with at least 60%, for honours bachelor degrees (Level 8).', english='Course pages ask for IELTS 6.0. The general page says IELTS 5.5 with 5.0 in each part, or Duolingo 95. Follow the course page.'),
 'Technological University of the Shannon': info('https://tus.ie/global/international-admissions/entry-requirements/africa/', 'https://tus.ie/global/international-admissions/fees-and-scholarships/', None, [],
   ug='WASSCE (55% or at least C in 6 subjects) is taken for the foundation programme. First-year entry needs WASSCE plus one year at bachelor level or an approved foundation programme, or a Ghanaian HND or Polytechnic National Diploma.',
   english='IELTS 6.0 or equivalent for undergraduate programmes.'),
 'South East Technological University': info('https://www.setu.ie/global/study-at-setu/non-eu-students/undergraduate-entry-requirements', 'https://www.setu.ie/global/study-at-setu/applying-to-setu/payment', None, ['https://www.setu.ie/english-language-requirements'],
   ug='West African Senior School Certificate with an average grade of 60%, with proof it was completed at the end of year 12.', english='IELTS 5.5 overall with at least 5 in each part for undergraduate programmes. Some programmes ask for more.'),
 'Munster Technological University': info('https://www.mtu.ie/international/non-eu/', 'https://www.mtu.ie/fees/information/international-non-eu-fees/', None, ['https://www.mtu.ie/international/non-eu/cork-campus/'],
   english='IELTS 6.0 with no part below 5.5, or TOEFL iBT 80 (test taken before January 2026), for all undergraduate programmes.'),
 'Mary Immaculate College': info('https://www.mic.ul.ie/international', 'https://www.mic.ul.ie/current-students/student-information/fees-charges-grants', None, [],
   ug='The college asks Ghanaian applicants for GCE A Levels with good grades, including English, Mathematics and one other language. WASSCE alone is not listed.'),
 'University of Limerick': info('https://www.ul.ie/study/undergraduate/international-students/english-language-requirements', None, None, [], english='IELTS 6.5 overall with no part below 6.0. Some programmes ask for more.'),
 'Maynooth University': info('https://www.maynoothuniversity.ie/student-fees-grants/international', 'https://www.maynoothuniversity.ie/student-fees-grants/international'),
 'Dundalk Institute of Technology': info('https://www.dkit.ie/study/international/how-to-apply', 'https://www.dkit.ie/study/undergraduate/fees', None, [], documents='IELTS or an equivalent English test transcript is among the documents asked for.'),
 'Dún Laoghaire Institute of Art, Design and Technology': info('https://iadt.ie/study/international/', 'https://iadt.ie/for-students/fees-grants/', None, [], how_to_apply='Students from outside the EU apply directly to IADT with its non-EU application form, not through CAO.'),
 'National College of Art and Design': info('https://www.ncad.ie/study-at-ncad/international/', 'https://www.ncad.ie/study-at-ncad/fees/', None, [], documents='Studio courses ask for a portfolio.', english='Proof of English is asked for from international applicants.'),
 'RCSI University of Medicine and Health Sciences': info('https://www.rcsi.com/dublin/undergraduate/medicine/entry-requirements', 'https://www.rcsi.com/dublin/undergraduate/medicine/fees-and-funding', None, [],
   how_to_apply='Students from outside the EU apply directly to RCSI on its website.', english='IELTS 6.5 overall for applicants whose first language is not English (Medicine page).'),
 # Netherlands, research universities
 'Delft University of Technology': wo('https://www.tudelft.nl/en/education/admission-and-application/msc-international-diploma/admission-requirements', 'https://www.tudelft.nl/en/education/study-programme-orientation/practical-matters/tuition-fee-finances',
   'Masters: IELTS 7.0 overall with 6.5 in each part, or TOEFL iBT 100 with 22 in each part (test taken before 21 January 2026).', ug=None, pg='For Ghana: a bachelor degree of at least 5 years with Upper Second Class Honours or better from an accredited university.',
   more=('https://www.tudelft.nl/en/education/admission-and-application/msc-international-diploma/admission-requirements/where-did-you-obtain-your-degree',)),
 'Eindhoven University of Technology': wo('https://www.tue.nl/en/education/become-a-tue-student/studying-in-the-netherlands', 'https://www.tue.nl/en/education/become-a-tue-student/tuition-fees-and-other-study-costs/tuition-fee', 'IELTS Academic 6.5 overall with 6.0 in each part, or TOEFL iBT 90 with 21 in each part (student statute 2025/26).'),
 'University of Twente': wo('https://www.utwente.nl/en/education/bachelor/application-admission/admission/', 'https://www.utwente.nl/en/education/bachelor/tuition-fees/', 'Masters: IELTS Academic 6.5 overall with 6.0 in each part, or TOEFL iBT 90 (Health Sciences page). Check your own programme.',
   ug='WASSCE holders cannot be admitted directly, because the level is not equal to the Dutch VWO diploma. The page explains other routes.', more=('https://www.utwente.nl/en/education/master/programmes/health-sciences/admission/admission-international/',)),
 'Vrije Universiteit Amsterdam': wo('https://vu.nl/en/education/more-about/list-of-diplomas-per-country', 'https://vu.nl/en/education/more-about/tuition-fee-rates-bachelor-s-programmes', ug='WASSCE with at least 6 subjects at A1 to C6, and at least 1 year of credits at an internationally recognised university.'),
 'Wageningen University & Research': wo('https://www.wur.nl/en/education/bachelor/application-admission-bachelors/apply-bachelors-programme/language-requirements', 'https://www.wur.nl/en/education/bachelor/study-expenses-bachelors/tuition-fees-and-study-finances', 'Bachelors: IELTS Academic 6.0 with 6.0 for speaking, or TOEFL iBT 80 with 20 for speaking. Masters: see the programme.'),
 'University of Groningen': wo('https://www.rug.nl/education/application-enrolment-tuition-fees/', None, 'Set per programme, from IELTS 6.0 up. A full higher education degree taught entirely in English in Ghana can exempt you from the test.', more=('https://www.rug.nl/education/application-enrolment-tuition-fees/admission/non-dutch-qualification/language-requirement',)),
 'Erasmus University Rotterdam': wo('https://www.eur.nl/en/education/practical-matters/registration/tuition-fee/tuition-fee-2027-2028', 'https://www.eur.nl/en/education/practical-matters/registration/tuition-fee/tuition-fee-2027-2028'),
 'Leiden University': wo('https://www.universiteitleiden.nl/en/education/admission-and-application', None),
 'Maastricht University': wo('https://www.maastrichtuniversity.nl/study/admission-enrolment/tuition-fees', 'https://www.maastrichtuniversity.nl/study/admission-enrolment/tuition-fees'),
 'Radboud University': wo('https://www.ru.nl/en/education', None),
 'University of Amsterdam': wo('https://www.uva.nl/en/education/fees-and-funding/tuition-fees/tuition-fees.html', 'https://www.uva.nl/en/education/fees-and-funding/tuition-fees/tuition-fees.html'),
 'Utrecht University': wo('https://www.uu.nl/en/bachelors/general-information/how-to-apply/english-language-requirements', 'https://www.uu.nl/en/masters/general-information/application-and-admission/fees'),
 # Netherlands, universities of applied sciences
 'Amsterdam University of Applied Sciences': hbo('https://www.amsterdamuas.com/study/international-admissions', 'https://www.amsterdamuas.com/study/international-admissions/tuition-fees'),
 'Avans University of Applied Sciences': hbo('https://www.avans.nl/en/int/studying/practical-information/applying/admission-requirements/english-language', 'https://www.avans.nl/international/programs/study-at-avans/tuition-fees', 'IELTS Academic 6.0 overall, or TOEFL iBT 80 (test taken before 21 January 2026).'),
 'Fontys University of Applied Sciences': hbo('https://www.fontys.nl/en/Study-at-Fontys/Practical-information/Enrolment/English-language-requirements.htm', 'https://www.fontys.nl/en/Study-at-Fontys/Practical-information/Finance/Tuition-fees.htm', 'IELTS, TOEFL iBT, TOEIC, Cambridge, LanguageCert Academic or Pearson PTE Academic. The page lists the minimum for each programme.'),
 'HAN University of Applied Sciences': hbo('https://www.hanuniversity.com/en/study-and-living/admissions/', None),
 'HU University of Applied Sciences Utrecht': hbo('https://www.internationalhu.com/admissions-bachelor', 'https://www.internationalhu.com/tuition-fees-and-payment'),
 'HZ University of Applied Sciences': hbo('https://hz.nl/en/practical-information/fees-and-finances', 'https://hz.nl/en/practical-information/fees-and-finances', 'English equal to IELTS 6.0.'),
 'Hanze University of Applied Sciences': hbo('https://www.hanze.nl/en/studychoice/studying-at-hanze/tuition-fees', 'https://www.hanze.nl/en/studychoice/studying-at-hanze/calculate-your-tuition-fees'),
 'Inholland University of Applied Sciences': hbo('https://www.inholland.nl/inhollandcom/admissions-and-aid/tuition-fee/', 'https://www.inholland.nl/inhollandcom/admissions-and-aid/tuition-fee/', 'IELTS 6.0 or higher.'),
 'Rotterdam University of Applied Sciences': hbo('https://www.rotterdamuas.com', None),
 'Saxion University of Applied Sciences': hbo('https://www.saxion.edu', None),
 'The Hague University of Applied Sciences': hbo('https://www.thuas.com/study-choice/applications-finances-and-moving-here/tuition-fees', 'https://www.thuas.com/study-choice/applications-finances-and-moving-here/tuition-fees'),
 'Windesheim University of Applied Sciences': hbo('https://www.windesheim.com/practical-information/entry-requirements', None, None),
}

def tail(r):
    school, _, _, _, _, fee, year, src, _, extra = r
    out = []
    if school == 'South East Technological University':
        out.append('Ghana: SETU lists the West African Senior School Certificate with an average grade of 60% for undergraduate entry (setu.ie). SETU gives its non-EU undergraduate fee as a range, €13,500 to €14,500 a year, not per course.')
    elif fee:
        out.append(f"Fee: what students from outside the EU pay{'' if 'whole programme' in extra else ' per year'}{' in ' + year if year else ''} ({urlparse(src).netloc}, read 22 Dec 2026).")
    else:
        out.append('The fee is not in this record: check it on the course page.')
    if extra: out.append(extra)
    out.append('Full entry requirements are on the course page (the link on this programme).')
    return ' '.join(out)

def q(v): return 'null' if v is None or v == '' else str(v) if isinstance(v, (int, float)) else "'" + v.replace("'", "''") + "'"
def values(rows): return ',\n'.join('(' + ','.join(q(c) for c in r) + ')' for r in rows)

tails = {t: i + 1 for i, t in enumerate(dict.fromkeys(tail(r) for r in ROWS))}
srcs = {u: i + 1 for i, u in enumerate(dict.fromkeys(r[7] for r in ROWS if r[7]))}
facts = [(r[0], r[1], r[2], r[3], r[4], r[5], srcs.get(r[7]), r[8], tails[tail(r)]) for r in ROWS]
schools = [(n, v['link'], json.dumps(v['info'], ensure_ascii=False)) for n, v in SCHOOLS.items()]
assert set(SCHOOLS) == {r[0] for r in ROWS}
assert not any('\u2014' in str(x) for x in list(tails) + schools)
n = lambda i: sum(1 for r in ROWS if r[i] is not None and r[i] != '')
N, YEARS, FEES, IELTS = len(ROWS), n(4), n(5), n(8)

SETUP = f"""drop table if exists fx; drop table if exists fx_tail; drop table if exists fx_src; drop table if exists fx_school;
create temp table fx_tail as select * from (values
{values([(i, t) for t, i in tails.items()])}
) as v(id,txt);
create temp table fx_src as select * from (values
{values([(i, u) for u, i in srcs.items()])}
) as v(id,url);
create temp table fx as select v.school,v.name,v.level,v.code,v.years::numeric,v.fee::numeric,v.src::int,v.ielts::numeric,v.tail from (values
{values(facts)}
) as v(school,name,level,code,years,fee,src,ielts,tail);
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
  entry_note = replace(replace(p.entry_note, {q(OLD)}, t.txt), {q(SETU_OLD)}, ''),
  internal_note = p.internal_note || ' Facts read 22 Dec 2026 ({TAG}).' || coalesce(' Fee: ' || u.url, '')
from fx f
join public.schools s on s.name = f.school and s.country in ('Ireland','Netherlands')
join fx_tail t on t.id = f.tail
left join fx_src u on u.id = f.src
where p.school_id = s.id and p.name = f.name and p.level = f.level and p.mode = 'Regular'
  and (f.code is null or p.entry_note like 'CAO code ' || f.code || '.%')
  and p.internal_note not like '%{TAG}%';
update public.schools s set admission_info = f.info::jsonb, admission_link = coalesce(s.admission_link, f.link), admission_checked = date '2026-12-22'
from fx_school f where s.name = f.school and s.country in ('Ireland','Netherlands') and s.admission_info is null;
"""
HEAD = f"""-- step322: course length, tuition fee for non-EU students, IELTS score and school admission information for Ireland and the Netherlands.
-- {N:,} programmes: length for {YEARS:,}, fee for {FEES:,}, IELTS for {IELTS:,}. Admission information for {len(SCHOOLS)} schools.
-- Everything was read on the schools' own sites on 22 Dec 2026. What a school does not state stays empty.
-- Fills empty columns only; a rerun changes nothing. Generator: scripts/gen_ie_nl_facts.py.
"""
CHECK = f"""do $check$
declare n int; y int; f int; i int; a int; bad int; left_ int;
begin
  select count(*), count(duration_years), count(fee_amount), count(min_ielts) into n, y, f, i from public.programs where internal_note like '%{TAG}%';
  select count(*) into a from public.schools where country in ('Ireland','Netherlands') and admission_checked = date '2026-12-22';
  select count(*) into bad from public.programs where internal_note like '%{TAG}%' and ((fee_amount is null) <> (fee_currency is null) or fee_amount not between 8000 and 70000 or duration_years not between 1 and 6 or min_ielts not between 6 and 8);
  select count(*) into left_ from public.programs where internal_note like '%{TAG}%' and (entry_note like '%are not in this record: read them%' or entry_note like '%confirm on the official site whether South East%');
"""
RULES = f"""  if n <> {N} then raise exception 'FAIL: expected {N} programmes, got %', n; end if;
  if y <> {YEARS} or f <> {FEES} or i <> {IELTS} then raise exception 'FAIL: length %, fee %, IELTS % (expected {YEARS}, {FEES}, {IELTS})', y, f, i; end if;
  if a <> {len(SCHOOLS)} then raise exception 'FAIL: admission information at % of {len(SCHOOLS)} schools', a; end if;
  if bad <> 0 then raise exception 'FAIL: % rows with a value out of range', bad; end if;
  if left_ <> 0 then raise exception 'FAIL: % rows still have the old note', left_; end if;
"""
OUT = os.path.join(HERE, '..', 'supabase', 'step322_ie_nl_facts')
open(OUT + '.sql', 'w').write(HEAD + 'begin;\n' + SETUP + UPDATE + CHECK + RULES + '  raise notice \'step322 done: % programmes\', n;\nend $check$;\ncommit;\n')
open(OUT + '_TEST.sql', 'w').write("""-- step322 TEST. Run as one piece in the SQL editor. It makes the change (twice, to prove a rerun changes nothing), checks it, then throws
-- everything away. It ends with the error "TEST PASSED, rolled back" plus the numbers; an error starting with FAIL means a check failed. Nothing is kept.
begin;
create temp table fx_before as select count(*) n, count(fee_amount) f, count(duration_years) y, count(min_ielts) i from public.programs p join public.schools s on s.id = p.school_id where s.country not in ('Ireland','Netherlands');
""" + SETUP + UPDATE + UPDATE + CHECK + RULES + """  select count(*) into bad from (select count(*), count(p.fee_amount), count(p.duration_years), count(p.min_ielts) from public.programs p join public.schools s on s.id = p.school_id where s.country not in ('Ireland','Netherlands') except select b.n, b.f, b.y, b.i from fx_before b) x;
  if bad <> 0 then raise exception 'FAIL: programmes in other countries changed'; end if;
  raise exception 'TEST PASSED, rolled back: % programmes, length for %, fee for %, IELTS for %, admission information at % schools, other countries untouched', n, y, f, i, a;
end $check$;
rollback;
""")
print(N, YEARS, FEES, IELTS, len(SCHOOLS), 'schools', len(tails), 'notes', len(srcs), 'sources')
