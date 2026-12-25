-- step342 TEST. Makes the change twice on a temporary copy of those programmes, checks it, then throws everything away.
-- It only reads the live tables, so the live pages are never blocked.
-- It ends with the error "TEST PASSED, rolled back"; an error starting with FAIL means a check failed. Nothing is kept.
begin;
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
create temp table t on commit drop as select p.id, p.school_id, p.level, p.sat_policy, p.sat_policy as before from public.programs p where p.school_id in (select school_id from fix);
update pg_temp.t p set sat_policy = f.new from fix f where p.school_id = f.school_id and p.level = 'Undergraduate' and p.sat_policy = f.old;
do $$
declare n int; m int;
begin
  select count(*) into n from fix f left join schools c on c.id = f.school_id and c.country = 'United States' where c.id is null;
  if n > 0 then raise exception 'FAIL: % schools are not US schools in the database', n; end if;
  select count(*), count(*) filter (where sat_policy = 'required') into n, m from pg_temp.t where sat_policy is distinct from before;
  if n <> 393 or m <> 285 then raise exception 'FAIL: changed %, % to required; expected 393 and 285', n, m; end if;
  select count(*) into n from pg_temp.t where sat_policy is distinct from before and level <> 'Undergraduate';
  if n > 0 then raise exception 'FAIL: % rules on the wrong programmes', n; end if;
  update pg_temp.t p set sat_policy = f.new from fix f where p.school_id = f.school_id and p.level = 'Undergraduate' and p.sat_policy = f.old;
  get diagnostics n = row_count;
  if n > 0 then raise exception 'FAIL: the second run changed % rows', n; end if;
  raise exception 'TEST PASSED, rolled back';
end $$;
rollback;
