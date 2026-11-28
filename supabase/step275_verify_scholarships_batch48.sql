-- step275: scholarship check, batch 48 (US offset 175 onward, last part), 28 Nov 2026. NOT APPLIED.
-- Run after step274. Checked on 28 Nov 2026 with web search limited to each school's own website.
-- Rows are matched by the first 8 characters of their id (checked unique on 28 Nov).
-- 9 rows verified (5 with a corrected note).
-- Zonta 2a561bb2: deadline 15 Nov 2026 has passed; step237 already handles past deadlines, so only verified here.
-- Left unverified: Wright State 4bb0834e and fd17bc79 (amounts not shown), K-State 4 rows and WIU 4 rows (amounts not found).
begin;

update public.scholarships set verified = true where left(id::text, 8) in (
  '4e9f978d','973d7fc3','2a561bb2','f734de89'
);

update public.scholarships set award_note = 'Automatic for a 3.0+ unweighted GPA once your full application is in. Amount not stated on the page.', verified = true where left(id::text, 8) = 'c3247eaf';
update public.scholarships set award_note = '$8,000 per year (GPA 3.00 to 3.49) or $13,000 per year (3.50+). Be admitted by May 1.', verified = true where left(id::text, 8) = 'a6336dcb';
update public.scholarships set award_note = '$2,000 per year, renewable for four years with a 2.5 GPA. Be admitted by May 1 to guarantee it.', verified = true where left(id::text, 8) = '54e1823c';
update public.scholarships set award_note = 'Up to $7,500 per year for full-time study, to offset out-of-state tuition. No application needed.', verified = true where left(id::text, 8) = '94ef82fe';
update public.scholarships set award_note = '$1,000 tuition and $2,000 housing for Honors College members (one YSU page says the tuition part starts in year two).', verified = true where left(id::text, 8) = 'a99b1cb1';

commit;
select count(*) filter (where verified) as verified, count(*) as total from public.scholarships where country = 'United States';
