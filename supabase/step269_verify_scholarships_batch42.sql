-- step269: scholarship check, batch 42 (US offset 175 onward, part 2), 28 Nov 2026. NOT APPLIED.
-- Run after step268. Checked on 28 Nov 2026 with web search limited to each school's own website.
-- Rows are matched by the first 8 characters of their id (checked unique on 28 Nov).
-- 9 rows verified (5 with a corrected note), 1 duplicate deleted.
-- Deleted: f45e1a65, a second copy of the Rotary Peace Fellowship (Duke/UNC) row 77438e83.
-- Left unverified: MSU Maroon and White 43144ae1 (not found), Shepherd cef5bad7 and f32cb2a0 (amounts not shown).
begin;

delete from public.scholarships where left(id::text, 8) = 'f45e1a65';

update public.scholarships set verified = true where left(id::text, 8) in (
  'fa702055','ea0aeb13','054e62b3','6711a2ea'
);

update public.scholarships set award_note = 'Fully funded: tuition and fees, room and board, round-trip transportation, internship and field-study expenses. The 2028-29 application opens February 2027 and is due May 15.', deadline = '2027-05-15', verified = true where left(id::text, 8) = '77438e83';
update public.scholarships set award_note = 'Amount set by high school GPA or test scores; no separate application. Renewable up to four years.', verified = true where left(id::text, 8) = '9f7d64bb';
update public.scholarships set award_note = 'Worth about $107,000 over four years, including $12,000 enrichment funds. Submit the General Scholarship Application by December 1, 2026.', verified = true where left(id::text, 8) = '37d1f1c8';
update public.scholarships set award_note = 'About $3,996 per year (2026-27) off the full out-of-state tuition; keep a 2.5 GPA to renew', verified = true where left(id::text, 8) = '48e619ac';
update public.scholarships set award_note = 'Resident tuition rate, valued at about $8,838 per year; automatic in the first semester', verified = true where left(id::text, 8) = '7a37a5cd';

commit;
select count(*) filter (where verified) as verified, count(*) as total from public.scholarships where country = 'United States';
