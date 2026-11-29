-- step278: scholarship check, retry round, part 3, 29 Nov 2026. NOT APPLIED.
-- Run after step277. Checked on 29 Nov 2026 with web search limited to each school's own website.
-- Rows are matched by the first 8 characters of their id (checked unique on 29 Nov).
-- 7 rows verified (2 with a corrected note).
-- Left unverified: Arizona 4f10e9cf and 958c8539 (only older-year ranges found), Fairmont Joshi cd049e30 (amount not shown),
--   Berkeley Swaniker 330cf4dc (no details found), Oklahoma State 13bed76d and 521258b3 (amounts not shown on the international page).
begin;

update public.scholarships set verified = true where left(id::text, 8) in (
  '6609a1f7','1fa45d95','3ca8027b','6973f0b5','a8e7fe9b'
);

update public.scholarships set award_note = 'Amount set by class rank and unweighted GPA; renewable up to four years. International freshmen are considered automatically if admitted with a transcript by January 15, 2027.', verified = true where left(id::text, 8) = 'f686b571';
update public.scholarships set award_note = 'Limited number each year, for academic merit plus financial need. Applications for 2027-28 open in January 2027 (the last deadline was March 15).', verified = true where left(id::text, 8) = 'cd9b6d6e';

commit;
select count(*) filter (where verified) as verified, count(*) as total from public.scholarships where country = 'United States';
