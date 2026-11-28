-- ONE FILE TO RUN: scholarship check, step262 to step275 (14 files joined in order), 28 Nov 2026.
-- Run this AFTER RUN_THIS_scholarship_check_step228_to_step261.sql has finished.
-- Paste all of it into the Supabase SQL editor and press Run. Each part has its own begin/commit.

-- ===== step262_verify_scholarships_batch35.sql =====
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

-- ===== step263_verify_scholarships_batch36.sql =====
-- step263: scholarship check, batch 36 (US offset 95 onward, part 1), 28 Nov 2026. NOT APPLIED.
-- Run after step262. Checked on 28 Nov 2026 with web search limited to each school's own website.
-- Rows are matched by the first 8 characters of their id (checked unique on 28 Nov).
-- 20 rows verified (5 with a corrected note). Left unverified: South Alabama b384a6fa, c88856dc (renamed
--   "Talent and Ability Scholarship" from fall 2026, amounts not shown), Akron 27a59698, UH Transfer
--   Excellence 36160422, UMaine Flagship Leaders f6810c2a, USM Dirigo 1621b800, Presidential 98d37291,
--   USM Scholar 08ffa1d1 (international amounts not confirmed).
begin;

update public.scholarships set verified = true where left(id::text, 8) in (
  '850faee5','edd7b8a5','308f57c0','f4295097','77e421db','58a0ca76',
  'cf5fde0d','f2018b79','f72851a8','8d78b3b4','7ada933e','45dade1a',
  'fa6293c1','c6899bfb','56b45f1d'
);

update public.scholarships set award_note = 'About $9,932 per year in 2026-27 (half of the out-of-state tuition)', verified = true where left(id::text, 8) = 'e7d56e82';
update public.scholarships set award_note = 'Full tuition and fees, housing subsidy, stipend, laptop and funded study abroad; about $92,000 to $100,000 over four years', verified = true where left(id::text, 8) = 'ea587d25';
update public.scholarships set award_note = 'All tuition and mandatory fees for four years, on-campus housing and meals for two years, plus research and study abroad stipends', verified = true where left(id::text, 8) = '54684fec';
update public.scholarships set award_note = 'Competitive amounts, not stated on the current page (an older UH flyer said up to $7,000 per year). Renewable up to four years.', verified = true where left(id::text, 8) = 'f4f82276';
update public.scholarships set award_note = 'Covers 50% of out-of-state tuition, about $3,500 per semester. Apply after admission; fall deadline July 1.', verified = true where left(id::text, 8) = '92c0cdd4';

commit;
select count(*) filter (where verified) as verified, count(*) as total from public.scholarships where country = 'United States';

-- ===== step264_verify_scholarships_batch37.sql =====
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

-- ===== step265_verify_scholarships_batch38.sql =====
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

-- ===== step266_verify_scholarships_batch39.sql =====
-- step266: scholarship check, batch 39 (US offset 95 onward, part 4), 28 Nov 2026. NOT APPLIED.
-- Run after step265. Checked on 28 Nov 2026 with web search limited to each school's own website.
-- Rows are matched by the first 8 characters of their id (checked unique on 28 Nov).
-- 1 deleted: Walentas Scholarship d3d5bc39 (the Jefferson Scholars Foundation says schools outside the
--   United States cannot nominate for it, so it is not open to students applying from abroad).
-- 20 verified (3 with a corrected note).
-- Left unverified: ETSU Doctoral 0cb8fb42 and Masters ba75d1cc (ETSU pages give different amounts),
--   Indiana State dabc215b, 2779564c (only an old page found), K-State d2e68a0b, d8216a79, 7dba8af8, db94cc64
--   (search found nothing on the current page).
begin;

delete from public.scholarships where left(id::text, 8) = 'd3d5bc39';

update public.scholarships set verified = true where left(id::text, 8) in (
  '6b80c3da','da75e217','205a4a05','30da8109','fbe1f843','4b6e2f9e','eacc299d','97757618',
  'c276f0cf','d7e7a277','2130ab3a','d3f5c3a7','7fc2beb7','805d1f01','55461690','3637bdd3','27868e7f'
);

update public.scholarships set award_note = '$5,500 per year. Ferris pages say two years ($11,000) or three years ($16,500); check your offer.', verified = true where left(id::text, 8) = '1c2fc3ed';
update public.scholarships set award_note = '$1,000 per year ($500 per semester) for new on-campus students', verified = true where left(id::text, 8) = '9c364e15';
update public.scholarships set award_note = '$6,000 to $8,000 per year (international students get the out-of-state amounts), renewable', verified = true where left(id::text, 8) = 'e7acddc1';

commit;
select count(*) filter (where verified) as verified, count(*) as total from public.scholarships where country = 'United States';

