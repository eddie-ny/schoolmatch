-- step273: scholarship check, batch 46 (US offset 175 onward, part 6), 28 Nov 2026. NOT APPLIED.
-- Run after step272. Checked on 28 Nov 2026 with web search limited to each school's own website.
-- Rows are matched by the first 8 characters of their id (checked unique on 28 Nov).
-- 8 rows verified (3 with a corrected note). 1 note corrected but left unverified.
-- Left unverified: Toledo Shapiro bed38e8f (only an economics-major award found), UVA Wise e60e8710 (page is years old), UW-Platteville club award 4d9cd6dd (amount not found).
begin;

update public.scholarships set verified = true where left(id::text, 8) in (
  '25f82ed3','be10db4c','893121cf','ee6a6d70','89a260c7'
);

update public.scholarships set award_note = 'Renewable International Student Scholarship of $1,875 to $7,570 per year (full-time). Needs a 500 to 1,000 word essay.', verified = true where left(id::text, 8) = 'adc01d8e';
update public.scholarships set award_note = '$3,000, $4,000 or $5,000 per year by prior GPA; covers part of out-of-state tuition. Limited funds, decided at admission.', verified = true where left(id::text, 8) = 'e41594c7';
update public.scholarships set award_note = 'Up to $10,000 per year. Priority to future teachers. Priority deadline for new students July 1.', deadline = '2027-07-01', verified = true where left(id::text, 8) = '7036322a';
update public.scholarships set award_note = 'Minimum 3.2 GPA. Amount not listed, and the page found is several years old.' where left(id::text, 8) = 'e60e8710';

commit;
select count(*) filter (where verified) as verified, count(*) as total from public.scholarships where country = 'United States';
