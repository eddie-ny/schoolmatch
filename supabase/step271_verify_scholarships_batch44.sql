-- step271: scholarship check, batch 44 (US offset 175 onward, part 4), 28 Nov 2026. NOT APPLIED.
-- Run after step270. Checked on 28 Nov 2026 with web search limited to each school's own website.
-- Rows are matched by the first 8 characters of their id (checked unique on 28 Nov).
-- 11 rows verified (5 with a corrected note).
begin;

update public.scholarships set verified = true where left(id::text, 8) in (
  '88c5dfc9','cf5fde0d','3c620e61','b54f4d60','d622f19a','fbf309a7'
);

update public.scholarships set award_note = 'Tuition, housing and meals for one year. Needs GPA 3.0 (undergraduate) or 3.5 (graduate). Applications close February 1.', deadline = '2027-02-01', verified = true where left(id::text, 8) = 'e3657c08';
update public.scholarships set award_note = 'Can cover tuition and room and board for four years (keep a 3.0 GPA). Invitation only, through the Honors College.', verified = true where left(id::text, 8) = '44d55c19';
update public.scholarships set award_note = 'Lowers 2026-27 yearly tuition and fees from $29,300 to $13,538. Automatic, no separate application.', verified = true where left(id::text, 8) = 'aa58db00';
update public.scholarships set award_note = 'Up to $10,000 per year for a 3.3 GPA or higher (one older UMass Boston page says up to $5,000). Not for partnership-program entrants.', verified = true where left(id::text, 8) = 'b87058e8';
update public.scholarships set award_note = 'Automatic. The admissions page says up to $10,000 per year with limited full-tuition awards; the international tuition page says up to $5,000. Check your offer letter.', verified = true where left(id::text, 8) = 'dda8068b';

commit;
select count(*) filter (where verified) as verified, count(*) as total from public.scholarships where country = 'United States';
