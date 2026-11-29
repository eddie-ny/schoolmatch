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
