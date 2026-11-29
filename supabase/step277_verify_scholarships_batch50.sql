-- step277: scholarship check, retry round, part 2, 29 Nov 2026. NOT APPLIED.
-- Run after step276. Checked on 29 Nov 2026 with web search limited to each school's own website.
-- Rows are matched by the first 8 characters of their id (checked unique on 29 Nov).
-- 9 rows verified (5 with a corrected note). 1 row deleted.
-- Deleted: UMN Crookston Achievement Scholarship b5b206ea (the scholarship page says recipients must be US citizens).
-- Left unverified: Alabama a9709427, ea99d3a3, 102fb4ed, cda6a7d9, 16e5a6bb, ed844fae (international amounts cut off in search).
begin;

delete from public.scholarships where left(id::text, 8) = 'b5b206ea';

update public.scholarships set verified = true where left(id::text, 8) in (
  '93749e51','58b9817f','aa90276d','9bd487c0'
);

update public.scholarships set award_note = 'BHSU lists scholarships for F-1 students, including the Global Ambassador Scholarship: free on-campus housing for up to eight semesters (about $14,000 over four years). Chosen on essay, GPA, test scores and activities.', verified = true where left(id::text, 8) = 'd8100aa5';
update public.scholarships set award_note = 'Need-based help through an Atlas request, any time of year if your finances change. IU says these awards usually range from $500 to $2,000.', verified = true where left(id::text, 8) = 'd6662acf';
update public.scholarships set award_note = 'Full tuition (up to 33 credits a year), fees, housing and food for four years, plus $5,000 to study away. Needs a 3.7 GPA; applications close in early November each year.', verified = true where left(id::text, 8) = 'b961e865';
update public.scholarships set award_note = 'Honors Program: $5,000 to $7,500 per year; President''s Leadership Program: $1,000 to $5,000; Presidential Scholars: $10,000. Applied to room and board, so you must live on campus. Priority deadline December 15.', deadline = '2026-12-15', verified = true where left(id::text, 8) = '08854411';
update public.scholarships set award_note = 'Covers part or all of the non-resident portion of tuition. Apply through the General Scholarship Application on the CSUMB Scholarships Portal.', verified = true where left(id::text, 8) = '7b1c2f51';

commit;
select count(*) filter (where verified) as verified, count(*) as total from public.scholarships where country = 'United States';
