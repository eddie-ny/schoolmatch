-- step288: need-based aid for international students at US private universities, batch 1 (8 schools).
-- Each row is taken only from the school's own official page (link), checked 29 Nov 2026.
-- Same format as the existing Harvard, Yale, Princeton, MIT and Dartmouth rows.
-- Run the whole file once in the Supabase SQL editor.

begin;

insert into public.scholarships (name, funder, country, funding_type, level, school_id, link, source_url, award_note, criteria, verified, demo)
select v.name, v.funder, 'United States', 'Full', 'Undergraduate', s.id, v.link, v.link, v.note, v.crit, true, false
from (values
  ('Bowdoin College', 'Bowdoin need-based financial aid (open to international students)', 'Bowdoin College',
   'https://www.bowdoin.edu/admissions/apply/international-students.html',
   'Meets the full calculated need of all admitted students without loans. Average first-year aid package on the page: USD 72,883 a year.',
   'Who is eligible: admitted first-year students, including international students (international transfer students are not eligible). Bowdoin is need-blind for international students. How to apply: aid forms such as the CSS Profile are due within seven days of the admission offer.'),
  ('Brown University', 'Brown need-based financial aid (open to international students)', 'Brown University',
   'https://admission.brown.edu/international/financial-aid',
   'Need-based aid that meets full demonstrated need of admitted students. Brown offers no merit awards.',
   'Who is eligible: international first-year applicants; Brown is need-blind for them from the Class of 2029. How to apply: apply for financial aid at the same time as you apply for admission (CSS Profile).'),
  ('Stanford University', 'Stanford need-based financial aid (open to international students)', 'Stanford University',
   'https://admission.stanford.edu/apply/international/',
   'Need-based aid; Stanford meets the full need of all admitted students regardless of citizenship.',
   'Who is eligible: international applicants who say on the admission application that they will seek need-based aid. Those who answer no cannot apply for need-based aid later.'),
  ('University of Chicago', 'UChicago need-based financial aid (open to international students)', 'University of Chicago',
   'https://collegeadmissions.uchicago.edu/financial-support',
   'Meets 100% of demonstrated need with grants instead of loans; packages are based on the full cost, including tuition, housing, insurance and meals.',
   'Who is eligible: international first-year applicants who apply for aid when they apply for admission; international transfer students are not eligible. How to apply: the UChicago Financial Aid Worksheet in your UChicago Account (not the CSS Profile or FAFSA). Aid is re-applied for each year.'),
  ('Duke University', 'Duke need-based financial aid (open to international students)', 'Duke University',
   'https://www.duke.edu/admissions/',
   'Duke meets the full demonstrated financial need of every admitted undergraduate.',
   'Who is eligible: international students who apply for need-based aid at the time of admission; otherwise they cannot receive it in any year. Aid for current international students renews automatically and covers Duke student health insurance.'),
  ('Northwestern University', 'Northwestern need-based financial aid (open to international students)', 'Northwestern University',
   'https://undergradaid.northwestern.edu/help-support/international-students/index.html',
   'Each year a small group of first-year international students get need-based aid that meets 100% of demonstrated need, with no loans and no work requirement.',
   'Who is eligible: international first-year applicants who say on the admission application that they want to be considered for aid. Northwestern is need-aware for international students, so asking for aid can affect the admission decision.'),
  ('Columbia University in the City of New York', 'Columbia need-based financial aid (open to international students)', 'Columbia University in the City of New York',
   'https://undergrad.admissions.columbia.edu/node/1434',
   'Meets 100% of the demonstrated need of admitted international students, with no loans in aid packages.',
   'Who is eligible: international applicants who apply for aid at the time of admission. Columbia is need-aware for international students. Aid is need-based only; there are no academic or athletic scholarships.'),
  ('Vanderbilt University', 'Vanderbilt need-based aid for international students', 'Vanderbilt University',
   'https://admissions.vanderbilt.edu/financial-aid/international.php',
   'Need-based scholarships for a limited number of first-year international students; for fall 2025 Vanderbilt gave need-based and/or merit awards of USD 24,587 to 97,566 a year to 91 international students.',
   'Who is eligible: first-year international applicants who ask for need-based aid on the admission application (need-aware) and submit the CSS Profile. International first-year applicants can also apply for Vanderbilt merit scholarships.')
) as v(school, name, funder, link, note, crit)
join public.schools s on s.name = v.school and s.country = 'United States'
where not exists (select 1 from public.scholarships x where x.school_id = s.id and x.name = v.name);

commit;

-- Check: expect 8 rows, one per school.
select sc.name, count(*) from public.scholarships c join public.schools sc on sc.id = c.school_id
where sc.country = 'United States' and sc.name in ('Bowdoin College','Brown University','Stanford University','University of Chicago',
  'Duke University','Northwestern University','Columbia University in the City of New York','Vanderbilt University')
group by sc.name order by sc.name;
