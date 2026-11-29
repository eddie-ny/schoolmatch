-- step281: scholarship check, retry round, part 6, 29 Nov 2026. NOT APPLIED.
-- Run after step280. Checked on 29 Nov 2026 with web search limited to each school's own website.
-- Rows are matched by the first 8 characters of their id (checked unique on 29 Nov).
-- 7 rows verified (1 with a corrected note).
-- Left unverified: Indiana State dabc215b and 2779564c (only 2019 pages found), Shepherd transfer f32cb2a0 and SVSU President's 892d4b21
--   (amounts not shown), TAMUCC f188b746, 2e601f64, 8509bc5a, 9a9399a5 (page is over three years old and shows no amounts).
begin;

update public.scholarships set verified = true where left(id::text, 8) in (
  '93a65924','0cb8fb42','ba75d1cc','44aa0415','4cf6927d','cef5bad7'
);

update public.scholarships set award_note = '$8,400 per year for two qualifying first-year students starting in fall. Apply for first-year international admission to be considered.', verified = true where left(id::text, 8) = '8768bc67';

commit;
select count(*) filter (where verified) as verified, count(*) as total from public.scholarships where country = 'United States';
