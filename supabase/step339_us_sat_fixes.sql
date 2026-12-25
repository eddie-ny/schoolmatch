-- step339: corrects the SAT rule of 1300 US bachelor's programmes at 18 schools, from each school's own pages.
-- Auburn University: optional -> required
-- Brown University: optional -> required
-- Cornell University: optional -> required
-- Georgia Southern University: optional -> required
-- Georgia State University: optional -> required
-- Johns Hopkins University: optional -> required
-- Kennesaw State University: optional -> required
-- Stanford University: optional -> required
-- Texas State University: required -> optional
-- University of Connecticut: required -> optional
-- University of Connecticut-Avery Point: required -> optional
-- University of Connecticut-Hartford Campus: required -> optional
-- University of Connecticut-Stamford: required -> optional
-- University of Connecticut-Waterbury Campus: required -> optional
-- University of Nebraska at Omaha: required -> optional
-- University of Pennsylvania: optional -> required
-- University of Southern Maine: required -> optional
-- Yale University: optional -> required
-- Only rows that still hold the old rule are changed. Data: scripts/data/us_sat_fixes_2026-12-25.json.
-- Run step339_us_sat_fixes_TEST.sql first. Running this twice changes nothing the second time.
-- The eligibility ranking picks the rules up at the next catalogue refresh, which runs by itself.
begin;
set local lock_timeout = '3s';
set local statement_timeout = '50s';
create temp table fix (school_id uuid primary key, old text not null, new text not null) on commit drop;
insert into fix values
('068f3dff-c0e4-44a2-89a1-4a972349dd34', 'optional', 'required'),
('0b3b97f8-2c43-49f7-807d-ead68d8a51c1', 'optional', 'required'),
('50ec5b8d-993c-4905-889d-9b46992e497c', 'optional', 'required'),
('52712d1f-b39e-4b46-a9f7-cc5b3472d569', 'optional', 'required'),
('579e7b52-9850-46dd-ab99-578a101f4ee8', 'required', 'optional'),
('6bb975d7-d9e5-4a6d-b1a4-0763fb8834db', 'optional', 'required'),
('817b941d-078b-46de-9b0a-5f1d2b691ef7', 'optional', 'required'),
('c6ccaed7-79a1-4b99-815f-aede7bfab49c', 'required', 'optional'),
('cc0694db-6519-4f07-a618-f17f0c70ab02', 'optional', 'required'),
('d08e9242-a8d9-46db-ace8-3eb50fc52a99', 'optional', 'required'),
('df40cd48-a636-4cff-b465-6164b2f016aa', 'required', 'optional'),
('e597c805-0e3f-4e30-8a49-52015e5bb249', 'required', 'optional'),
('ea1d56d7-6195-466d-9147-0ebc84f6164d', 'required', 'optional'),
('ebff605d-704e-4cc9-9ed3-538976348df5', 'optional', 'required'),
('f15a741e-37c1-4653-a3a7-c38cfe604151', 'required', 'optional'),
('f3a08818-a7a6-4186-92e9-6c0065f25988', 'optional', 'required'),
('f564b5af-d3b6-4e9b-9833-bde7caf0ce61', 'required', 'optional'),
('f6ebc7fa-2760-49fd-86a1-0808a2dbe967', 'required', 'optional');
update public.programs p set sat_policy = f.new from fix f where p.school_id = f.school_id and p.level = 'Undergraduate' and p.sat_policy = f.old;
commit;
