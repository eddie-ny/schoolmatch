-- step279: scholarship check, retry round, part 4, 29 Nov 2026. NOT APPLIED.
-- Run after step278. Checked on 29 Nov 2026 with web search limited to each school's own website.
-- Rows are matched by the first 8 characters of their id (checked unique on 29 Nov).
-- 9 rows verified (3 with a corrected note).
-- Left unverified: IU Kokomo 937bc394, e4272b8e, f75bbd16, 16aef41c (page not found), UL Lafayette Cayenne edae11e9 (name not on the 2026-27 page),
--   Northern State 9813d266 (only a 2023-24 form found).
begin;

update public.scholarships set verified = true where left(id::text, 8) in (
  '2c3ffb4b','c8ce5988','3b1f4c8b','03b2535d','f7c44b1b','cf023136'
);

update public.scholarships set award_note = '$3,000 to $7,000 per year depending on past grades. Needs a 3.0 GPA and a 500-word essay on leadership; cannot be combined with the Amigo Scholarship.', verified = true where left(id::text, 8) = 'b40aaf69';
update public.scholarships set award_note = 'Full-time: tuition waiver for 18 credits a year plus $7,500 stipend (20 hours a week). Part-time: 12 credits plus $5,000. Apply to positions after you confirm your admission.', verified = true where left(id::text, 8) = '763f9976';
update public.scholarships set award_note = 'University-wide merit scholarships open to international students, based on GPA and test scores. Submit the scholarship form by February 1 for the next academic year.', deadline = '2027-02-01', verified = true where left(id::text, 8) = '04d55394';

commit;
select count(*) filter (where verified) as verified, count(*) as total from public.scholarships where country = 'United States';
