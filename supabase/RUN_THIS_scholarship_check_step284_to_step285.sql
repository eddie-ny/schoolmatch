-- ONE FILE TO RUN: scholarships outside the US, step284 and step285 joined, 29 Nov 2026.
-- Run this AFTER RUN_THIS_scholarship_check_step283_final.sql. Each part has its own begin/commit.

-- ===== step284_verify_scholarships_nonus_part1.sql =====
-- step284: scholarship check, rows outside the US, part 1 (Ghana, China, Japan, UK, Australia), 29 Nov 2026. NOT APPLIED.
-- Run after step283. Each funder's own website was checked on 29 Nov 2026.
-- Each note says only what that official page says. Rows are matched by the first 8 characters of their id.
-- Deleted (page says not for international students, or the award has been replaced or is no longer offered):
--   ALN Fund 4abfc322 (ran 2010 to 2014), Liverpool Hope Futures/Ambition/Excellence 78363f73 1461fdc0 a49e8f66 (not on the 2027/28 list),
--   Northampton UON International 9255a0e8 (page now EU only), Bradford VC Ghana 24095a42 (replaced by Global Scholar Award),
--   Essex Africa PG 488182a5 (replaced by Global Talent Masters), Adelaide Leahurst d9720ada 9f233e6b (domestic only),
--   ANU Dean's Science ac78e95b (not currently offered), QUT Real World eddcc77a (replaced), SCU Preparing for Success 64b70b8a (for Australian residents).
-- Left unverified: Camfed f58b1618, Adelaide f90d96d2 e277f979, SCU 58d0d15e, Sydney 78445d11 2120b7b4 6eb26e52 1baaacc0, WSU 3cd7d79d.
begin;

delete from public.scholarships where left(id::text, 8) in (
  '4abfc322','78363f73','1461fdc0','a49e8f66','9255a0e8','24095a42','488182a5',
  'd9720ada','9f233e6b','ac78e95b','eddcc77a','64b70b8a'
);

-- Notes already match the official page.
update public.scholarships set verified = true where left(id::text, 8) in (
  '0daa8913','71cd4673',
  '3142bfa6','3d521ac5','af82c3d3','47ebdb22','47c2228f','1cb51fd4','344beced','fc0b1433',
  'bad6b7a0','2b8ade3f','98a569a0','757a2844','5c7b738f','4bdfbabd','1b6fde60','0fc7c366','df909552','b4725f63',
  'f83e2b75','99790991','556dff75','0d001531','1707e5b3','ba78189c','98808ad2','c651bede','cf56112f',
  '3ccf08fa','f6fb5d4c','b5bd4a8e'
);
update public.scholarships set deadline = '2027-07-01' where left(id::text, 8) = '16caef51';
update public.scholarships set verified = true where left(id::text, 8) = '16caef51';

-- Ghana
update public.scholarships set award_note = 'DAAD In-Country/In-Region scholarships for development-related Master''s or PhD study at selected institutions in Sub-Saharan Africa, for people planning a teaching or research career at an African university. 2027 calls include WACCI at the University of Ghana.', verified = true where left(id::text, 8) = '154a0bef';
update public.scholarships set award_note = 'COCOBOD says its Tertiary Education Scholarship Scheme for children of cocoa farmers starts in the 2026/27 academic year. COCOBOD''s pages do not give the amount or how to apply yet.', verified = true where left(id::text, 8) = '524dc504';
update public.scholarships set award_note = 'For Ghanaian citizens at accredited public and private tertiary institutions in Ghana. The 2026/27 portal was open 10 April to 15 May 2026 at apply.scholarships.gov.gh.', verified = true where left(id::text, 8) = '812c4b92';
update public.scholarships set award_note = 'For brilliant but needy students from the Tarkwa and Damang mine host communities. Gold Fields says it covers tuition, accommodation and other expenses approved by the university.', verified = true where left(id::text, 8) = '126bf9d3';
update public.scholarships set award_note = 'Covers academic fees for Ghanaian first-year students admitted to public tertiary institutions. Bridge financing pays the fee deposit while the claim is processed. Register on the No-Fees-Stress portal.', verified = true where left(id::text, 8) = '0b993bd4';
update public.scholarships set award_note = 'One-year bursary for regular Ghanaian students who are brilliant but needy. Continuing students need a CWA of 67+; first-years an aggregate of 9 or better. Final-year, fee-paying and parallel students cannot apply. The 2026/27 call closed 17 April 2026.', verified = true where left(id::text, 8) = '355ec91d';
update public.scholarships set award_note = 'UG Sponsorship and the SRC Yi Bi Boa Scholarship support University of Ghana undergraduates in financial need. Yi Bi Boa needs a CGPA of 1.5+ for continuing students. Apply at apply.ug.edu.gh/finaid; the 2026/27 call opened 30 June 2026.', verified = true where left(id::text, 8) = '0261dbc6';