-- ===== step267_verify_scholarships_batch40.sql =====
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

-- ===== step268_verify_scholarships_batch41.sql =====
-- step268: scholarship check, batch 41 (US offset 175 onward, part 1), 28 Nov 2026. NOT APPLIED.
-- Run after step267. Checked on 28 Nov 2026 with web search limited to each school's own website.
-- Rows are matched by the first 8 characters of their id (checked unique on 28 Nov).
-- 23 rows verified (3 with a corrected note).
-- Left unverified: Ohio University OUL Endowment for International Studies fab25899 (not found).
begin;

update public.scholarships set verified = true where left(id::text, 8) in (
  '53a60867','39f8d43e','ee1c522e','75b1adb3','1ab51889','2abeea9f','6cebfc86','af0fa0ba',
  '1fb851a7','07d5f650','f1f509e4','1da86445','039884f6','514eb122','27e56576','9ded3466',
  '06a3da0f','014a5563','74474f1b','049fd455'
);

update public.scholarships set award_note = 'US$8,000 grand prize, US$2,000 and US$1,000 runner-up awards. Current cycle closes December 31, 2026.', deadline = '2026-12-31', verified = true where left(id::text, 8) = '86fb2915';
update public.scholarships set award_note = 'Up to US$12,500 per 12-month study period, based on need. Women from outside the US and Canada, graduate study. Eligibility forms due December 15, 2026.', deadline = '2026-12-15', verified = true where left(id::text, 8) = 'ce41cdde';
update public.scholarships set award_note = 'Up to $3,000, first year only (one-time)', verified = true where left(id::text, 8) = '039703e3';

commit;
select count(*) filter (where verified) as verified, count(*) as total from public.scholarships where country = 'United States';

-- ===== step269_verify_scholarships_batch42.sql =====
-- step269: scholarship check, batch 42 (US offset 175 onward, part 2), 28 Nov 2026. NOT APPLIED.
-- Run after step268. Checked on 28 Nov 2026 with web search limited to each school's own website.
-- Rows are matched by the first 8 characters of their id (checked unique on 28 Nov).
-- 9 rows verified (5 with a corrected note), 1 duplicate deleted.
-- Deleted: f45e1a65, a second copy of the Rotary Peace Fellowship (Duke/UNC) row 77438e83.
-- Left unverified: MSU Maroon and White 43144ae1 (not found), Shepherd cef5bad7 and f32cb2a0 (amounts not shown).
begin;

delete from public.scholarships where left(id::text, 8) = 'f45e1a65';

update public.scholarships set verified = true where left(id::text, 8) in (
  'fa702055','ea0aeb13','054e62b3','6711a2ea'
);

update public.scholarships set award_note = 'Fully funded: tuition and fees, room and board, round-trip transportation, internship and field-study expenses. The 2028-29 application opens February 2027 and is due May 15.', deadline = '2027-05-15', verified = true where left(id::text, 8) = '77438e83';
update public.scholarships set award_note = 'Amount set by high school GPA or test scores; no separate application. Renewable up to four years.', verified = true where left(id::text, 8) = '9f7d64bb';
update public.scholarships set award_note = 'Worth about $107,000 over four years, including $12,000 enrichment funds. Submit the General Scholarship Application by December 1, 2026.', verified = true where left(id::text, 8) = '37d1f1c8';
update public.scholarships set award_note = 'About $3,996 per year (2026-27) off the full out-of-state tuition; keep a 2.5 GPA to renew', verified = true where left(id::text, 8) = '48e619ac';
update public.scholarships set award_note = 'Resident tuition rate, valued at about $8,838 per year; automatic in the first semester', verified = true where left(id::text, 8) = '7a37a5cd';

commit;
select count(*) filter (where verified) as verified, count(*) as total from public.scholarships where country = 'United States';

-- ===== step270_verify_scholarships_batch43.sql =====
-- step270: scholarship check, batch 43 (US offset 175 onward, part 3), 28 Nov 2026. NOT APPLIED.
-- Run after step269. Checked on 28 Nov 2026 with web search limited to each school's own website.
-- Rows are matched by the first 8 characters of their id (checked unique on 28 Nov).
-- 8 rows verified (4 with a corrected note).
-- Left unverified (amounts not shown in search): SVSU 892d4b21 and 4cf6927d, TAMUCC f188b746, 2e601f64, 8509bc5a, 9a9399a5, UAH 856d300e and 971f8b11.
begin;

update public.scholarships set verified = true where left(id::text, 8) in (
  '749a0918','688ca33e','8af9f7d1','e8cfcdeb'
);

