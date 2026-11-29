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