-- United Kingdom
update public.scholarships set award_note = '£2,500 fee reduction for a student entering the first year of a full-time BA (Hons). Competitive, by application.', verified = true where left(id::text, 8) = '4e259aaa';
update public.scholarships set award_note = '£10,000 for undergraduate or postgraduate taught study (10 awards for September 2027). Needs an offer first. Deadline for September 2027 entry: 28 May 2027.', deadline = '2027-05-28', verified = true where left(id::text, 8) = 'e471abc7';
update public.scholarships set award_note = 'Deans Scholarship: £6,000 per year (undergraduate, AAB or above) or £6,000 (postgraduate taught, 2:1). International Scholarship: at least £4,000 per year (undergraduate) or £6,000 (postgraduate taught). No separate application.', verified = true where left(id::text, 8) = '62476dcc';
update public.scholarships set award_note = 'FCDO-funded taught Master''s scholarships for people from eligible low and middle income Commonwealth countries who could not otherwise afford UK study. Applications for 2027/28 closed on 20 October 2026.', verified = true where left(id::text, 8) = '6de44d40';
update public.scholarships set award_note = '£10,000 for a one-year taught master''s (not MBA or MSc by Research), one award each for France, Ghana, Indonesia and Spain. The page is for 2026 entry.', verified = true where left(id::text, 8) = 'f68c6dc9';
update public.scholarships set award_note = 'Guaranteed £2,000 tuition fee waiver on Masters courses (not PGCE or iPGCE) for applicants from listed countries including Ghana. The page shows 2025/26.', verified = true where left(id::text, 8) = '025f9846';
update public.scholarships set award_note = '2 scholarships of £10,000 each for Ghanaian and Indonesian students on full-time postgraduate taught courses. Needs a 1st or 2:1 and an offer.', verified = true where left(id::text, 8) = 'cda88c5c';
update public.scholarships set award_note = '£3,000 fee discount for full-time postgraduate taught students domiciled in Ghana at the Newcastle campus. Applied automatically. The page is for September 2025 or January 2026 entry.', verified = true where left(id::text, 8) = '69b47bd2';
update public.scholarships set award_note = 'QMUL''s page is from the 2018 cycle. It says Commonwealth Scholarships usually cover full overseas tuition, living costs and airfares. Check current Commonwealth Master''s and Shared Scholarship dates with the Commonwealth Scholarship Commission.', verified = true where left(id::text, 8) = 'd605fcf0';
update public.scholarships set award_note = 'Amount depends on the fee rate. Awarded automatically on enrolment to new full-time postgraduate taught students living in listed Sub-Saharan countries including Ghana. Queen''s Business School programmes are excluded.', verified = true where left(id::text, 8) = '996c69f5';
update public.scholarships set award_note = '£4,000 first-year tuition reduction for students living in Ghana, for self-funded full-time Masters starting September 2027 or January 2028. Awarded automatically.', verified = true where left(id::text, 8) = '10006bc7';
update public.scholarships set award_note = 'Up to ten St Andrews partner awards for one year of full-time Masters study, for applicants from eight listed African countries. Chevening usually covers tuition, travel, visa costs and a monthly stipend. The page is for 2026 entry (deadline was 7 October 2025).', verified = true where left(id::text, 8) = 'b33129d0';
update public.scholarships set award_note = '£1,500 on top of the £2,000 International Scholarship (£3,500 total), or £2,200 (£4,200 total) for some arts, humanities and social sciences courses. First-year undergraduate only, automatic. The page is for January 2026 entry.', verified = true where left(id::text, 8) = 'c58269f9';
update public.scholarships set award_note = '£2,500 tuition fee discount for master''s students from listed countries including Ghana. The page is for January 2026 starts.', verified = true where left(id::text, 8) = 'bb8c46de';
update public.scholarships set award_note = '£2,500 for international fee-paying students from listed regions including Africa. Not for HND or Foundation Degree students. The page covers the February 2025 to February 2026 intakes.', verified = true where left(id::text, 8) = 'df3da4da';
update public.scholarships set award_note = '£1,000, £1,500 or £2,000 per year of study depending on entry grades. The page is for 2024/25 entry.', verified = true where left(id::text, 8) = '4b1526d7';
update public.scholarships set award_note = '£1,000, £1,500 or £2,000 for the first year only, depending on undergraduate result. The page is for 2024/25 entry.', verified = true where left(id::text, 8) = 'ead5ee08';

