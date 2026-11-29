-- step276: scholarship check, retry round, part 1, 29 Nov 2026. NOT APPLIED.
-- Run after step275. Checked on 29 Nov 2026 with web search limited to each school's own website.
-- Rows are matched by the first 8 characters of their id (checked unique on 29 Nov).
-- 16 rows verified (5 with a corrected note).
-- Left unverified: Oregon State Honorary Scholarship for Leadership e6f70bd7 (amount not shown).
begin;

update public.scholarships set verified = true where left(id::text, 8) in (
  '98b8d393','46a6c9e2','9cfe01d1','f84f3155','82f8ba53','76d32c8c','042e04b7','aef95637',
  '1a5412b2','db4b9718','bba1381f'
);

update public.scholarships set award_note = 'For the top international freshmen; renew with a 3.0 GPA and 24 credits a year. CofC says international students get at least $5,000 in merit aid; apply by November 1 for the most aid.', verified = true where left(id::text, 8) = '825c553b';
update public.scholarships set award_note = '$4,000 to $6,000 per year. Apply from your second semester at IU South Bend; you must document need.', verified = true where left(id::text, 8) = 'fa99f486';
update public.scholarships set award_note = 'Guaranteed $12,000 per year for students from Kenya and from Europe or Central Asia (2024-25 flyers), plus up to $4,000 in year one. Amounts differ by region.', verified = true where left(id::text, 8) = '8fbabcf4';
update public.scholarships set award_note = 'Up to $12,000 per year ($48,000 over four years). F-1 first-year applicants for fall are reviewed automatically.', verified = true where left(id::text, 8) = '52cb2f37';
update public.scholarships set award_note = 'One-time $2,000 for F-1 or J-1 students facing unexpected financial hardship; needs a 2.5 GPA. Open November 1 to December 1, 2026.', deadline = '2026-12-01', verified = true where left(id::text, 8) = '182b4b0a';

commit;
select count(*) filter (where verified) as verified, count(*) as total from public.scholarships where country = 'United States';
