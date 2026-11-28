-- step268: scholarship check, batch 41 (US offset 175 onward, part 1), 28 Nov 2026. NOT APPLIED.
-- Run after step267. Checked on 28 Nov 2026 with web search limited to each school's own website.
-- Rows are matched by the first 8 characters of their id (checked unique on 28 Nov).
-- 23 rows verified (3 with a corrected note).
-- Left unverified: Ohio University OUL Endowment for International Studies fab25899 (not found).
begin;

update public.scholarships set verified = true where left(id::text, 8) in (
  '53a60867','39f8d43e','ee1c522e','75b1adb3','1ab51889','2abeea9f','6cebfc86','af0fa0ba',
  '1fb851a7','07d5f650','f1f509e4','1da86445','039884f6','514eb122','27e56576','9ded3466',
  '06a3da0f','014a5563','74474f1b','049fd455'
);

update public.scholarships set award_note = 'US$8,000 grand prize, US$2,000 and US$1,000 runner-up awards. Current cycle closes December 31, 2026.', deadline = '2026-12-31', verified = true where left(id::text, 8) = '86fb2915';
update public.scholarships set award_note = 'Up to US$12,500 per 12-month study period, based on need. Women from outside the US and Canada, graduate study. Eligibility forms due December 15, 2026.', deadline = '2026-12-15', verified = true where left(id::text, 8) = 'ce41cdde';
update public.scholarships set award_note = 'Up to $3,000, first year only (one-time)', verified = true where left(id::text, 8) = '039703e3';

commit;
select count(*) filter (where verified) as verified, count(*) as total from public.scholarships where country = 'United States';