-- Australia
update public.scholarships set award_note = 'Credit of up to A$7,496 towards undergraduate or postgraduate tuition after completing a Curtin English pathway course (2026 commencement). Curtin''s scholarships page shows up to A$7,758.', verified = true where left(id::text, 8) = '5c7bcf88';
update public.scholarships set award_note = 'Federation''s page lists a Merit Scholarship worth a 25% tuition fee discount, assessed automatically. It does not give eligibility or deadlines.', verified = true where left(id::text, 8) = '8cf35fea';
update public.scholarships set award_note = 'A$3,000 for the first trimester for Griffith College diploma graduates moving into a Griffith undergraduate degree (Trimester 3 2026 or 2027 starts).', verified = true where left(id::text, 8) = '186e445f';
update public.scholarships set award_note = 'Griffith College''s Travel Boost offer includes an A$2,000 scholarship towards Griffith College tuition (not for Diploma of Health Care or Masters Qualifying Program).', verified = true where left(id::text, 8) = '1a8f07b4';
update public.scholarships set award_note = 'For current Holmesglen international students in VET or higher education who face unexpected financial hardship. Credited to tuition for further study. The page does not state the amount.', verified = true where left(id::text, 8) = '9eef64af';
update public.scholarships set award_note = 'Macquarie University College Scholarship: up to A$5,000 once off, applied to college tuition. Limited places.', verified = true where left(id::text, 8) in ('8e43a58a','780649aa');
update public.scholarships set award_note = 'Stipend of A$38,310 a year from 1 January 2027 (A$37,010 in 2026), for up to 3.5 years (PhD) or 1.75 years (MPhil). International recipients can get a tuition fee scholarship.', verified = true where left(id::text, 8) = '7ab70e0b';
update public.scholarships set award_note = 'A$5,000 one-off towards future tuition for high-achieving Fast Track international students. Closes 28 January 2027 (Semester 1) and 14 July 2027 (Semester 2).', deadline = '2027-01-28', verified = true where left(id::text, 8) = '3eba8aa7';
update public.scholarships set award_note = 'A$5,000 one-off towards future tuition for international students in the College of Design and Social Context. 68 places for Semester 2 and 3 2026.', verified = true where left(id::text, 8) = '09899914';
update public.scholarships set award_note = 'A$2,000 one-off payment towards living costs for international students at RMIT (sponsored by Medibank). Applications reopen in 2027.', verified = true where left(id::text, 8) = 'd7ee1129';
update public.scholarships set award_note = 'A$8,000 a year for students from Africa and the Middle East.', verified = true where left(id::text, 8) in ('5356fb17','da10f36c','f5f0afb7');
update public.scholarships set award_note = '10% reduction in tuition fees per semester for the whole program, for future international undergraduate and postgraduate coursework students.', verified = true where left(id::text, 8) = '3a2bf091';
update public.scholarships set award_note = 'For full-time on-campus international students starting at the Armidale campus in 2026 (not couples or students with family). The page does not state the amount.', verified = true where left(id::text, 8) = '038aeee3';
update public.scholarships set award_note = '20% off tuition fees for the standard course duration, for students moving from UTS College.', verified = true where left(id::text, 8) = '379ed65e';
update public.scholarships set award_note = '10% off tuition for UTS graduates on eligible courses, applied automatically. The page does not say whether international students are excluded; UTS courses taught offshore are.', verified = true where left(id::text, 8) = 'c148c4f5';
update public.scholarships set award_note = 'Adelaide calls this the Family Scholarship: 10% off international tuition for students with family who study or studied at Adelaide. The page shows 2025.', verified = true where left(id::text, 8) = 'a8c9a2c7';

