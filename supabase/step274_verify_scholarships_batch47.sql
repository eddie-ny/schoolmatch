-- step274: scholarship check, batch 47 (US offset 175 onward, part 7), 28 Nov 2026. NOT APPLIED.
-- Run after step273. Checked on 28 Nov 2026 with web search limited to each school's own website.
-- Rows are matched by the first 8 characters of their id (checked unique on 28 Nov).
-- 7 rows verified (4 with a corrected note).
-- Left unverified: K-State d8216a79, db94cc64, d2e68a0b, 7dba8af8 (page still not found), UWG Sylvia Shortt 04815b22 (amount not shown), WIU 3a64e4d6, 7d01735f, 7836ef65, c1ed1822, f734de89 (amounts not shown).
begin;

update public.scholarships set verified = true where left(id::text, 8) in (
  '239fa6d3','dce1c8e0','8f815df6'
);

update public.scholarships set award_note = '$4,000 per year, renewable for four years. Automatic for a 2.75+ GPA (or 19+ ACT / 980+ SAT); keep a 2.75 GPA.', verified = true where left(id::text, 8) = '5c8f5b4b';
update public.scholarships set award_note = 'Waives the out-of-state part of tuition, so you pay the in-state rate. Needs a 3.0 GPA to apply and to keep it.', verified = true where left(id::text, 8) = '0f97ab88';
update public.scholarships set award_note = 'Waives 25% or 50% of the out-of-state part of tuition. Limited, first come first served; renewed term to term on GPA.', verified = true where left(id::text, 8) = '6689d136';
update public.scholarships set award_note = '$1,500 for all new first-year international students from Fall 2027. Renewable at 50% with a 3.75 GPA and 15+ credits per semester.', verified = true where left(id::text, 8) = 'b1888e84';

commit;
select count(*) filter (where verified) as verified, count(*) as total from public.scholarships where country = 'United States';
