-- step272: scholarship check, batch 45 (US offset 175 onward, part 5), 28 Nov 2026. NOT APPLIED.
-- Run after step271. Checked on 28 Nov 2026 with web search limited to each school's own website.
-- Rows are matched by the first 8 characters of their id (checked unique on 28 Nov).
-- 12 rows verified (7 with a corrected note).
-- Left unverified: Montana Presidential Leadership 171820ca (no sign it is open to international students), Kearney Noon Rotary d70fff9a (not found).
begin;

update public.scholarships set verified = true where left(id::text, 8) in (
  '6a44665c','015080d5','764d9ac9','7a2160a4','3ebb2768'
);

update public.scholarships set award_note = '$5,000 to $18,000 per year by high school GPA ($5,000 to $12,500 for transfers). Automatic; applies to tuition only.', verified = true where left(id::text, 8) = '49ffdedf';
update public.scholarships set award_note = 'Waives part or all of out-of-state tuition and fees. For F-1 students after one full academic year at UNF; apply each term.', verified = true where left(id::text, 8) = '65d2e692';
update public.scholarships set award_note = 'About $4,599 to $4,797 per year (the page lists both). Automatic for all international students.', verified = true where left(id::text, 8) = '16c68c53';
update public.scholarships set award_note = '$300 to $5,000 per year. Nominations based on donor criteria and GPA; the general scholarship application is due February 15.', verified = true where left(id::text, 8) = 'd8c9009c';
update public.scholarships set award_note = 'Partial out-of-state tuition waiver; amounts depend on GPA and test scores (USF country flyers list $1,000 to $12,000 per year). Apply by the priority deadline.', verified = true where left(id::text, 8) = 'e7aa3f50';
update public.scholarships set award_note = '$1,000 per year off non-resident tuition. Automatic for an evaluated GPA of 3.85 or higher (another USU page says 3.90).', verified = true where left(id::text, 8) = 'f8cb673d';
update public.scholarships set award_note = 'Waives the non-resident portion of tuition, about $15,000 for one year. Needs a parent or grandparent who graduated from USU.', verified = true where left(id::text, 8) = 'f3febe2e';

commit;
select count(*) filter (where verified) as verified, count(*) as total from public.scholarships where country = 'United States';
