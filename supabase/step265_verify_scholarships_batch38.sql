-- step265: scholarship check, batch 38 (US offset 95 onward, part 3), 28 Nov 2026. NOT APPLIED.
-- Run after step264. Checked on 28 Nov 2026 with web search limited to each school's own website.
-- Rows are matched by the first 8 characters of their id (checked unique on 28 Nov).
-- All 24 rows in this batch verified (6 with a corrected note).
begin;

update public.scholarships set verified = true where left(id::text, 8) in (
  '8fb6fbaf','9e7eb5e5','e9907d7d','6418c3af','794e03d5','82f18a28','7a450b04','fd062a82','62d57220',
  'a8d770e8','e2f76b83','7cc54ca0','ff89d931','a865cfbb','8799cd25','c26d7297','e3519a1c','77fe5fac'
);

update public.scholarships set award_note = 'US$5,000 each, up to three awards. The ASHFoundation says the next round opens in 2027.', verified = true where left(id::text, 8) = 'c54ffb65';
update public.scholarships set award_note = 'Up to $22,000 per year for up to four years for international students. Separate Honors College application.', verified = true where left(id::text, 8) = '0e0d7f5e';
update public.scholarships set award_note = '$15,000 per year for four years ($60,000) for new admits', verified = true where left(id::text, 8) = 'f94ea9c4';
update public.scholarships set award_note = '$6,250 per year for four years ($25,000)', verified = true where left(id::text, 8) = '9942ab1c';
update public.scholarships set award_note = 'Nonresidents: $6,000 per year for two years ($12,000). Needs a college GPA of 3.75 or higher.', verified = true where left(id::text, 8) = '29f99fa2';
update public.scholarships set award_note = 'Out-of-state tuition waiver for a limited number of F-1 students. Deadlines May 1 (fall) and October 1 (spring).', verified = true where left(id::text, 8) = '2b24e7c7';

commit;
select count(*) filter (where verified) as verified, count(*) as total from public.scholarships where country = 'United States';
