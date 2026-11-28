-- step262: scholarship check, batch 35 (US leftovers from offset 60-94, plus SUNY Poly), 28 Nov 2026. NOT APPLIED.
-- Run after step261. Checked on 28 Nov 2026 with web search limited to each school's own website.
-- Rows are matched by the first 8 characters of their id (checked unique on 28 Nov).
-- 37 rows verified (27 as they are, 10 with a corrected award note). 2 Washburn rows get a warning note and stay unverified.
-- Left unverified (not confirmed on the school sites): IU Kokomo f75bbd16, e4272b8e, 16aef41c, 937bc394;
--   NMU Foundation f7c44b1b; UL Lafayette Cayenne edae11e9; Lamar University Merit 04d55394;
--   Northern State 9813d266 (only a 2023-24 form found); UMN Rochester b3af924e; Rowan GA a93b3b76;
--   Washburn a604ac33, a455aa2d.
begin;

update public.scholarships set verified = true where left(id::text, 8) in (
  'cb16196d','f0db61e2','05c4c64e','a7e15b91','06900140','daed3dc2','1e5a80ef',
  '6b6d93ef','dc807345','d35e9626','b402da48','a28ff031','02654406',
  '30ba234b','b8c4d389','878d473e','c5e70586','dcda25bf',
  '964ce9e9','0755267e','9c0d1e87','153544bf','418b1d32','2c40717e',
  '69f3b68c','4adee8a7','272e728e'
);

update public.scholarships set award_note = '$1,000 per year. For continuing SOU international students only; deadline March 15.', verified = true where left(id::text, 8) = 'c9ed148b';
update public.scholarships set award_note = '$6,500 per year for four years (fall 2027 entry)', verified = true where left(id::text, 8) = '9a59ff2d';
update public.scholarships set award_note = '$4,500 per year for four years (fall 2027 entry)', verified = true where left(id::text, 8) = '5028cc64';
update public.scholarships set award_note = 'Up to $2,500 per year for up to four years', verified = true where left(id::text, 8) = '89b3f746';
update public.scholarships set award_note = 'Waives most or all of the out-of-state tuition and the instructional fee. Miami''s own pages differ (86% or 100%). No stipend.', verified = true where left(id::text, 8) = 'dbc9472d';
update public.scholarships set award_note = 'Phase III (2024 to 2030) funds master''s degrees and other programmes in technology and innovation for African students, in person and online. Undergraduate intake has closed.', verified = true where left(id::text, 8) = '079da827';
update public.scholarships set award_note = 'Reduced tuition rate, worth about $10,676 per year for undergraduates in 2026-27 (12 credits per semester)', verified = true where left(id::text, 8) = 'd54e524c';
update public.scholarships set award_note = 'Full tuition, mandatory fees, on-campus housing and meal plan for 8 semesters. Priority deadline November 15, final deadline December 1.', deadline = '2026-12-01', verified = true where left(id::text, 8) = 'af203f85';
update public.scholarships set award_note = 'Pays the resident tuition rate instead of the international rate (about $12,874 instead of $24,439 per year)', verified = true where left(id::text, 8) = '351af61d';
update public.scholarships set award_note = '$3,000 up to 50% of tuition per year. Minimum GPA 2.5. Priority deadline February 15 (freshmen), May 15 (transfers).', verified = true where left(id::text, 8) = '31965208';

update public.scholarships set criteria = coalesce(criteria, '') || ' Note: Washburn''s admissions page says international students are not eligible for merit grid scholarships. Confirm with Washburn before applying.'
where left(id::text, 8) in ('a604ac33','a455aa2d');

commit;
select count(*) filter (where verified) as verified, count(*) as total from public.scholarships where country = 'United States';
