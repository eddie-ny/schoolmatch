-- step267: scholarship check, batch 40 (US offset 95 onward, part 5, and the first of offset 175+), 28 Nov 2026. NOT APPLIED.
-- Run after step266. Checked on 28 Nov 2026 with web search limited to each school's own website.
-- Rows are matched by the first 8 characters of their id (checked unique on 28 Nov).
-- 36 rows verified (22 with a corrected note, incl. 17 Stamps rows).
-- Left unverified: Montana State International Merit 44aa0415 (only a 2019 guide found).
begin;

update public.scholarships set verified = true where left(id::text, 8) in (
  '0f2b26c7','ca428ff5','c6aec1c3','fc0ff40b','38061f0f','1fb78f59','48c47d0d','935fe6c8','bef4c24e','6b93fe11',
  '807882d2','7cac67ed','c40d010c','79c87b7a'
);

update public.scholarships set award_note = 'Three-fourths of the non-resident tuition differential for 9 credit hours (5 in summer)', verified = true where left(id::text, 8) = '34ce64e2';
update public.scholarships set award_note = 'Up to US$18,000 (US-Canada programme). For women aged 25 or older from eligible countries. Applications September 15 to January 15.', deadline = '2027-01-15', verified = true where left(id::text, 8) = '82d87c0b';
update public.scholarships set award_note = 'Tuition savings of more than $7,500 per year for all new undergraduates (one MNSU page says more than $5,000)', verified = true where left(id::text, 8) = '62221f28';
update public.scholarships set award_note = 'Full tuition waiver plus a stipend, renewable for four years. The 2027 application closes December 1, 2026.', deadline = '2026-12-01', verified = true where left(id::text, 8) = 'cda8f5ce';
update public.scholarships set award_note = 'Fully funded four years at UNC-Chapel Hill. Students outside North Carolina, Canada or the UK must attend a nominating school or affiliate programme.', verified = true where left(id::text, 8) = 'afc23f18';

-- Stamps Scholars rows (one per partner school)
update public.scholarships set award_note = 'Annual awards of about $20,000 to $98,000 plus enrichment funds. Awarded by the partner school; check that the school is still a Stamps partner.', verified = true
where left(id::text, 8) in ('5b38a813','e82c0263','f5af902f','2413ce92','540c085d','afd4111c','760b0a00','c74a4efb','96177f0c',
  'd722bfdf','cee4d8ba','917bda15','168865ab','5cc7f626','7a620697','b845eefc','c1cfb5d9');

commit;
select count(*) filter (where verified) as verified, count(*) as total from public.scholarships where country = 'United States';
