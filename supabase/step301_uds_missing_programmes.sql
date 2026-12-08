-- step301 (APPLIED by Claude at the owner's request, 8 Dec 2026). Result: 34 programmes, 80 requirements, 8 cut-offs.
-- UDS: add programmes listed in the official UDS Undergraduate Programmes 2025/2026 PDF
-- that were missing from the database.
-- Source: https://uds.edu.gh/logmein/uploads/documents/Undergraduate_Programmes-2025-2026-Academic-Year.pdf
-- Audit date: 8 Dec 2026. verified = false (read through a text extract of the PDF; confirm with the school).
-- Skips any programme that already exists at UDS with the same name and mode.
-- Not included: Institute for Distance and Continuing Learning (distance) programmes.

with uds as (
  select '5bf25143-718c-4c6c-8bea-1c64f32069ea'::uuid as id
),
src(name, level, field, duration_years, mode, campus, entry_qualification, entry_note) as (values
  -- WASSCE entry, degrees
  ('BSc Economics',                              'Undergraduate','Social Sciences', 4::numeric, 'Regular','Nyankpala', null, 'Three core and three elective credits (C6 or better); electives not specified.'),
  ('BA Journalism Studies',                      'Undergraduate','Arts',            4, 'Regular','Nyankpala', null, 'Credits (C5 or better); electives such as Literature in English, Economics, Government or Geography.'),
  ('BA French',                                  'Undergraduate','Arts',            4, 'Regular','Nyankpala', null, 'Same entry rules as BA Journalism Studies in the UDS document.'),
  ('BSc Microbiology',                           'Undergraduate','Science',         4, 'Regular','Nyankpala', null, null),
  ('BA Political Science',                       'Undergraduate','Social Sciences', 4, 'Regular','Nyankpala', null, 'Three relevant electives. Sportsmen and women may be considered with C6 to D grades.'),
  ('BA Sociology',                               'Undergraduate','Social Sciences', 4, 'Regular','Nyankpala', null, 'Three core and three elective credits; the UDS document does not state the third core subject clearly.'),
  ('BA History',                                 'Undergraduate','Social Sciences', 4, 'Regular','Nyankpala', null, 'Three core subjects including English and Mathematics, plus three relevant electives.'),
  ('BSc Geological Engineering',                 'Undergraduate','Engineering',  null, 'Regular','Nyankpala', null, null),
  ('BSc Mechanical and Industrial Engineering',  'Undergraduate','Engineering',  null, 'Regular','Nyankpala', null, null),
  ('BSc Agricultural Engineering',               'Undergraduate','Engineering',  null, 'Regular','Nyankpala', null, null),
  ('BSc Environmental Engineering',              'Undergraduate','Engineering',  null, 'Regular','Nyankpala', null, null),
  -- WASSCE entry, diplomas
  ('Diploma in ICT Education',                   'Diploma','Education',   2, 'Regular', null,        null, 'At least three core credits including English and Mathematics, and two electives including Elective Mathematics.'),
  ('Diploma in Agriculture Technology',          'Diploma','Agriculture', null, 'Regular','Nyankpala', null, 'Credits in English and Mathematics plus any three other subjects. Applicants without both may take the Access programme first.'),
  ('Diploma in Family and Consumer Sciences',    'Diploma','Agriculture', null, 'Regular','Nyankpala', null, 'Credits in English and Mathematics plus any three other subjects. Applicants without both may take the Access programme first.'),
  ('Diploma in Agricultural Education',          'Diploma','Education',   null, 'Regular','Nyankpala', null, 'Credits in English and Mathematics plus any three other subjects. Applicants without both may take the Access programme first.'),
  ('Diploma in Agribusiness',                    'Diploma','Agriculture', null, 'Regular','Nyankpala', null, 'Credits in English and Mathematics plus any three other subjects. Applicants without both may take the Access programme first.'),
  ('Diploma in Food Science and Technology',     'Diploma','Agriculture', null, 'Regular','Nyankpala', null, 'Credits in English and Mathematics plus any three other subjects. Applicants without both may take the Access programme first.'),
  ('Diploma in Natural Resources Management',    'Diploma','Agriculture', 2, 'Regular','Nyankpala', null, 'Three elective credits in the area of specialisation; English and Mathematics at D7 or better.'),
  ('Diploma in Social Change Communication',     'Diploma','Arts',        null, 'Regular','Nyankpala', null, 'Credits (C5 or better); electives such as Literature in English, Economics, Government or Geography.'),
  ('Diploma in Aquaculture and Fisheries Science','Diploma','Science',    2, 'Regular','Nyankpala', null, 'English and Mathematics at D7 or better, plus three elective credits; check the elective list with the school.'),
  ('Diploma in Business Administration',         'Diploma','Business',    null, 'Regular','City Campus', null, 'Passes (E8 or better) in all core subjects and any two electives.'),
  -- Entry from a prior qualification
  ('Graduate Entry Medical Programme (GEMP)',    'Undergraduate','Health', 4.5, 'Regular', null, 'First degree (Second Class Lower or better) in a listed science course', 'Also needs WASSCE credits in three core and three science electives including Biology and Chemistry. Four-week access course, written exam and interview.'),
  ('BSc Physician Assistant Anaesthesia',        'Undergraduate','Health', 2, 'Regular', null, 'Diploma or degree in nursing, nurse anaesthesia or midwifery, with post-registration experience', 'Enters at Level 300. No straight WASSCE entry. Interview.'),
  ('BSc Paediatric Nursing',                     'Undergraduate','Health', 2, 'Regular', null, 'Registered General Nurse or Midwife (Diploma)', 'Good standing with N&MC, at least two years of work experience. Enters at Level 300.'),
  ('BSc Nurse Practitioner',                     'Undergraduate','Health', 3, 'Regular', null, 'Registered General, Mental Health or Community Health Nurse', 'Good standing with N&MC, at least two years of experience. Enters at Level 200.'),
  ('BSc Nursing (Top-up)',                       'Undergraduate','Health', 2, 'Regular', null, 'Registered General Nurse (Diploma)', 'Good standing with N&MC, at least three years post-registration. Enters at Level 300.'),
  ('BSc Midwifery (Top-up)',                     'Undergraduate','Health', 2, 'Regular', null, 'Diploma in Midwifery', 'Must also be a Registered General Nurse; at least three years post-registration. Enters at Level 300.'),
  ('BSc Midwifery (Mature)',                     'Undergraduate','Health', 3, 'Regular', null, 'RGN, SRN or Registered Midwife with a post-basic certificate', 'At least three years post-registration. Enters at Level 200.'),
  ('BSc Public Health Nursing (Top-up)',         'Undergraduate','Health', 2, 'Regular', null, 'Diploma in Community Health Nursing or Public Health Nursing', 'RGN, RM, RCPN, RMN and Paediatric nurses also listed; 2 to 3 years of work experience. Enters at Level 300.'),
  ('Doctor of Medical Laboratory Sciences (4-year Top-up)', 'Undergraduate','Health', 4, 'Fee-paying', null, 'Good first degree in an allied science, MLT Diploma, or HND in Science Laboratory Technology', 'Second Class Upper or better. Assessment exam and interview. Weekend option.'),
  ('Doctor of Medical Laboratory Sciences (2-year Top-up)', 'Undergraduate','Health', 2, 'Fee-paying', null, 'Bachelor of Medical Laboratory Science', 'Second Class Upper or better. Enters Year 5 after an assessment exam and interview. Weekend option.'),
  ('Post-Diploma in Basic Education',            'Undergraduate','Education', 3, 'Sandwich', null, 'Diploma in Basic Education', 'Diploma in Basic or Early Childhood Education with CGPA 2.5 or above. Three July to August sessions.'),
  ('Post-Diploma in Early Childhood Care and Education', 'Undergraduate','Education', 3, 'Sandwich', null, 'Diploma in Early Childhood Education', 'Diploma in Basic or Early Childhood Education with CGPA 2.5 or above. Three July to August sessions.'),
  ('LLB Law (3-year, post first degree)',        'Undergraduate','Law', 3, 'Regular', null, 'First degree, Second Class Lower or better', 'Evening programme, 4 pm to 8 pm daily. Also needs WASSCE credits in three core and three elective subjects.')
),
ins as (
  insert into programs (school_id, name, level, field, duration_years, mode, campus, group_name, entry_qualification, entry_note, internal_note, verified, demo)
  select uds.id, s.name, s.level, s.field, s.duration_years, s.mode, s.campus, s.name, s.entry_qualification, s.entry_note,
         'From UDS Undergraduate Programmes 2025/2026 PDF (audit 8 Dec 2026).', false, false
  from src s, uds
  where not exists (select 1 from programs x where x.school_id = uds.id and x.name = s.name and x.mode = s.mode)
  returning id, name
),
req(name, subject, min_grade, is_core, grp, need) as (values
  -- core sets
  ('BSc Economics','English Language','C6',true,null::smallint,1::smallint),('BSc Economics','Core Mathematics','C6',true,null,1),('BSc Economics','Integrated Science','C6',true,null,1),
  ('BA Journalism Studies','English Language','C5',true,null,1),('BA Journalism Studies','Core Mathematics','C5',true,null,1),('BA Journalism Studies','Integrated Science','C5',true,null,1),
  ('BA French','English Language','C5',true,null,1),('BA French','Core Mathematics','C5',true,null,1),('BA French','Integrated Science','C5',true,null,1),
  ('BSc Microbiology','English Language','C6',true,null,1),('BSc Microbiology','Core Mathematics','C6',true,null,1),('BSc Microbiology','Integrated Science','C6',true,null,1),
  ('BSc Microbiology','Biology','C6',false,null,1),('BSc Microbiology','Chemistry','C6',false,null,1),
  ('BSc Microbiology','Physics','C6',false,1,1),('BSc Microbiology','Elective Mathematics','C6',false,1,1),
  ('BA Political Science','English Language','C6',true,null,1),('BA Political Science','Core Mathematics','C6',true,null,1),('BA Political Science','Integrated Science','C6',true,null,1),
  ('BA Sociology','English Language','C6',true,null,1),('BA Sociology','Core Mathematics','C6',true,null,1),
  ('BA History','English Language','C6',true,null,1),('BA History','Core Mathematics','C6',true,null,1),
  ('BSc Geological Engineering','English Language','C6',true,null,1),('BSc Geological Engineering','Core Mathematics','C6',true,null,1),('BSc Geological Engineering','Integrated Science','C6',true,null,1),
  ('BSc Geological Engineering','Elective Mathematics','C6',false,null,1),
  ('BSc Geological Engineering','Physics','C6',false,1,2),('BSc Geological Engineering','Chemistry','C6',false,1,2),('BSc Geological Engineering','Geography','C6',false,1,2),('BSc Geological Engineering','Applied Electricity','C6',false,1,2),
  ('BSc Mechanical and Industrial Engineering','English Language','C6',true,null,1),('BSc Mechanical and Industrial Engineering','Core Mathematics','C6',true,null,1),('BSc Mechanical and Industrial Engineering','Integrated Science','C6',true,null,1),
  ('BSc Mechanical and Industrial Engineering','Chemistry','C6',false,1,3),('BSc Mechanical and Industrial Engineering','Elective Mathematics','C6',false,1,3),('BSc Mechanical and Industrial Engineering','Physics','C6',false,1,3),
  ('BSc Mechanical and Industrial Engineering','Technical Drawing','C6',false,1,3),('BSc Mechanical and Industrial Engineering','Auto Mechanics','C6',false,1,3),('BSc Mechanical and Industrial Engineering','Metalwork','C6',false,1,3),
  ('BSc Agricultural Engineering','English Language','C6',true,null,1),('BSc Agricultural Engineering','Core Mathematics','C6',true,null,1),('BSc Agricultural Engineering','Integrated Science','C6',true,null,1),
  ('BSc Agricultural Engineering','Chemistry','C6',false,1,3),('BSc Agricultural Engineering','Elective Mathematics','C6',false,1,3),('BSc Agricultural Engineering','Physics','C6',false,1,3),
  ('BSc Agricultural Engineering','Technical Drawing','C6',false,1,3),('BSc Agricultural Engineering','Auto Mechanics','C6',false,1,3),('BSc Agricultural Engineering','Metalwork','C6',false,1,3),
  ('BSc Environmental Engineering','English Language','C6',true,null,1),('BSc Environmental Engineering','Core Mathematics','C6',true,null,1),('BSc Environmental Engineering','Integrated Science','C6',true,null,1),
  ('BSc Environmental Engineering','Biology','C6',false,1,3),('BSc Environmental Engineering','Physics','C6',false,1,3),('BSc Environmental Engineering','Chemistry','C6',false,1,3),
  ('BSc Environmental Engineering','Elective Mathematics','C6',false,1,3),('BSc Environmental Engineering','General Agriculture','C6',false,1,3),
  ('Diploma in ICT Education','English Language','C6',true,null,1),('Diploma in ICT Education','Core Mathematics','C6',true,null,1),('Diploma in ICT Education','Elective Mathematics','C6',false,null,1),
  ('Diploma in Agriculture Technology','English Language','C6',true,null,1),('Diploma in Agriculture Technology','Core Mathematics','C6',true,null,1),
  ('Diploma in Family and Consumer Sciences','English Language','C6',true,null,1),('Diploma in Family and Consumer Sciences','Core Mathematics','C6',true,null,1),
  ('Diploma in Agricultural Education','English Language','C6',true,null,1),('Diploma in Agricultural Education','Core Mathematics','C6',true,null,1),
  ('Diploma in Agribusiness','English Language','C6',true,null,1),('Diploma in Agribusiness','Core Mathematics','C6',true,null,1),
  ('Diploma in Food Science and Technology','English Language','C6',true,null,1),('Diploma in Food Science and Technology','Core Mathematics','C6',true,null,1),
  ('Diploma in Natural Resources Management','English Language','D7',true,null,1),('Diploma in Natural Resources Management','Core Mathematics','D7',true,null,1),
  ('Diploma in Social Change Communication','English Language','C5',true,null,1),('Diploma in Social Change Communication','Core Mathematics','C5',true,null,1),('Diploma in Social Change Communication','Integrated Science','C5',true,null,1),
  ('Diploma in Aquaculture and Fisheries Science','English Language','D7',true,null,1),('Diploma in Aquaculture and Fisheries Science','Core Mathematics','D7',true,null,1),
  ('Diploma in Business Administration','English Language','E8',true,null,1),('Diploma in Business Administration','Core Mathematics','E8',true,null,1),('Diploma in Business Administration','Integrated Science','E8',true,null,1)
),
ins_req as (
  insert into program_requirements (program_id, subject, min_grade, is_core, any_of_group, any_of_need)
  select ins.id, r.subject, r.min_grade, r.is_core, r.grp, r.need
  from req r join ins on ins.name = r.name
  returning program_id
),
cut(name, agg) as (values
  ('BSc Microbiology', 15),
  ('BA Journalism Studies', 24),
  ('BA French', 24),
  ('Diploma in Social Change Communication', 24),
  ('BSc Geological Engineering', 24),
  ('BSc Mechanical and Industrial Engineering', 24),
  ('BSc Agricultural Engineering', 24),
  ('BSc Environmental Engineering', 24)
)
insert into program_cutoffs (program_id, year, cutoff_aggregate)
select ins.id, 2025, c.agg
from cut c join ins on ins.name = c.name
returning program_id;
