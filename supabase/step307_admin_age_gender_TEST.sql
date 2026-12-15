-- step307 TEST. Run as one piece. It creates admin_age_gender() inside this run, checks it, then throws everything away.
-- Ends with the error "TEST PASSED, rolled back" plus the numbers; any error starting with FAIL means a check failed. Nothing is kept.
begin;
create or replace function public.admin_age_gender() returns jsonb language plpgsql stable security definer set search_path = '' as $f$
begin
  if not public.is_staff() then raise exception 'Staff only'; end if;
  return (
    with p as (
      select case
               when date_of_birth is null then 'Not given'
               when extract(year from age(current_date, date_of_birth)) < 18 then 'Under 18'
               when extract(year from age(current_date, date_of_birth)) <= 20 then '18 to 20'
               when extract(year from age(current_date, date_of_birth)) <= 24 then '21 to 24'
               when extract(year from age(current_date, date_of_birth)) <= 29 then '25 to 29'
               else '30 and over' end as band,
             case gender when 'female' then 'Female' when 'male' then 'Male' else 'Not given' end as g
      from public.profiles where trashed_at is null)
    select jsonb_build_object(
      'byAge', (select coalesce(jsonb_agg(jsonb_build_object('label', b.band, 'n', (select count(*) from p where p.band = b.band)) order by b.o), '[]'::jsonb)
                from (values ('Under 18', 1), ('18 to 20', 2), ('21 to 24', 3), ('25 to 29', 4), ('30 and over', 5), ('Not given', 6)) b(band, o)),
      'byGender', (select coalesce(jsonb_agg(jsonb_build_object('label', x.g, 'n', (select count(*) from p where p.g = x.g)) order by x.o), '[]'::jsonb)
                   from (values ('Female', 1), ('Male', 2), ('Not given', 3)) x(g, o)))
  );
end $f$;

revoke all on function public.admin_age_gender() from public, anon;
grant execute on function public.admin_age_gender() to authenticated;
do $test$
declare v_staff uuid; v jsonb; v_age int; v_gen int; v_total int; v_blocked boolean := false;
begin
  select count(*) into v_total from public.profiles where trashed_at is null;
  select user_id into v_staff from public.admin_users limit 1;
  if v_staff is null then raise exception 'FAIL: no staff user to test with'; end if;

  -- A signed-in student (not staff) must be refused.
  perform set_config('request.jwt.claims', json_build_object('sub', gen_random_uuid(), 'role', 'authenticated', 'aal', 'aal2')::text, true);
  begin perform public.admin_age_gender(); exception when others then v_blocked := sqlerrm = 'Staff only'; end;
  if not v_blocked then raise exception 'FAIL: non-staff was not refused'; end if;

  -- Staff with 2-step sign-in gets the numbers.
  perform set_config('request.jwt.claims', json_build_object('sub', v_staff, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  v := public.admin_age_gender();
  perform set_config('request.jwt.claims', '', true);

  select sum((e->>'n')::int) into v_age from jsonb_array_elements(v->'byAge') e;
  select sum((e->>'n')::int) into v_gen from jsonb_array_elements(v->'byGender') e;
  if jsonb_array_length(v->'byAge') <> 6 or jsonb_array_length(v->'byGender') <> 3 then raise exception 'FAIL: wrong groups %', v; end if;
  if v_age <> v_total or v_gen <> v_total then raise exception 'FAIL: totals % % do not match % accounts', v_age, v_gen, v_total; end if;
  raise exception 'TEST PASSED, rolled back. % accounts. %', v_total, v;
end $test$;
rollback;
