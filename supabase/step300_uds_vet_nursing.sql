-- step300 (APPLIED by Claude at the owner's request, 8 Dec 2026). Result: 1 programme, 8 requirements.
-- Add BSc Veterinary Nursing to University for Development Studies (UDS)
-- Source: https://www.uds.edu.gh/admissions/undergraduate-admissions (checked 8 Dec 2026)
-- DVM is NOT added: UDS admissions page does not list it.

with s as (
  select id from schools where id = '5bf25143-718c-4c6c-8bea-1c64f32069ea'  -- University for Development Studies
), p as (
  insert into programs (school_id, name, level, field, duration_years, mode, group_name, verified, demo, campus)
  select s.id, 'BSc Veterinary Nursing', 'Undergraduate', 'Health', 4, 'Regular', 'BSc Veterinary Nursing', true, false, 'Nyankpala'
  from s
  where not exists (
    select 1 from programs x where x.school_id = s.id and x.name = 'BSc Veterinary Nursing'
  )
  returning id
)
insert into program_requirements (program_id, subject, min_grade, is_core, any_of_group, any_of_need)
select p.id, r.subject, 'C6', r.is_core, r.grp, r.need
from p, (values
  ('English Language',     true,  null::smallint, 1::smallint),
  ('Core Mathematics',     true,  null, 1),
  ('Integrated Science',   true,  null, 1),
  ('Chemistry',            false, 1, 3),
  ('Physics',              false, 1, 3),
  ('Biology',              false, 1, 3),
  ('Elective Mathematics', false, 1, 3),
  ('General Agriculture',  false, 1, 3)
) as r(subject, is_core, grp, need);
