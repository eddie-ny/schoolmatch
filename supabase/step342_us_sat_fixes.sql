-- step342: corrects the SAT rule of 393 US bachelor's programmes at 11 schools, from each school's own pages.
-- Clayton  State University: optional -> required
-- Coastal Carolina University: optional -> required
-- College of the Ozarks: required -> optional
-- Louisiana State University at Alexandria: required -> optional
-- Mississippi Valley State University: optional -> required
-- Ohio State University-Lima Campus: required -> optional
-- Southeastern Louisiana University: optional -> required
-- Texas Southern University: optional -> required
-- The University of Texas at El Paso: optional -> required
-- University of Minnesota-Crookston: optional -> not_considered
-- University of New Orleans: optional -> required
-- Only rows that still hold the old rule are changed. Data: scripts/data/us_sat_fixes_c_2026-12-25.json.
-- Run step342_us_sat_fixes_TEST.sql first. Running this twice changes nothing the second time.
-- The eligibility ranking picks the rules up at the next catalogue refresh, which runs by itself.
begin;
set local lock_timeout = '3s';
set local statement_timeout = '50s';
create temp table fix (school_id uuid primary key, old text not null, new text not null) on commit drop;
insert into fix values
('0064ecec-8593-4387-af01-835419566f48', 'optional', 'not_considered'),
('09ee7518-1b2a-4908-a8f8-d603bcf5ec71', 'optional', 'required'),
('1c6ce3ce-b08a-45a2-a7e0-7b17ff7905c4', 'required', 'optional'),
('21615328-0cab-4e40-9640-79e1d731ce8f', 'optional', 'required'),
('6106bfd7-2e3d-4521-bd42-ebbd6fe63942', 'optional', 'required'),
('8d2b7457-29af-4353-89f9-8c50e7dfd18f', 'required', 'optional'),
('9441e5a6-47d2-41b1-80b7-75f502c2b846', 'optional', 'required'),
('a591db13-439b-4755-b02b-4068b4ddcfc8', 'required', 'optional'),
('a81edf4e-9b82-442a-8e48-0985f2d52a21', 'optional', 'required'),
('b27a56ba-9acc-479d-b6a0-2070406beb75', 'optional', 'required'),
('e2d5c4df-d93d-4919-b35f-8d2c05fdabda', 'optional', 'required');
update public.programs p set sat_policy = f.new from fix f where p.school_id = f.school_id and p.level = 'Undergraduate' and p.sat_policy = f.old;
commit;
