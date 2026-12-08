-- step302 (APPLIED by Claude at the owner's request, 8 Dec 2026): UDS IDCL distance programmes and LLB evening mode.
-- Source: UDS Undergraduate Programmes 2025/2026 PDF, IDCL section
-- https://uds.edu.gh/logmein/uploads/documents/Undergraduate_Programmes-2025-2026-Academic-Year.pdf
-- Result when run: 16 programmes, 27 requirements.

update programs set mode='Evening' where school_id='5bf25143-718c-4c6c-8bea-1c64f32069ea' and name='LLB Law (3-year, post first degree)' and mode='Regular';

with uds as (select '5bf25143-718c-4c6c-8bea-1c64f32069ea'::uuid id),
src(name, level, field, duration_years, entry_qualification, entry_note) as (values
 ('Diploma in Basic Education','Diploma','Education',2::numeric,null,'IDCL. WASSCE credits (C6) in English, Mathematics, Integrated Science and two electives; a one-year Certificate in Education is also accepted.'),
 ('BEd Basic Education (3-year)','Undergraduate','Education',3,'Two-year Diploma in Basic Education or an HND in any field','IDCL.'),
 ('BEd Basic Education (2-year)','Undergraduate','Education',2,'Three-year Diploma in Basic Education','IDCL.'),
 ('BEd Early Childhood Care and Education (2-year)','Undergraduate','Education',2,'Two-year Diploma in Basic Education or Early Childhood Care and Education','IDCL.'),
 ('Degree in General Agriculture (3-year)','Undergraduate','Agriculture',3,'Certificate in General Agriculture','IDCL.'),
 ('Degree in General Agriculture (2-year)','Undergraduate','Agriculture',2,'Diploma in General Agriculture','IDCL.'),
 ('Diploma in Agribusiness','Diploma','Agriculture',null,null,'IDCL. English and Mathematics at D7 or better, two other core subjects and two electives (General Science, Agriculture or Business) at C6 or better. Certificate A and mature applicants considered after interview.'),
 ('BSc Natural Resources Management (4-year)','Undergraduate','Agriculture',4,null,'IDCL. Passes in English, Mathematics, Integrated Science and Social Studies, plus three elective credits from one category: A (Chemistry, Biology, Physics), B (General Agriculture, Horticulture/Animal Husbandry, Chemistry/Physics) or C (Geography, Economics, Elective Mathematics, with C6 in Integrated Science).'),
 ('BSc Natural Resources Management (3-year)','Undergraduate','Agriculture',3,'Two-year diploma in Agriculture, Forestry, Wildlife, Fisheries, Natural Resources, Tourism/Hospitality or a related field','IDCL. Interview.'),
 ('Degree in Business Education (2-year)','Undergraduate','Education',2,'HND in a business-related course','IDCL.'),
 ('Diploma in Business Administration','Diploma','Business',null,null,'IDCL. Passes (E8 or better) in all core subjects and any two electives.'),
 ('BSc Accounting','Undergraduate','Business',null,null,'IDCL. Six WASSCE credits (three core, three electives). HND holders may enter Level 200 or 300, diploma holders Level 100 or 200.'),
 ('BSc Banking and Finance','Undergraduate','Business',null,null,'IDCL. Six WASSCE credits (three core, three electives). HND holders may enter Level 200 or 300, diploma holders Level 100 or 200.'),
 ('BSc Human Resource Management','Undergraduate','Business',null,null,'IDCL. Six WASSCE credits (three core, three electives). HND holders may enter Level 200 or 300, diploma holders Level 100 or 200.'),
 ('BSc Marketing','Undergraduate','Business',null,null,'IDCL. Six WASSCE credits (three core, three electives). HND holders may enter Level 200 or 300, diploma holders Level 100 or 200.'),
 ('BSc Public Administration','Undergraduate','Business',null,null,'IDCL. Six WASSCE credits (three core, three electives). HND holders may enter Level 200 or 300, diploma holders Level 100 or 200.')
),
ins as (
 insert into programs (school_id,name,level,field,duration_years,mode,campus,group_name,entry_qualification,entry_note,internal_note,verified,demo)
 select uds.id,s.name,s.level,s.field,s.duration_years,'Distance','Tamale',s.name,s.entry_qualification,s.entry_note,'From UDS Undergraduate Programmes 2025/2026 PDF, IDCL section (audit 8 Dec 2026).',false,false
 from src s, uds
 where not exists (select 1 from programs x where x.school_id=uds.id and x.name=s.name and x.mode='Distance')
 returning id,name
),
req(name,subject,min_grade,is_core) as (values
 ('Diploma in Basic Education','English Language','C6',true),('Diploma in Basic Education','Core Mathematics','C6',true),('Diploma in Basic Education','Integrated Science','C6',true),
 ('Diploma in Agribusiness','English Language','D7',true),('Diploma in Agribusiness','Core Mathematics','D7',true),('Diploma in Agribusiness','Integrated Science','C6',true),
 ('BSc Natural Resources Management (4-year)','English Language','E8',true),('BSc Natural Resources Management (4-year)','Core Mathematics','E8',true),('BSc Natural Resources Management (4-year)','Integrated Science','E8',true),
 ('Diploma in Business Administration','English Language','E8',true),('Diploma in Business Administration','Core Mathematics','E8',true),('Diploma in Business Administration','Integrated Science','E8',true),
 ('BSc Accounting','English Language','C6',true),('BSc Accounting','Core Mathematics','C6',true),('BSc Accounting','Integrated Science','C6',true),
 ('BSc Banking and Finance','English Language','C6',true),('BSc Banking and Finance','Core Mathematics','C6',true),('BSc Banking and Finance','Integrated Science','C6',true),
 ('BSc Human Resource Management','English Language','C6',true),('BSc Human Resource Management','Core Mathematics','C6',true),('BSc Human Resource Management','Integrated Science','C6',true),
 ('BSc Marketing','English Language','C6',true),('BSc Marketing','Core Mathematics','C6',true),('BSc Marketing','Integrated Science','C6',true),
 ('BSc Public Administration','English Language','C6',true),('BSc Public Administration','Core Mathematics','C6',true),('BSc Public Administration','Integrated Science','C6',true)
),
ins_req as (
 insert into program_requirements (program_id,subject,min_grade,is_core,any_of_group,any_of_need)
 select ins.id,r.subject,r.min_grade,r.is_core,null,1 from req r join ins on ins.name=r.name
 returning program_id
)
select (select count(*) from ins) programs_added,(select count(*) from ins_req) requirements_added;
