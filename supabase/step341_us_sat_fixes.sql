-- step341: corrects the SAT rule of 483 US bachelor's programmes at 9 schools, from each school's own pages.
-- California State University-Chico: optional -> not_considered
-- California State University-Monterey Bay: optional -> not_considered
-- California State University-San Marcos: optional -> not_considered
-- Dalton State College: required -> optional
-- San Francisco State University: optional -> not_considered
-- The University of Tennessee-Chattanooga: required -> optional
-- University of Central Oklahoma: required -> optional
-- University of Louisiana at Monroe: optional -> required
-- University of Southern Mississippi: required -> optional
-- Only rows that still hold the old rule are changed. Data: scripts/data/us_sat_fixes_b_2026-12-25.json.
-- Run step341_us_sat_fixes_TEST.sql first. Running this twice changes nothing the second time.
-- The eligibility ranking picks the rules up at the next catalogue refresh, which runs by itself.
begin;
set local lock_timeout = '3s';
set local statement_timeout = '50s';
create temp table fix (school_id uuid primary key, old text not null, new text not null) on commit drop;
insert into fix values
('1c4f32fd-f7c7-478e-87b9-a0bd17025a39', 'optional', 'not_considered'),
('1f12230b-433c-46a4-9d48-a14926270999', 'optional', 'required'),
('2c8e8919-0abc-437b-b1de-8fda88736e90', 'required', 'optional'),
('2cd6532e-b3c0-4ea3-a9ea-62912654c342', 'required', 'optional'),
('2ee7ee7a-5f6e-4c0e-90a7-2be1e918bdd6', 'optional', 'not_considered'),
('433833ae-ecab-44a2-889c-a95d2ef125b8', 'required', 'optional'),
('8429f7c8-d2ab-4bd9-b2d8-cadbdd6d2a18', 'optional', 'not_considered'),
('d5fb5fe3-cb06-4351-8d4b-676f2b2713db', 'optional', 'not_considered'),
('ddbd10c6-0131-413d-822c-d6a893207ec5', 'required', 'optional');
update public.programs p set sat_policy = f.new from fix f where p.school_id = f.school_id and p.level = 'Undergraduate' and p.sat_policy = f.old;
commit;
