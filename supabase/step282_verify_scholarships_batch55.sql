-- step282: scholarship check, retry round, last part, 29 Nov 2026. NOT APPLIED.
-- Run after step281. Checked on 29 Nov 2026 with web search limited to each school's own website.
-- Rows are matched by the first 8 characters of their id (checked unique on 29 Nov).
-- 5 rows verified (4 with a corrected note).
-- Still unverified after two rounds: UAH 856d300e and 971f8b11, Wright State alumni fd17bc79, K-State 4 rows, WIU 3a64e4d6, 7d01735f, 7836ef65,
--   Alabama 6 rows, MSU Maroon and White 43144ae1 (could not tell which award the page text belonged to).
begin;

update public.scholarships set verified = true where left(id::text, 8) in (
  'c1ed1822'
);

update public.scholarships set award_note = 'Two first-year students applying from abroad who will live on campus get a renewable $10,000 per year, starting Fall 2027.', verified = true where left(id::text, 8) = '4bb0834e';
update public.scholarships set award_note = 'Up to $2,000 per aid year (up to $8,000 over four years) for a 3.0 GPA. Priority admission deadline December 15.', deadline = '2026-12-15', verified = true where left(id::text, 8) = '1f67f664';
update public.scholarships set award_note = 'Up to $1,000 per aid year for a 2.5 GPA. Priority admission deadline December 15.', deadline = '2026-12-15', verified = true where left(id::text, 8) = '7c8ef9e8';
update public.scholarships set award_note = 'UWG''s top international award, at least one each fall. The waivers page lists full tuition for all semesters (about $21,900 a year) plus fees and health insurance in year one; another UWG page says about $4,000. Confirm with the school.', verified = true where left(id::text, 8) = '04815b22';

commit;
select count(*) filter (where verified) as verified, count(*) as total from public.scholarships where country = 'United States';