commit;
select count(*) filter (where verified) as verified, count(*) as total from public.scholarships;

-- ===== step285_verify_scholarships_canada.sql =====
-- step285: scholarship check, Canada, 29 Nov 2026. NOT APPLIED.
-- Run after step284. Each school's own website was checked on 29 Nov 2026.
-- Each note says only what that official page says. Rows are matched by the first 8 characters of their id.
-- Deleted: St. Thomas tuition/residence waiver pilot acf993c0 (two-year pilot from 2022-23 for students from conflict countries).
-- Left unverified: StFX b8b9fcc7 72939a58 (US/International section not readable), Laurier High Achiever 42bbd654 (not on the current page).
begin;

delete from public.scholarships where left(id::text, 8) = 'acf993c0';

-- Notes already match the official page.
update public.scholarships set verified = true where left(id::text, 8) in (
  '4a419afa','763cfeea','b5a6aae6','83e57472',
  'c365a112','e41bf71e','27ced553','3b82d8e9',
  '0a7a3927','bda25d1c','c25fbf81','36d3ac81','c66a217d','80139e1b',
  'a463b12b','6c99dbd7','8aa9f941','74bc97a1','c1843cb4','fcef9480','31b6cf39','7db29b1f','f164f2b1','8f65389d',
  'af881d4f','8df6bad6','129e21db','849f78c9','c447d48c',
  'd618e849','3669ea13','cfaaf636','dc3a14f7','3562bb1a','fb4dba58','7cba4e1c',
  'e6e35e77','3a666876','f08e854e','599c0828',
  '3083f1e9','b80f7b04','04be5c7d','805989a0','3c30bef9','a4d7cac8','9db87a65','81d12cfa','cb9aabbd',
  '57e696b6','8d940e80','6ea22b98','dbf5c910','fb7fed91','02b751ad',
  'a8999bb5','0c8b7020','d553306f','9bbc22b5','2731a95f','8652e8a4','b543dccc','faaa2621','148d0073',
  'caf53f4e','33307afa','8576c226','652d6201'
);

-- Concordia: international students eligible, apply by December 3.
update public.scholarships set deadline = '2026-12-03', verified = true where left(id::text, 8) in ('92e73ce4','a6733f19','4e31af4a','31c6e42e','c54646fe','e281601f');

