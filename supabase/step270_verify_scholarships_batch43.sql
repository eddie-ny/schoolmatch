-- step270: scholarship check, batch 43 (US offset 175 onward, part 3), 28 Nov 2026. NOT APPLIED.
-- Run after step269. Checked on 28 Nov 2026 with web search limited to each school's own website.
-- Rows are matched by the first 8 characters of their id (checked unique on 28 Nov).
-- 8 rows verified (4 with a corrected note).
-- Left unverified (amounts not shown in search): SVSU 892d4b21 and 4cf6927d, TAMUCC f188b746, 2e601f64, 8509bc5a, 9a9399a5, UAH 856d300e and 971f8b11.
begin;

update public.scholarships set verified = true where left(id::text, 8) in (
  '749a0918','688ca33e','8af9f7d1','e8cfcdeb'
);

update public.scholarships set award_note = 'Full tuition, mandatory fees, room and board for four years. Admission application due November 1; scholarship priority November 15, final December 1.', deadline = '2026-12-01', verified = true where left(id::text, 8) = 'af203f85';
update public.scholarships set award_note = 'Reduced tuition rate (1.2 times in-state instead of 2.5 times). Worth $10,676 per year for undergraduates and $8,993 for graduates in 2026-27. Automatic with admission.', verified = true where left(id::text, 8) = 'd54e524c';
update public.scholarships set award_note = 'Research assistantship for two years: full tuition waiver (up to 12 credits per semester) plus $8,370 stipend per year. Complete master''s application by January 15.', deadline = '2027-01-15', verified = true where left(id::text, 8) = 'aff8d009';
update public.scholarships set award_note = 'Up to 50% of tuition or more, automatic with application. Students with a B or higher on three A-Level exams get $2,000 per year.', verified = true where left(id::text, 8) = '550dfc95';

commit;
select count(*) filter (where verified) as verified, count(*) as total from public.scholarships where country = 'United States';
