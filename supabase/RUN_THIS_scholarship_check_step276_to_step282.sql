-- ONE FILE TO RUN: scholarship check retry round, step276 to step282 (7 files joined in order), 29 Nov 2026.
-- Run this AFTER RUN_THIS_scholarship_check_step262_to_step275.sql has finished.
-- Paste all of it into the Supabase SQL editor and press Run. Each part has its own begin/commit.

-- ===== step276_verify_scholarships_batch49.sql =====
-- step276: scholarship check, retry round, part 1, 29 Nov 2026. NOT APPLIED.
-- Run after step275. Checked on 29 Nov 2026 with web search limited to each school's own website.
-- Rows are matched by the first 8 characters of their id (checked unique on 29 Nov).
-- 16 rows verified (5 with a corrected note).
-- Left unverified: Oregon State Honorary Scholarship for Leadership e6f70bd7 (amount not shown).
begin;

update public.scholarships set verified = true where left(id::text, 8) in (
  '98b8d393','46a6c9e2','9cfe01d1','f84f3155','82f8ba53','76d32c8c','042e04b7','aef95637',
  '1a5412b2','db4b9718','bba1381f'
);

update public.scholarships set award_note = 'For the top international freshmen; renew with a 3.0 GPA and 24 credits a year. CofC says international students get at least $5,000 in merit aid; apply by November 1 for the most aid.', verified = true where left(id::text, 8) = '825c553b';
update public.scholarships set award_note = '$4,000 to $6,000 per year. Apply from your second semester at IU South Bend; you must document need.', verified = true where left(id::text, 8) = 'fa99f486';
update public.scholarships set award_note = 'Guaranteed $12,000 per year for students from Kenya and from Europe or Central Asia (2024-25 flyers), plus up to $4,000 in year one. Amounts differ by region.', verified = true where left(id::text, 8) = '8fbabcf4';
update public.scholarships set award_note = 'Up to $12,000 per year ($48,000 over four years). F-1 first-year applicants for fall are reviewed automatically.', verified = true where left(id::text, 8) = '52cb2f37';
update public.scholarships set award_note = 'One-time $2,000 for F-1 or J-1 students facing unexpected financial hardship; needs a 2.5 GPA. Open November 1 to December 1, 2026.', deadline = '2026-12-01', verified = true where left(id::text, 8) = '182b4b0a';

commit;
select count(*) filter (where verified) as verified, count(*) as total from public.scholarships where country = 'United States';

-- ===== step277_verify_scholarships_batch50.sql =====
-- step277: scholarship check, retry round, part 2, 29 Nov 2026. NOT APPLIED.
-- Run after step276. Checked on 29 Nov 2026 with web search limited to each school's own website.
-- Rows are matched by the first 8 characters of their id (checked unique on 29 Nov).
-- 9 rows verified (5 with a corrected note). 1 row deleted.
-- Deleted: UMN Crookston Achievement Scholarship b5b206ea (the scholarship page says recipients must be US citizens).
-- Left unverified: Alabama a9709427, ea99d3a3, 102fb4ed, cda6a7d9, 16e5a6bb, ed844fae (international amounts cut off in search).
begin;

delete from public.scholarships where left(id::text, 8) = 'b5b206ea';

update public.scholarships set verified = true where left(id::text, 8) in (
  '93749e51','58b9817f','aa90276d','9bd487c0'
);