-- Notes rewritten to what the official page says.
update public.scholarships set award_note = 'For international students who completed Grade 12 at a Canadian high school. The page does not state the amount.', verified = true where left(id::text, 8) = '8d4edc86';
update public.scholarships set award_note = '$5,000 for an entering first-year student, based on potential, financial need and achievement. Essay required (500 words); interview possible. Deadline March 1.', verified = true where left(id::text, 8) = '5653680b';
update public.scholarships set award_note = 'Amounts vary; some are renewable for up to four years (for example Spicer-Hennessey, over $40,000). Needs an 80% admission average and unmet financial need. Deadline March 1.', verified = true where left(id::text, 8) = '5a5377f2';
update public.scholarships set award_note = 'Bishop''s lists competitive entrance scholarships such as the Michael Goldbloom Excellence Scholarship ($17,000 a year for high school students, renewable). The page does not say whether international students can apply. Deadline March 31 for Fall 2027.', verified = true where left(id::text, 8) = '9b4e86dd';
update public.scholarships set award_note = 'Amount to be determined; may be shared. For citizens of Commonwealth countries other than Canada who have completed one full year at Brandon with a 3.0 CGPA. The page shows a June 1, 2026 deadline.', verified = true where left(id::text, 8) = '1b22848c';
update public.scholarships set award_note = 'Amount to be determined. Need-based, for continuing non-sponsored international students with at least 18 credit hours at Brandon. The page shows a June 1, 2026 deadline.', verified = true where left(id::text, 8) = 'cb7a1331';
update public.scholarships set award_note = '$8,000 total ($2,000 a year) for incoming secondary school students with strong grades, leadership and community involvement. The page does not say whether international students can apply.', verified = true where left(id::text, 8) = 'c1d989a8';
update public.scholarships set award_note = 'Up to $8,000, renewable with a 75% average, for entering Goodman School of Business students. The page does not say whether international students can apply. Applications close April 15.', verified = true where left(id::text, 8) = '7e20c157';
update public.scholarships set award_note = 'Concordia''s page does not list entrance scholarship amounts or say whether international students qualify. Higher value awards are paid in two instalments.', verified = true where left(id::text, 8) = '036d1089';
update public.scholarships set award_note = 'Up to $5,000 each for students entering these programs from high school. Apply through the Faculty of Computer Science by March 1. The page does not say whether international students can apply.', verified = true where left(id::text, 8) = '38ea2e8c';
update public.scholarships set award_note = 'Awards from about $1,000 to $80,000, one-time or renewable for up to 4 years. Domestic and international students applying from high school are eligible. Deadline February 15, 2027.', verified = true where left(id::text, 8) = 'dc4fac5f';
update public.scholarships set award_note = 'Variable value for full-time B.A.A. students. No application; a jury selects recipients. Applicants from outside Quebec are assessed case by case.', verified = true where left(id::text, 8) = 'd53c8f4a';
update public.scholarships set award_note = 'MacEwan offers an International Chancellor''s Scholarship Series (Chancellor''s, President''s, Provost''s, Dean''s tiers) by admission average. Apply to a degree program by the scholarship deadline. Values are not stated on the pages found.', verified = true where left(id::text, 8) = 'c2cbdff6';
update public.scholarships set award_note = '$5,000, non-renewable, 5 awards for incoming international students with strong academics, community involvement and/or financial need. Considered automatically if you apply by March 1.', verified = true where left(id::text, 8) = '70130caa';
update public.scholarships set award_note = 'International students are eligible for MRU entrance and in-course scholarships unless an award says otherwise. Apply for admission by February 1 and for awards November 1 to March 1.', verified = true where left(id::text, 8) = 'de6fed49';
update public.scholarships set award_note = 'Amount not stated. Needs a high scholarship average, school or community contribution, essay, references and résumé. Deadline February 15. The page does not say whether international students can apply.', verified = true where left(id::text, 8) = '77baf715';
update public.scholarships set award_note = 'Amount not stated. For an entering student with a record of volunteering (résumé required). Deadline March 1. The page does not say whether international students can apply.', verified = true where left(id::text, 8) = 'c9ac5a57';
update public.scholarships set award_note = 'Amounts not stated. High school applicants with 80%+ who apply before March 1 are considered automatically. The page does not say whether international students can apply.', verified = true where left(id::text, 8) = 'a1f7fb5b';
update public.scholarships set award_note = 'The page does not say whether international students can apply. Saint Mary''s lists no amounts; deadline February 15 for September entry. Tuition-reduction program applicants (NSISP, CAIS) are excluded.', verified = true where left(id::text, 8) in ('0595ea1d','556064cf');
update public.scholarships set award_note = 'Open to high school students in Canada, with preference for Canadian citizens and permanent residents. Amount not stated. Deadline March 1.', verified = true where left(id::text, 8) = '75721e17';
update public.scholarships set award_note = '$5,000, $7,000 or $12,000 over 4 years depending on average (85% and up), renewable. Open to all students; no separate application.', verified = true where left(id::text, 8) = '25196b77';
update public.scholarships set award_note = 'One of four UBC International Scholars Program awards for high-achieving students with financial need. Amount set by need; apply to UBC by December 1.', deadline = '2026-12-01', verified = true where left(id::text, 8) in ('0a4dffca','f48caf79','ff63768f','8dbff0ee');
update public.scholarships set award_note = 'Merit entrance award; amount not stated. International students who apply by January 15 are considered automatically.', verified = true where left(id::text, 8) in ('d304129b','69b8ab09');
update public.scholarships set award_note = 'For international students enrolled full-time at a Canadian secondary school with 86%+: $750, $1,500 or $3,000 in year one, renewable by CGPA (2027-28 admission).', verified = true where left(id::text, 8) = '27dbce73';
update public.scholarships set award_note = 'Sherbrooke lists a $2,000 admission scholarship (bachelor''s programs only) and $5,000 to $7,500 faculty excellence scholarships for international students. The École de gestion offers up to $2,000 at admission for some master''s programs.', verified = true where left(id::text, 8) = '5c67d081';
update public.scholarships set award_note = 'Exemption from the extra international tuition, for a limited number of students from countries with an agreement with Quebec, for the normal length of the program.', verified = true where left(id::text, 8) = '957545af';
update public.scholarships set award_note = 'The Fondation de l''UQAM gives more than $2 million a year in about 850 scholarships at all levels; some are for international students.', verified = true where left(id::text, 8) = 'a32b5698';
update public.scholarships set award_note = 'Lets a limited number of international students from countries with an agreement with Quebec pay Quebec tuition. For 2026-27 UQO has 67 exemptions, and since summer 2026 only for master''s and doctoral students.', verified = true where left(id::text, 8) = '88b366ec';
update public.scholarships set award_note = 'Quebec offers a limited number of exemption scholarships so some international students pay Quebec tuition; categories are set by the Ministry. All international PhD students at Laval get the exemption.', verified = true where left(id::text, 8) = '276674f0';
update public.scholarships set award_note = 'Laval lists admission and exemption scholarships for international students in its scholarship directory (repertoire.bbaf.ulaval.ca). Amounts vary by award.', verified = true where left(id::text, 8) = 'ab18383f';
update public.scholarships set award_note = 'Excellence and perseverance scholarships for students in certificate to master''s programs. The page does not state amounts or international eligibility.', verified = true where left(id::text, 8) in ('6906d42f','6be3a553');
update public.scholarships set award_note = 'For continuing international students with at least 24 credit hours at Manitoba and a 3.5 sessional GPA. Amount not stated; given until funds run out.', verified = true where left(id::text, 8) = 'c2f8cad3';
update public.scholarships set award_note = 'uOttawa now calls this the International English Academic Excellence Scholarship: $10,000 ($5,000 per term), not renewable, combinable with the Admission Scholarship.', verified = true where left(id::text, 8) = 'cabf0081';
update public.scholarships set award_note = 'uOttawa now calls this the International English Admission Scholarship: $7,500 per term ($60,000 over four years), renewable up to 12 instalments, for students admitted from Winter 2026 to English programs.', verified = true where left(id::text, 8) = '0dd79ff6';
update public.scholarships set award_note = 'Tier 2: about $45,000 ($11,250 a year for 4 years) in campus housing. Regina says Tier 2 is suspended until further notice.', verified = true where left(id::text, 8) = 'e45b45d0';
update public.scholarships set award_note = 'Amount not stated. Admitted international secondary school applicants are considered automatically; a committee selects recipients.', verified = true where left(id::text, 8) in ('0a7c6ba0','eb4ccc5d');
update public.scholarships set award_note = 'Amount shown in the Join U of T portal; first year only, not renewable.', verified = true where left(id::text, 8) = 'cc67febc';

commit;
select count(*) filter (where verified) as verified, count(*) as total from public.scholarships;

