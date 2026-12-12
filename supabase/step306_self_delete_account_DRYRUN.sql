-- step306 DRY RUN: tries step306 and its test in one go, then throws it all away. Nothing is kept.
-- Run this first in the Supabase SQL editor. Good result: the error "TEST PASSED, rolled back".
-- Any error starting with FAIL means a check failed. Then run step306_self_delete_account.sql to apply.
do $outer$ begin
execute $q$create or replace function public.close_my_account()
 returns void language plpgsql security definer set search_path to '' as $function$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then raise exception 'Not signed in'; end if;
  if exists (select 1 from public.admin_users where user_id = v_uid and role = 'owner') then
    raise exception 'A super admin account cannot be deleted here. Ask another super admin.';
  end if;
  update public.profiles
     set trashed_at = coalesce(trashed_at, now()),
         trashed_by = coalesce(trashed_by, v_uid),
         disabled_reason = case when disabled_at is null then 'in trash' else disabled_reason end,
         disabled_at = coalesce(disabled_at, now())
   where id = v_uid;
  update auth.users set banned_until = now() + interval '100 years' where id = v_uid;
  delete from auth.sessions where user_id = v_uid; -- signs them out on every device
  perform public.log_event('account_closed_by_user', v_uid);
end $function$$q$;
execute $q$revoke all on function public.close_my_account() from public, anon$q$;
execute $q$grant execute on function public.close_my_account() to authenticated$q$;
execute $q$create or replace function public.purge_trashed_account(p_user uuid)
 returns boolean language plpgsql security definer set search_path to '' as $function$
declare v_by uuid; v_archive bigint;
begin
  select trashed_by into v_by from public.profiles
   where id = p_user and trashed_at is not null and trashed_at <= now() - interval '7 days'
   for update;
  if not found then return false; end if;
  perform public.erase_account(p_user, v_by);
  if v_by = p_user then
    select id into v_archive from public.deleted_accounts
     where original_user_id = p_user order by deleted_at desc, id desc limit 1;
    if v_archive is not null then
      perform public.purge_archived_core(v_archive, p_user, 'Deleted by the account holder');
    end if;
  end if;
  return true;
end $function$$q$;
execute $q$revoke all on function public.purge_trashed_account(uuid) from public, anon, authenticated$q$;
execute $q$grant execute on function public.purge_trashed_account(uuid) to service_role$q$;
execute $q$do $test$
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
end $test$$q$;
end $outer$;