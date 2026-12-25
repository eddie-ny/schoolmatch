-- step341 TEST. Makes the change twice on a temporary copy of those programmes, checks it, then throws everything away.
-- It only reads the live tables, so the live pages are never blocked.
-- It ends with the error "TEST PASSED, rolled back"; an error starting with FAIL means a check failed. Nothing is kept.
begin;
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
create temp table t on commit drop as select p.id, p.school_id, p.level, p.sat_policy, p.sat_policy as before from public.programs p where p.school_id in (select school_id from fix);
update pg_temp.t p set sat_policy = f.new from fix f where p.school_id = f.school_id and p.level = 'Undergraduate' and p.sat_policy = f.old;
do $$
declare n int; m int;
begin
  select count(*) into n from fix f left join schools c on c.id = f.school_id and c.country = 'United States' where c.id is null;
  if n > 0 then raise exception 'FAIL: % schools are not US schools in the database', n; end if;
  select count(*), count(*) filter (where sat_policy = 'required') into n, m from pg_temp.t where sat_policy is distinct from before;
  if n <> 483 or m <> 37 then raise exception 'FAIL: changed %, % to required; expected 483 and 37', n, m; end if;
  select count(*) into n from pg_temp.t where sat_policy is distinct from before and level <> 'Undergraduate';
  if n > 0 then raise exception 'FAIL: % rules on the wrong programmes', n; end if;
  update pg_temp.t p set sat_policy = f.new from fix f where p.school_id = f.school_id and p.level = 'Undergraduate' and p.sat_policy = f.old;
  get diagnostics n = row_count;
  if n > 0 then raise exception 'FAIL: the second run changed % rows', n; end if;
  raise exception 'TEST PASSED, rolled back';
end $$;
rollback;
