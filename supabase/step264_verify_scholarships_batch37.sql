-- step264: scholarship check, batch 37 (US offset 95 onward, part 2), 28 Nov 2026. NOT APPLIED.
-- Run after step263. Checked on 28 Nov 2026 with web search limited to each school's own website.
-- Rows are matched by the first 8 characters of their id (checked unique on 28 Nov).
-- 28 rows verified (4 with a corrected note; American University deadline moved to 15 Jan 2027).
-- Left unverified: UW-Superior #YouAreWelcomeHere 8768bc67, WMU Graduate College Welcome 93a65924.
begin;

update public.scholarships set verified = true where left(id::text, 8) in (
  '45b2b72c','12607e94','7a510af5','cd927dcd','fc4be2ca','a9706581','31335cca',
  'bce3a73c','df16f9ff','d6c164d1','8301e583','8b8a4056',
  '70ce6532','c3ee189d','f8d50ac3','c2335ef4','949d11da',
  'ac838ea3','be139010','146f661f','eaabfbd3','aca10077','f36ac97a','30bffa40'
);

update public.scholarships set award_note = '$750 to $3,500. For current UW Bothell students only; one application each spring.', verified = true where left(id::text, 8) = '1fad032b';
update public.scholarships set award_note = 'Up to $12,000 total for transfer students, based on transfer GPA', verified = true where left(id::text, 8) = '79b90aa5';
update public.scholarships set award_note = 'US$20,000 for a master''s, US$25,000 for a doctorate. The 2027-28 round is for women in STEM degree programmes.', verified = true where left(id::text, 8) = '9afe5aac';

-- American University EGLS: next deadline is 15 January 2027. Undo the "deadline has passed" note that step237 adds.
update public.scholarships set
  award_note = 'All billable costs (full tuition, room and board) for two students, renewable for four years. Not covered: insurance, books, flights and other costs (about US$4,000 a year).',
  criteria = replace(coalesce(criteria, ''), ' The listed deadline (01 Nov 2026) has passed; check the page for the next round.', ''),
  deadline = '2027-01-15', verified = true
where left(id::text, 8) = '10aefb48';

commit;
select count(*) filter (where verified) as verified, count(*) as total from public.scholarships where country = 'United States';
