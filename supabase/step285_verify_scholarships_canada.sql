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
