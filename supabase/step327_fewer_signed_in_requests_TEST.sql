-- step327 TEST: run this first. It creates the two functions, compares them with today's separate reads for real accounts,
-- then rolls everything back. It changes nothing and shows no personal data. Good result: "TEST PASSED, rolled back" as an error message.

begin;

create or replace function public.my_account(p_claim boolean default false)
returns jsonb
language plpgsql
volatile
security invoker
set search_path = ''
as $function$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then return null; end if;

  -- An invited staff member gets the role first, so the role read below already sees it. A failure here never blocks the account.
  if p_claim then
    begin
      perform public.claim_staff_invite();
    exception when others then null;
    end;
  end if;

  return jsonb_build_object(
    'profile', (select to_jsonb(x) from (
        select p.id, p.full_name, p.email, p.phone, p.phone_verified, p.date_of_birth, p.is_minor, p.disabled_at, p.created_at, p.trial_ends_at,
               p.shs_attended, p.shs_program, p.funding_type, p.desired_programs, p.study_level, p.study_field, p.gender
          from public.profiles p where p.id = v_uid) x),
    'parent', (select to_jsonb(x) from (
        select c.name, c.phone, c.email, c.confirmed_at
          from public.parent_contacts c where c.student_id = v_uid) x),
    'subscription', (select to_jsonb(x) from (
        select s.plan, s.status, s.expires_at, s.auto_renew
          from public.subscriptions s where s.user_id = v_uid) x),
    'documents', (select coalesce(jsonb_agg(jsonb_build_object('id', d.id, 'file_path', d.file_path, 'uploaded_at', d.uploaded_at) order by d.uploaded_at), '[]'::jsonb)
          from public.documents d where d.student_id = v_uid),
    'results', (select jsonb_build_object('kind', r.kind, 'sat_score', r.sat_score,
          'result_grades', (select coalesce(jsonb_agg(jsonb_build_object('subject', g.subject, 'subject_type', g.subject_type, 'grade', g.grade)), '[]'::jsonb)
                              from public.result_grades g where g.result_id = r.id))
          from public.results r where r.student_id = v_uid and r.exam = 'WASSCE'),
    'staff_role', (select a.role from public.admin_users a where a.user_id = v_uid)
  );
end $function$;

create or replace function public.member_catalogue()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $function$
  select jsonb_build_object(
    'schools', (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'website', s.website)), '[]'::jsonb)
                  from public.schools s where s.website is not null),
    'scholarships', (select coalesce(jsonb_agg(to_jsonb(x)), '[]'::jsonb) from (
        select c.id, c.field, c.source_url, c.award_note, c.level, c.min_aggregate, c.min_sat, c.criteria, c.deadline, c.link
          from public.scholarships c) x)
  );
$function$;

revoke all on function public.my_account(boolean) from public, anon;
revoke all on function public.member_catalogue() from public, anon;
grant execute on function public.my_account(boolean) to authenticated;
grant execute on function public.member_catalogue() to authenticated;

do $test$
declare
  u record; acc jsonb; cat jsonb; old jsonb; n int := 0; n_full int := 0; n_mfa int := 0; n_staff int := 0; may boolean; n_sch int; n_web int;
begin
  select count(*) into n_sch from public.scholarships;
  select count(*) into n_web from public.schools where website is not null;

  -- All staff, plus up to 100 students, plus everyone with two-step verification on.
  for u in
    select p.id, a.user_id is not null as staff,
           exists (select 1 from auth.mfa_factors f where f.user_id = p.id and f.status = 'verified') as mfa,
           row_number() over (order by p.id) as rn
      from public.profiles p left join public.admin_users a on a.user_id = p.id
     where a.user_id is not null
        or exists (select 1 from auth.mfa_factors f where f.user_id = p.id and f.status = 'verified')
        or p.id in (select id from public.profiles order by id limit 100)
  loop
    -- Signed in with password only (aal1), like the first page after signing in.
    perform set_config('request.jwt.claims', jsonb_build_object('sub', u.id, 'role', 'authenticated', 'aal', 'aal1')::text, true);
    execute 'set local role authenticated';
    acc := public.my_account(false);
    select jsonb_build_object(
      'profile', (select to_jsonb(p) - array['profile_complete','updated_at','disabled_reason','trashed_at','trashed_by'] from public.profiles p where p.id = u.id),
      'parent', (select jsonb_build_object('name', c.name, 'phone', c.phone, 'email', c.email, 'confirmed_at', c.confirmed_at) from public.parent_contacts c where c.student_id = u.id),
      'subscription', (select to_jsonb(s) - array['user_id','started_at','paystack_ref','updated_at'] from public.subscriptions s where s.user_id = u.id),
      'staff_role', (select a.role from public.admin_users a where a.user_id = u.id)) into old;
    if acc - array['documents','results'] is distinct from old then raise exception 'TEST FAILED: account differs from today''s reads'; end if;
    if jsonb_array_length(acc->'documents') <> (select count(*) from public.documents d where d.student_id = u.id) then raise exception 'TEST FAILED: documents differ'; end if;
    if (acc->'results'->>'kind') is distinct from (select r.kind from public.results r where r.student_id = u.id and r.exam = 'WASSCE')
       or coalesce(jsonb_array_length(acc->'results'->'result_grades'), 0) <> (select count(*) from public.result_grades g join public.results r on r.id = g.result_id where r.student_id = u.id and r.exam = 'WASSCE')
       then raise exception 'TEST FAILED: results differ'; end if;
    if u.mfa and acc->'profile' <> 'null'::jsonb then raise exception 'TEST FAILED: account shown before the two-step code'; end if;
    if not u.mfa and (acc->'profile'->>'id') is distinct from u.id::text then raise exception 'TEST FAILED: wrong or missing account'; end if;

    may := public.has_full_access();
    if u.rn <= 20 or u.staff then
      cat := public.member_catalogue();
      if jsonb_array_length(cat->'scholarships') <> (case when may then n_sch else 0 end)
         or jsonb_array_length(cat->'schools') <> (case when may then n_web else 0 end)
         then raise exception 'TEST FAILED: member details do not follow the access rule'; end if;
    end if;
    execute 'reset role';
    n := n + 1; n_full := n_full + may::int; n_mfa := n_mfa + u.mfa::int; n_staff := n_staff + u.staff::int;
  end loop;

  if has_function_privilege('anon', 'public.my_account(boolean)', 'execute') or has_function_privilege('anon', 'public.member_catalogue()', 'execute')
     then raise exception 'TEST FAILED: visitors can call the new functions'; end if;

  raise exception 'TEST PASSED, rolled back. Accounts compared: % (staff %, two-step %, full access %)', n, n_staff, n_mfa, n_full;
end $test$;

rollback;
