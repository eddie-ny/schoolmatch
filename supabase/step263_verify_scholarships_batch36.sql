-- step263: scholarship check, batch 36 (US offset 95 onward, part 1), 28 Nov 2026. NOT APPLIED.
-- Run after step262. Checked on 28 Nov 2026 with web search limited to each school's own website.
-- Rows are matched by the first 8 characters of their id (checked unique on 28 Nov).
-- 20 rows verified (5 with a corrected note). Left unverified: South Alabama b384a6fa, c88856dc (renamed
--   "Talent and Ability Scholarship" from fall 2026, amounts not shown), Akron 27a59698, UH Transfer
--   Excellence 36160422, UMaine Flagship Leaders f6810c2a, USM Dirigo 1621b800, Presidential 98d37291,
--   USM Scholar 08ffa1d1 (international amounts not confirmed).
begin;

update public.scholarships set verified = true where left(id::text, 8) in (
  '850faee5','edd7b8a5','308f57c0','f4295097','77e421db','58a0ca76',
  'cf5fde0d','f2018b79','f72851a8','8d78b3b4','7ada933e','45dade1a',
  'fa6293c1','c6899bfb','56b45f1d'
);

update public.scholarships set award_note = 'About $9,932 per year in 2026-27 (half of the out-of-state tuition)', verified = true where left(id::text, 8) = 'e7d56e82';
update public.scholarships set award_note = 'Full tuition and fees, housing subsidy, stipend, laptop and funded study abroad; about $92,000 to $100,000 over four years', verified = true where left(id::text, 8) = 'ea587d25';
update public.scholarships set award_note = 'All tuition and mandatory fees for four years, on-campus housing and meals for two years, plus research and study abroad stipends', verified = true where left(id::text, 8) = '54684fec';
update public.scholarships set award_note = 'Competitive amounts, not stated on the current page (an older UH flyer said up to $7,000 per year). Renewable up to four years.', verified = true where left(id::text, 8) = 'f4f82276';
update public.scholarships set award_note = 'Covers 50% of out-of-state tuition, about $3,500 per semester. Apply after admission; fall deadline July 1.', verified = true where left(id::text, 8) = '92c0cdd4';

commit;
select count(*) filter (where verified) as verified, count(*) as total from public.scholarships where country = 'United States';
