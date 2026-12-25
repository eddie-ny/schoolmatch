-- step339 TEST. Makes the change twice on a temporary copy of those programmes, checks it, then throws everything away.
-- It only reads the live tables, so the live pages are never blocked.
-- It ends with the error "TEST PASSED, rolled back"; an error starting with FAIL means a check failed. Nothing is kept.
begin;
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
create temp table t on commit drop as select p.id, p.school_id, p.level, p.sat_policy, p.sat_policy as before from public.programs p where p.school_id in (select school_id from fix);
update pg_temp.t p set sat_policy = f.new from fix f where p.school_id = f.school_id and p.level = 'Undergraduate' and p.sat_policy = f.old;
do $$
declare n int; m int;
begin
  select count(*) into n from fix f left join schools c on c.id = f.school_id and c.country = 'United States' where c.id is null;
  if n > 0 then raise exception 'FAIL: % schools are not US schools in the database', n; end if;
  select count(*), count(*) filter (where sat_policy = 'required') into n, m from pg_temp.t where sat_policy is distinct from before;
  if n <> 1300 or m <> 676 then raise exception 'FAIL: changed %, % to required; expected 1300 and 676', n, m; end if;
  select count(*) into n from pg_temp.t where sat_policy is distinct from before and level <> 'Undergraduate';
  if n > 0 then raise exception 'FAIL: % rules on the wrong programmes', n; end if;
  update pg_temp.t p set sat_policy = f.new from fix f where p.school_id = f.school_id and p.level = 'Undergraduate' and p.sat_policy = f.old;
  get diagnostics n = row_count;
  if n > 0 then raise exception 'FAIL: the second run changed % rows', n; end if;
  raise exception 'TEST PASSED, rolled back';
end $$;
rollback;
