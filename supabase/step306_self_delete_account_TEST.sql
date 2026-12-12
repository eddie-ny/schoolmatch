-- step306 TEST (optional). Run AFTER step306_self_delete_account.sql, as one run in the Supabase SQL editor.
-- Makes a fake student, has them delete their own account, moves the clock 8 days, runs the purge, checks
-- the result, then throws everything away. Ends with the error "TEST PASSED, rolled back"; any other error
-- starting with FAIL means a check failed. Nothing is kept either way.
do $test$
declare v_u uuid := gen_random_uuid(); v_p public.profiles%rowtype; v_a public.deleted_accounts%rowtype;
        v_ok boolean; v_pay_before text; v_pay_after text;
begin
  select md5(coalesce(string_agg(to_jsonb(p)::text, '' order by p.id), '')) into v_pay_before from public.payments p;
  insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data, created_at, updated_at)
  values ('00000000-0000-0000-0000-000000000000', v_u, 'authenticated', 'authenticated', 'step306-test@example.com',
          '{"full_name":"Step306 Test","date_of_birth":"2000-01-01"}'::jsonb, now(), now());

  perform set_config('request.jwt.claims', json_build_object('sub', v_u, 'role', 'authenticated')::text, true);
  perform public.close_my_account();
  perform set_config('request.jwt.claims', '', true);

  select * into v_p from public.profiles where id = v_u;
  if v_p.trashed_at is null or v_p.trashed_by is distinct from v_u then raise exception 'FAIL: not in trash'; end if;
  if v_p.disabled_at is null then raise exception 'FAIL: not disabled'; end if;
  if not exists (select 1 from auth.users where id = v_u and banned_until > now() + interval '50 years') then raise exception 'FAIL: not banned'; end if;

  if public.purge_trashed_account(v_u) then raise exception 'FAIL: erased before 7 days'; end if;

  update public.profiles set trashed_at = now() - interval '8 days' where id = v_u;
  v_ok := public.purge_trashed_account(v_u);
  if not v_ok then raise exception 'FAIL: purge did not run'; end if;
  if exists (select 1 from auth.users where id = v_u) or exists (select 1 from public.profiles where id = v_u) then raise exception 'FAIL: account still there'; end if;

  select * into v_a from public.deleted_accounts where original_user_id = v_u;
  if not found then raise exception 'FAIL: no archive row'; end if;
  if v_a.email is not null or v_a.full_name is not null or v_a.phone is not null then raise exception 'FAIL: contact kept in archive'; end if;
  if v_a.snapshot ?| array['profile','parent_contact','results','subscription','documents','saved_programs'] then raise exception 'FAIL: personal data kept in archive'; end if;

  select md5(coalesce(string_agg(to_jsonb(p)::text, '' order by p.id), '')) into v_pay_after from public.payments p;
  if v_pay_before <> v_pay_after then raise exception 'FAIL: payments changed'; end if;
  raise exception 'TEST PASSED, rolled back';
end $test$;