update public.scholarships set award_note = 'BHSU lists scholarships for F-1 students, including the Global Ambassador Scholarship: free on-campus housing for up to eight semesters (about $14,000 over four years). Chosen on essay, GPA, test scores and activities.', verified = true where left(id::text, 8) = 'd8100aa5';
update public.scholarships set award_note = 'Need-based help through an Atlas request, any time of year if your finances change. IU says these awards usually range from $500 to $2,000.', verified = true where left(id::text, 8) = 'd6662acf';
update public.scholarships set award_note = 'Full tuition (up to 33 credits a year), fees, housing and food for four years, plus $5,000 to study away. Needs a 3.7 GPA; applications close in early November each year.', verified = true where left(id::text, 8) = 'b961e865';
update public.scholarships set award_note = 'Honors Program: $5,000 to $7,500 per year; President''s Leadership Program: $1,000 to $5,000; Presidential Scholars: $10,000. Applied to room and board, so you must live on campus. Priority deadline December 15.', deadline = '2026-12-15', verified = true where left(id::text, 8) = '08854411';
update public.scholarships set award_note = 'Covers part or all of the non-resident portion of tuition. Apply through the General Scholarship Application on the CSUMB Scholarships Portal.', verified = true where left(id::text, 8) = '7b1c2f51';

commit;
select count(*) filter (where verified) as verified, count(*) as total from public.scholarships where country = 'United States';

-- ===== step278_verify_scholarships_batch51.sql =====
-- step278: scholarship check, retry round, part 3, 29 Nov 2026. NOT APPLIED.
-- Run after step277. Checked on 29 Nov 2026 with web search limited to each school's own website.
-- Rows are matched by the first 8 characters of their id (checked unique on 29 Nov).
-- 7 rows verified (2 with a corrected note).
-- Left unverified: Arizona 4f10e9cf and 958c8539 (only older-year ranges found), Fairmont Joshi cd049e30 (amount not shown),
--   Berkeley Swaniker 330cf4dc (no details found), Oklahoma State 13bed76d and 521258b3 (amounts not shown on the international page).
begin;

update public.scholarships set verified = true where left(id::text, 8) in (
  '6609a1f7','1fa45d95','3ca8027b','6973f0b5','a8e7fe9b'
);

update public.scholarships set award_note = 'Amount set by class rank and unweighted GPA; renewable up to four years. International freshmen are considered automatically if admitted with a transcript by January 15, 2027.', verified = true where left(id::text, 8) = 'f686b571';
update public.scholarships set award_note = 'Limited number each year, for academic merit plus financial need. Applications for 2027-28 open in January 2027 (the last deadline was March 15).', verified = true where left(id::text, 8) = 'cd9b6d6e';

commit;
select count(*) filter (where verified) as verified, count(*) as total from public.scholarships where country = 'United States';

-- ===== step279_verify_scholarships_batch52.sql =====
-- step279: scholarship check, retry round, part 4, 29 Nov 2026. NOT APPLIED.
-- Run after step278. Checked on 29 Nov 2026 with web search limited to each school's own website.
-- Rows are matched by the first 8 characters of their id (checked unique on 29 Nov).
-- 9 rows verified (3 with a corrected note).
-- Left unverified: IU Kokomo 937bc394, e4272b8e, f75bbd16, 16aef41c (page not found), UL Lafayette Cayenne edae11e9 (name not on the 2026-27 page),
--   Northern State 9813d266 (only a 2023-24 form found).
begin;

update public.scholarships set verified = true where left(id::text, 8) in (
  '2c3ffb4b','c8ce5988','3b1f4c8b','03b2535d','f7c44b1b','cf023136'
);

update public.scholarships set award_note = '$3,000 to $7,000 per year depending on past grades. Needs a 3.0 GPA and a 500-word essay on leadership; cannot be combined with the Amigo Scholarship.', verified = true where left(id::text, 8) = 'b40aaf69';
update public.scholarships set award_note = 'Full-time: tuition waiver for 18 credits a year plus $7,500 stipend (20 hours a week). Part-time: 12 credits plus $5,000. Apply to positions after you confirm your admission.', verified = true where left(id::text, 8) = '763f9976';
update public.scholarships set award_note = 'University-wide merit scholarships open to international students, based on GPA and test scores. Submit the scholarship form by February 1 for the next academic year.', deadline = '2027-02-01', verified = true where left(id::text, 8) = '04d55394';

commit;
select count(*) filter (where verified) as verified, count(*) as total from public.scholarships where country = 'United States';

