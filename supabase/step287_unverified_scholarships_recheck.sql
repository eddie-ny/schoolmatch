-- step287: second check of the 25 unverified scholarships, 29 Nov 2026.
-- Every change below comes from the official page named in the row (fetched 29 Nov 2026).
-- Result: 3 deleted, 19 verified, 1 added (Chichester Sub-Saharan Africa), 3 stay unverified:
--   9813d266 Northern State (only a 2023-24 form exists), 1dbb901f and 0ff9f4f5 GETFund (the official
--   pages cannot be read: the portal is an app).
-- Run the whole file once in the Supabase SQL editor.

begin;

-- 1. Delete: not available to Ghanaian students or no longer offered.
-- Sydney dentistry course material scholarship: the page says domestic students only.
delete from public.scholarships where left(id::text, 8) = '2120b7b4';
-- UQAR regional exemption: Quebec says no new exemptions from fall 2026
-- (https://www.quebec.ca/education/etudier-quebec/aide-financiere-etudiants-internationaux/exemption-droits-scolarite-supplementaires-selon-programme-region).
delete from public.scholarships where left(id::text, 8) = 'a79cf666';
-- Camfed Ghana Scholars Programme: the Mastercard Foundation programme ran 2012 to 2022 and its scholars graduated
-- (GNA, June 2024); no current call found on camfed.org.
delete from public.scholarships where left(id::text, 8) = 'f58b1618';

-- 2. Adelaide University (pages moved to adelaide.edu.au)
update public.scholarships set verified = true, updated_at = now(),
  link = 'https://adelaide.edu.au/study/scholarships/national-pharmacies-community-regional-placement-scholarship/',
  source_url = 'https://adelaide.edu.au/study/scholarships/national-pharmacies-community-regional-placement-scholarship/',
  award_note = 'AUD 22,500 over up to 2 years: AUD 4,500 after each semester census date each year, plus AUD 4,500 when a regional National Pharmacies placement is accepted.',
  criteria = 'Open to international students. For continuing second-year Bachelor of Pharmacy (Honours) students, full- or part-time, with a cumulative GPA of 4.5 or above; recipients must keep a GPA of 4.0. Apply online with a written statement and CV; shortlisted applicants are interviewed. The 2026 round ran 1 to 27 September 2026.'
where left(id::text, 8) = 'e277f979';

update public.scholarships set verified = true, updated_at = now(),
  link = 'https://adelaide.edu.au/study/scholarships/richard-oertel-memorial-mathematics-grant/',
  source_url = 'https://adelaide.edu.au/study/scholarships/richard-oertel-memorial-mathematics-grant/',
  award_note = 'AUD 1,000, paid once after the Semester 1 census date.',
  criteria = 'Open to international students. For full-time second- or third-year Bachelor of Mathematics or Bachelor of Mathematics (Honours) students with a GPA of at least 4.5. Apply online. The 2026 round ran 19 January to 15 March 2026.'
where left(id::text, 8) = 'f90d96d2';

-- 3. ANU Global Diversity: the page no longer says it is unavailable.
update public.scholarships set verified = true, updated_at = now(),
  award_note = 'AUD 18,750 per year for up to four years, paid each semester.',
  criteria = 'For international students from listed regions, including Central and West Africa, entering undergraduate, Honours, postgraduate coursework and other listed programmes. Selected on academic merit; no application, eligible students are considered automatically. Recipients must keep a full-time study load.'
where left(id::text, 8) = '90b9e19d';

-- 4. La Trobe Regional: the page no longer says it is closed; it shows no dates.
update public.scholarships set verified = true, updated_at = now(),
  award_note = 'AUD 5,000 taken off tuition fees in the second semester.',
  criteria = 'For citizens of countries other than Australia or New Zealand applying to a La Trobe regional campus (Albury-Wodonga, Bendigo, Mildura or Shepparton). Cannot be combined with other La Trobe scholarships. The page lists no opening or closing dates; contact La Trobe for current availability.'
where left(id::text, 8) = 'cd06f743';

-- 5. Southern Cross Student Opportunities Fund
update public.scholarships set verified = true, updated_at = now(),
  link = 'https://www.scu.edu.au/current-students/opportunities/student-opportunities-fund/',
  source_url = 'https://www.scu.edu.au/current-students/opportunities/student-opportunities-fund/',
  deadline = '2026-12-16',
  award_note = 'Up to AUD 7,500 for travel, accommodation and activities that support professional development.',
  criteria = 'For students in any undergraduate degree from second year onward who have not had this funding before. The page does not say whether international students can apply; contact scholarships@scu.edu.au. Apply online with a proposal dossier (goals, budget, correspondence). Applications close 16 December 2026.'
where left(id::text, 8) = '58d0d15e';

-- 6. University of Sydney (each award's own page)
update public.scholarships set verified = true, updated_at = now(),
  link = 'https://www.sydney.edu.au/scholarships/b/jerome-de-costa-memorial-awards.html',
  source_url = 'https://www.sydney.edu.au/scholarships/b/jerome-de-costa-memorial-awards.html',
  award_note = 'AUD 2,000, one-off.',
  criteria = 'For first- or second-year Bachelor of Visual Arts (or with Bachelor of Advanced Studies) students at the Sydney College of the Arts who can show financial hardship. The page does not say whether international students are eligible; confirm with the University. Apply online. The 2026 round ran 7 April to 26 May 2026.'
where left(id::text, 8) = '78445d11';

update public.scholarships set verified = true, updated_at = now(),
  link = 'https://www.sydney.edu.au/scholarships/a/deirdre-hall-scholarship-for-musically-talented-flute-students.html',
  source_url = 'https://www.sydney.edu.au/scholarships/a/deirdre-hall-scholarship-for-musically-talented-flute-students.html',
  award_note = 'AUD 5,000 per year.',
  criteria = 'For undergraduate flute students at the Sydney Conservatorium of Music (unconditional offer or enrolled full time) from a financially disadvantaged background. The page does not say whether international students are eligible. Apply online with a personal statement; Semester 1 applications open in February (2026: 23 February to 22 March).'
where left(id::text, 8) = '6eb26e52';

update public.scholarships set verified = true, updated_at = now(),
  link = 'https://www.sydney.edu.au/content/corporate/scholarships/b/one-sydney-many-people.html',
  source_url = 'https://www.sydney.edu.au/content/corporate/scholarships/b/one-sydney-many-people.html',
  award_note = 'AUD 15,000 per year, up to AUD 60,000.',
  criteria = 'For commencing students in an eligible Faculty of Engineering undergraduate program who identify as Aboriginal and/or Torres Strait Islander, experience financial disadvantage, or live in a regional or remote area of Australia. The page states no citizenship rule; confirm with the University. Apply online. The 2026 round ran 10 April to 9 October 2026.'
where left(id::text, 8) = '1baaacc0';

-- 7. University of Canberra: the page does not state the value.
update public.scholarships set verified = true, updated_at = now(),
  award_note = 'Value not stated on the page; confirm with UC.',
  criteria = 'May be offered to students from select regions, including Africa, with a GPA of 5.5/7, or 80% or more for a bachelor degree and 75% or more for a master degree. No separate application; results are considered when you apply to UC.'
where left(id::text, 8) = '5f7fb612';

-- 8. UniSQ: matches the page; add the link.
update public.scholarships set verified = true, updated_at = now(),
  link = 'https://www.unisq.edu.au/scholarships/unisqi-international-excellence-scholarship'
where left(id::text, 8) = '413d4dbd';

-- 9. UniSC U3A Bursary: matches the page.
update public.scholarships set verified = true, updated_at = now(),
  criteria = 'One of the four bursaries each year is for an international student. For continuing undergraduate students who have completed at least 96 units (8 courses). Depends on donor funding. Apply with the international students application form. Applications for Study Period 1, 2027 close 30 November 2026; outcomes by 26 February 2027.'
where left(id::text, 8) = '87f04a10';

-- 10. Western Sydney SDG undergraduate (now for 2027 starts)
update public.scholarships set verified = true, updated_at = now(),
  link = 'https://www.westernsydney.edu.au/international/applying/fees-and-costs/scholarships/sdg-international-undergraduate-scholarship',
  source_url = 'https://www.westernsydney.edu.au/international/applying/fees-and-costs/scholarships/sdg-international-undergraduate-scholarship',
  funding_type = 'Partial',
  award_note = '50% of tuition fees per session for full-time study, up to three years. Tuition only.',
  criteria = 'For new international students starting in 2027 with an ATAR of 90 or equivalent, in listed programs (Humanitarian and Development Studies, Social Science, Social Work, Science majors in food, nutrition, agrifood or environment, Civil Engineering, Health Science, Architectural Design, Data Science). Not at Sydney City campus. No separate application; apply to the University at least two months before the session starts. Limited places.'
where left(id::text, 8) = '3cd7d79d';

-- 11. StFX (US/International section of the scholarships page)
update public.scholarships set verified = true, updated_at = now(), deadline = null,
  award_note = 'CAD 1,000 to 5,000, not renewable.',
  criteria = 'For all first-year, full-time international undergraduates with an average of at least 85%, superior academic standing, leadership and community service. Apply to StFX and send a first-semester Grade 12 transcript by the deadline (1 March 2026 for 2026 entry).'
where left(id::text, 8) = 'b8b9fcc7';

update public.scholarships set verified = true, updated_at = now(), deadline = null,
  award_note = 'CAD 6,500 for one year only.',
  criteria = 'For international students who will live on campus, with an average of at least 80%, who are academically focused and socially engaged. Apply to StFX and send a first-semester Grade 12 transcript by the deadline (1 March 2026 for 2026 entry).'
where left(id::text, 8) = '72939a58';

-- 12. Laurier: the official page still shows a 2025 acceptance date.
update public.scholarships set verified = true, updated_at = now(),
  award_note = 'CAD 3,000 extra entrance scholarship, on top of other Laurier entrance scholarships, plus a housing guarantee in Laurier-managed buildings.',
  criteria = 'Offered to some admitted international students, who must accept their offer by the early deadline. The page shows that deadline as 14 January 2025 and does not say which entry year it covers; confirm with Laurier. Applied automatically when you register for courses.'
where left(id::text, 8) = '42bbd654';

-- 13. UCL Bartlett Promise Sub-Saharan Africa: amounts confirmed; 2027 dates not out yet.
update public.scholarships set verified = true, updated_at = now(), deadline = null,
  award_note = 'Full overseas tuition, GBP 17,796 a year living allowance, one return flight, UK student visa and health surcharge costs.',
  criteria = 'For nationals of listed Sub-Saharan African countries, including Ghana, with an offer for a Bartlett master''s and financial need (household income generally below GBP 42,875). Apply to the course, then the scholarship form. Applications for 2026 have closed; 2027 details were expected by the end of October 2026.'
where left(id::text, 8) = 'e1e01e50';

-- 14. Chichester Global Distinction: now on the 2026 page.
update public.scholarships set verified = true, updated_at = now(),
  link = 'https://www.chi.ac.uk/?p=25503', source_url = 'https://www.chi.ac.uk/?p=25503',
  award_note = 'GBP 2,750 off first-year fees.',
  criteria = 'For non-UK nationals who pay overseas fees, at undergraduate or postgraduate level, chosen by a panel on academic merit. No application; you are considered automatically once you apply. Self-funded students only; one Chichester award per student, not with Early Bird or alumni discounts.'
where left(id::text, 8) = '8e5e1a55';

-- 15. Washburn: the international scholarships page lists both awards for F-1 students.
update public.scholarships set verified = true, updated_at = now(),
  award_note = 'USD 1,000 to 5,000 per year by GPA (4.0+: 5,000; 3.90-3.99: 4,000; 3.65-3.89: 3,000; 3.40-3.64: 2,000; 3.00-3.39: 1,000), up to eight semesters.',
  criteria = 'For qualified F-1 international students enrolling full time. Automatic, no separate application. Priority deadlines 1 March (fall) and 15 November (spring). Renewal needs a 3.00 Washburn GPA and 27 hours a year. Awards are withdrawn if transcripts are not sent.'
where left(id::text, 8) = 'a455aa2d';

update public.scholarships set verified = true, updated_at = now(),
  award_note = 'USD 1,000 to 4,000 per year by GPA (3.76+: 4,000; 3.51-3.75: 3,000; 3.25-3.50: 2,000; 3.00-3.24: 1,000), up to six semesters.',
  criteria = 'For full-time international students transferring with at least 12 credit hours and a GPA of 3.0 or higher. Automatic. Deadlines 1 June (fall) and 15 November (spring). Washburn Institute of Technology classes do not count.'
where left(id::text, 8) = 'a604ac33';

-- 16. New: University of Chichester Sub-Saharan Africa Scholarship (2026 suite).
insert into public.scholarships (name, funder, country, funding_type, level, school_id, link, source_url, award_note, criteria, verified, demo)
select 'University of Chichester Sub-Saharan Africa Scholarship', 'University of Chichester', 'United Kingdom', 'Partial',
  'Undergraduate and masters', s.id, 'https://www.chi.ac.uk/?p=25503', 'https://www.chi.ac.uk/?p=25503',
  'GBP 3,500 off first-year fees for undergraduates, GBP 3,000 for master''s.',
  'Awarded automatically to non-UK nationals of Sub-Saharan Africa who also live there and pay overseas fees, for 2026 entry. Self-funded students only; first year only; not with other Chichester awards or the Early Bird discount. The page does not list which countries count as Sub-Saharan Africa.',
  true, false
from public.schools s
where s.name = 'University of Chichester'
  and not exists (select 1 from public.scholarships x where x.name = 'University of Chichester Sub-Saharan Africa Scholarship');

commit;

-- Check: expect 1,022 scholarships and 3 unverified.
select count(*) total, count(*) filter (where not verified) unverified from public.scholarships;