update public.scholarships set award_note = 'Full tuition, mandatory fees, room and board for four years. Admission application due November 1; scholarship priority November 15, final December 1.', deadline = '2026-12-01', verified = true where left(id::text, 8) = 'af203f85';
update public.scholarships set award_note = 'Reduced tuition rate (1.2 times in-state instead of 2.5 times). Worth $10,676 per year for undergraduates and $8,993 for graduates in 2026-27. Automatic with admission.', verified = true where left(id::text, 8) = 'd54e524c';
update public.scholarships set award_note = 'Research assistantship for two years: full tuition waiver (up to 12 credits per semester) plus $8,370 stipend per year. Complete master''s application by January 15.', deadline = '2027-01-15', verified = true where left(id::text, 8) = 'aff8d009';
update public.scholarships set award_note = 'Up to 50% of tuition or more, automatic with application. Students with a B or higher on three A-Level exams get $2,000 per year.', verified = true where left(id::text, 8) = '550dfc95';

commit;
select count(*) filter (where verified) as verified, count(*) as total from public.scholarships where country = 'United States';

-- ===== step271_verify_scholarships_batch44.sql =====
-- step271: scholarship check, batch 44 (US offset 175 onward, part 4), 28 Nov 2026. NOT APPLIED.
-- Run after step270. Checked on 28 Nov 2026 with web search limited to each school's own website.
-- Rows are matched by the first 8 characters of their id (checked unique on 28 Nov).
-- 11 rows verified (5 with a corrected note).
begin;

update public.scholarships set verified = true where left(id::text, 8) in (
  '88c5dfc9','cf5fde0d','3c620e61','b54f4d60','d622f19a','fbf309a7'
);

update public.scholarships set award_note = 'Tuition, housing and meals for one year. Needs GPA 3.0 (undergraduate) or 3.5 (graduate). Applications close February 1.', deadline = '2027-02-01', verified = true where left(id::text, 8) = 'e3657c08';
update public.scholarships set award_note = 'Can cover tuition and room and board for four years (keep a 3.0 GPA). Invitation only, through the Honors College.', verified = true where left(id::text, 8) = '44d55c19';
update public.scholarships set award_note = 'Lowers 2026-27 yearly tuition and fees from $29,300 to $13,538. Automatic, no separate application.', verified = true where left(id::text, 8) = 'aa58db00';
update public.scholarships set award_note = 'Up to $10,000 per year for a 3.3 GPA or higher (one older UMass Boston page says up to $5,000). Not for partnership-program entrants.', verified = true where left(id::text, 8) = 'b87058e8';
update public.scholarships set award_note = 'Automatic. The admissions page says up to $10,000 per year with limited full-tuition awards; the international tuition page says up to $5,000. Check your offer letter.', verified = true where left(id::text, 8) = 'dda8068b';

commit;
select count(*) filter (where verified) as verified, count(*) as total from public.scholarships where country = 'United States';

-- ===== step272_verify_scholarships_batch45.sql =====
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

-- ===== step273_verify_scholarships_batch46.sql =====
-- step273: scholarship check, batch 46 (US offset 175 onward, part 6), 28 Nov 2026. NOT APPLIED.
-- Run after step272. Checked on 28 Nov 2026 with web search limited to each school's own website.
-- Rows are matched by the first 8 characters of their id (checked unique on 28 Nov).
-- 8 rows verified (3 with a corrected note). 1 note corrected but left unverified.
-- Left unverified: Toledo Shapiro bed38e8f (only an economics-major award found), UVA Wise e60e8710 (page is years old), UW-Platteville club award 4d9cd6dd (amount not found).
begin;

update public.scholarships set verified = true where left(id::text, 8) in (
  '25f82ed3','be10db4c','893121cf','ee6a6d70','89a260c7'
);

update public.scholarships set award_note = 'Renewable International Student Scholarship of $1,875 to $7,570 per year (full-time). Needs a 500 to 1,000 word essay.', verified = true where left(id::text, 8) = 'adc01d8e';
update public.scholarships set award_note = '$3,000, $4,000 or $5,000 per year by prior GPA; covers part of out-of-state tuition. Limited funds, decided at admission.', verified = true where left(id::text, 8) = 'e41594c7';
update public.scholarships set award_note = 'Up to $10,000 per year. Priority to future teachers. Priority deadline for new students July 1.', deadline = '2027-07-01', verified = true where left(id::text, 8) = '7036322a';
update public.scholarships set award_note = 'Minimum 3.2 GPA. Amount not listed, and the page found is several years old.' where left(id::text, 8) = 'e60e8710';

commit;
select count(*) filter (where verified) as verified, count(*) as total from public.scholarships where country = 'United States';

-- ===== step274_verify_scholarships_batch47.sql =====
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

-- ===== step275_verify_scholarships_batch48.sql =====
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

