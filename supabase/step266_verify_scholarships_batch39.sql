-- step266: scholarship check, batch 39 (US offset 95 onward, part 4), 28 Nov 2026. NOT APPLIED.
-- Run after step265. Checked on 28 Nov 2026 with web search limited to each school's own website.
-- Rows are matched by the first 8 characters of their id (checked unique on 28 Nov).
-- 1 deleted: Walentas Scholarship d3d5bc39 (the Jefferson Scholars Foundation says schools outside the
--   United States cannot nominate for it, so it is not open to students applying from abroad).
-- 20 verified (3 with a corrected note).
-- Left unverified: ETSU Doctoral 0cb8fb42 and Masters ba75d1cc (ETSU pages give different amounts),
--   Indiana State dabc215b, 2779564c (only an old page found), K-State d2e68a0b, d8216a79, 7dba8af8, db94cc64
--   (search found nothing on the current page).
begin;

delete from public.scholarships where left(id::text, 8) = 'd3d5bc39';

update public.scholarships set verified = true where left(id::text, 8) in (
  '6b80c3da','da75e217','205a4a05','30da8109','fbe1f843','4b6e2f9e','eacc299d','97757618',
  'c276f0cf','d7e7a277','2130ab3a','d3f5c3a7','7fc2beb7','805d1f01','55461690','3637bdd3','27868e7f'
);

update public.scholarships set award_note = '$5,500 per year. Ferris pages say two years ($11,000) or three years ($16,500); check your offer.', verified = true where left(id::text, 8) = '1c2fc3ed';
update public.scholarships set award_note = '$1,000 per year ($500 per semester) for new on-campus students', verified = true where left(id::text, 8) = '9c364e15';
update public.scholarships set award_note = '$6,000 to $8,000 per year (international students get the out-of-state amounts), renewable', verified = true where left(id::text, 8) = 'e7acddc1';

commit;
select count(*) filter (where verified) as verified, count(*) as total from public.scholarships where country = 'United States';