-- ===== step280_verify_scholarships_batch53.sql =====
-- step280: scholarship check, retry round, part 5, 29 Nov 2026. NOT APPLIED.
-- Run after step279. Checked on 29 Nov 2026 with web search limited to each school's own website.
-- Rows are matched by the first 8 characters of their id (checked unique on 29 Nov).
-- 7 rows verified (5 with a corrected note).
-- Left unverified: Ole Miss transfer 8b31848c, South Alabama b384a6fa and c88856dc (renamed Talent and Ability Scholarship, amounts not shown),
--   USM 1621b800, 98d37291, 08ffa1d1 (international table cut off; out-of-state amounts may differ).
begin;

update public.scholarships set verified = true where left(id::text, 8) in (
  '874bafe8','f6810c2a'
);

update public.scholarships set award_note = 'For international freshmen with a 3.0+ GPA and a 24+ ACT or 1160+ SAT. Amount set by test score (the 2026-27 non-resident table starts at $3,000 a year).', verified = true where left(id::text, 8) = '6847935e';
update public.scholarships set award_note = 'Invite-only scholarship event for admitted students; international students can take part remotely. Apply by December 1 and write the Passion for Health Care essay.', deadline = '2026-12-01', verified = true where left(id::text, 8) = 'b3af924e';
update public.scholarships set award_note = 'Full-time GA: 20 hours a week, 9 credits of tuition remission each fall and spring, plus a stipend (one 2026-27 post pays $10,000 a year). Awarded by departments; research assistantships vary.', verified = true where left(id::text, 8) = 'a93b3b76';
update public.scholarships set award_note = 'Merit scholarships for qualified new international freshmen; the amount is stated in your admission letter.', verified = true where left(id::text, 8) = '27a59698';
update public.scholarships set award_note = '$1,000 to $2,000 per year ($500 or $1,000 per term) and qualifies you for a non-resident tuition waiver. Needs 15+ transferable US credits and a 3.0 GPA; limited funds.', verified = true where left(id::text, 8) = '36160422';

commit;
select count(*) filter (where verified) as verified, count(*) as total from public.scholarships where country = 'United States';

-- ===== step281_verify_scholarships_batch54.sql =====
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

-- ===== step282_verify_scholarships_batch55.sql =====
-- step282: scholarship check, retry round, last part, 29 Nov 2026. NOT APPLIED.
-- Run after step281. Checked on 29 Nov 2026 with web search limited to each school's own website.
-- Rows are matched by the first 8 characters of their id (checked unique on 29 Nov).
-- 5 rows verified (4 with a corrected note).
-- Still unverified after two rounds: UAH 856d300e and 971f8b11, Wright State alumni fd17bc79, K-State 4 rows, WIU 3a64e4d6, 7d01735f, 7836ef65,
--   Alabama 6 rows, MSU Maroon and White 43144ae1 (could not tell which award the page text belonged to).
begin;

update public.scholarships set verified = true where left(id::text, 8) in (
  'c1ed1822'
);

update public.scholarships set award_note = 'Two first-year students applying from abroad who will live on campus get a renewable $10,000 per year, starting Fall 2027.', verified = true where left(id::text, 8) = '4bb0834e';
update public.scholarships set award_note = 'Up to $2,000 per aid year (up to $8,000 over four years) for a 3.0 GPA. Priority admission deadline December 15.', deadline = '2026-12-15', verified = true where left(id::text, 8) = '1f67f664';
update public.scholarships set award_note = 'Up to $1,000 per aid year for a 2.5 GPA. Priority admission deadline December 15.', deadline = '2026-12-15', verified = true where left(id::text, 8) = '7c8ef9e8';
update public.scholarships set award_note = 'UWG''s top international award, at least one each fall. The waivers page lists full tuition for all semesters (about $21,900 a year) plus fees and health insurance in year one; another UWG page says about $4,000. Confirm with the school.', verified = true where left(id::text, 8) = '04815b22';

commit;
select count(*) filter (where verified) as verified, count(*) as total from public.scholarships where country = 'United States';

