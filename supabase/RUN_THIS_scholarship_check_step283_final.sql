-- ONE FILE TO RUN: step283, final scholarship pass, 29 Nov 2026. Run AFTER RUN_THIS_scholarship_check_step276_to_step282.sql.

-- step283: scholarship check, final pass on the 50 rows still unverified, 29 Nov 2026. NOT APPLIED.
-- Run after step282. Each school's own page was opened again on 29 Nov 2026.
-- Each note now says only what that official page says. Where the page gives no amount, the note says so.
-- Rows are matched by the first 8 characters of their id (checked unique on 29 Nov).
-- 48 rows verified, 1 deleted (Indiana State International Scholar Award: not on ISU's 2027-28 freshman list).
-- Left unverified: Northern State 9813d266 (only a 2023-24 application form found, no current page).
begin;

delete from public.scholarships where left(id::text, 8) = 'dabc215b';

-- Notes already match the official page: verify as they are.
update public.scholarships set verified = true where left(id::text, 8) in (
  'cd049e30','16aef41c','937bc394','13bed76d','521258b3','e6f70bd7','892d4b21','f32cb2a0',
  '9a9399a5','f188b746','2e601f64','8509bc5a','a9709427','cda6a7d9','ea99d3a3','102fb4ed','16e5a6bb',
  '971f8b11','856d300e','edae11e9','8b31848c','08ffa1d1','98d37291','1621b800','4d9cd6dd',
  '7836ef65','7d01735f','d70fff9a','d8216a79','db94cc64','d2e68a0b','7dba8af8'
);

-- Notes rewritten to what the official page says.
update public.scholarships set award_note = 'Tuition for up to four years, first-year housing at the regular room rate, $1,500 a year supplement and a one-time $2,000 research or study abroad allowance. Needs ACT 36 or SAT 1600 and a 4.0+ GPA.', verified = true where left(id::text, 8) = 'ed844fae';
update public.scholarships set award_note = 'Amount set by a committee, renewable each semester in valid F-1 status. Self-sponsored new students only; tuition and fees only. Apply by March 1 for fall, August 1 for spring.', verified = true where left(id::text, 8) = 'e4272b8e';
update public.scholarships set award_note = '$2,000, need-based, for current IU Kokomo international students enrolled at least one year who face an unforeseen financial emergency. Up to 2 students a semester. Apply by August 1 for fall, December 1 for spring.', verified = true where left(id::text, 8) = 'f75bbd16';
update public.scholarships set award_note = 'The page lists no amount. Non-resident first-time freshmen with a 3.3+ grade 9 to 11 GPA and ACT 31 or SAT 1390; chosen from a limited pool. Renewable for four years. Submit scores and the General Scholarship Application by December 1.', verified = true where left(id::text, 8) = '43144ae1';
update public.scholarships set award_note = 'The page lists no amount. For international students attending the Lancaster campus, or students in a degree related to international study.', verified = true where left(id::text, 8) = 'fab25899';
update public.scholarships set award_note = 'By GPA: 3.90 to 4.00 $20,000; 3.75 to 3.89 $16,000; 3.50 to 3.74 $12,500; 3.25 to 3.49 $7,500; 3.00 to 3.24 $4,000 a year. The page shows the 2025-26 table.', verified = true where left(id::text, 8) = '4f10e9cf';
update public.scholarships set award_note = 'By GPA: 3.75 to 4.00 $10,000; 3.50 to 3.74 $8,000; 3.25 to 3.49 $5,000; 3.00 to 3.24 $2,500 a year, plus $2,000 for Phi Theta Kappa members. Needs 12+ transferable units. The page shows the 2025-26 table.', verified = true where left(id::text, 8) = '958c8539';
update public.scholarships set award_note = 'Berkeley lists the Swaniker Scholarship among its scholarships for international students. Berkeley''s pages do not state the amount or terms; check with Berkeley financial aid.', verified = true where left(id::text, 8) = '330cf4dc';
update public.scholarships set award_note = 'The page lists no amount. Indiana State''s 2027-28 transfer page still names this award (it cannot be combined with the Transfer Student Scholarship). Ask scholarships@indstate.edu for terms.', verified = true where left(id::text, 8) = '2779564c';
update public.scholarships set award_note = 'The page lists no amount. Premier academic scholarship for incoming freshmen. Complete the Davidson Honors College application by December 1.', verified = true where left(id::text, 8) = '171820ca';
update public.scholarships set award_note = 'The page lists no amount. Competitive merit award for international freshmen on F-1, H-4 or L-2 visas with a 3.0 GPA; recipients pay in-state tuition. Renewable four years with a 3.0 GPA. Priority deadlines January 15 and May 1. Not for government-sponsored students.', verified = true where left(id::text, 8) = 'b384a6fa';
update public.scholarships set award_note = 'The page lists no amount. Competitive merit award for international transfers on F-1, H-4 or L-2 visas with a 3.0 transfer GPA; recipients pay in-state tuition. Renewable two years. Priority deadlines January 15 and May 1.', verified = true where left(id::text, 8) = 'c88856dc';
update public.scholarships set award_note = 'The page lists no amount: tuition help and research grants of varying amounts for students who plan to major in economics. No application; the Economics Department contacts eligible admitted students.', verified = true where left(id::text, 8) = 'bed38e8f';
update public.scholarships set award_note = 'The page lists no amount. Needs a 3.2 GPA.', verified = true where left(id::text, 8) = 'e60e8710';
update public.scholarships set award_note = 'Full tuition for up to six students worldwide, by invitation after admission. Recipients serve as campus ambassadors. Renewable with a 3.0 GPA.', verified = true where left(id::text, 8) = '3a64e4d6';
update public.scholarships set award_note = '$10,000 a year for F-1 or J-1 students who already finished a degree at Wright State and enroll for a second degree. Needs a 3.0 GPA.', verified = true where left(id::text, 8) = 'fd17bc79';

-- Left unverified, note updated.
update public.scholarships set award_note = 'Only found on NSU''s 2023-24 application form. No current page found on northern.edu on 29 Nov 2026; check with NSU.' where left(id::text, 8) = '9813d266';

commit;
select count(*) filter (where verified) as verified, count(*) as total from public.scholarships where country = 'United States';
