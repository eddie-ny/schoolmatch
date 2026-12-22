-- step327: fewer database requests per signed-in visit (22 Dec 2026). APPLIED 22 Dec 2026 after the owner's yes.
--
-- Why: on 7 Dec 2026 a crowd overloaded the database. A signed-in first page still makes 11 to 16 requests.
-- 1. my_account(): the person's own account in one request instead of seven.
-- 2. member_catalogue(): the members-only school websites and scholarship details in one request instead of four.
--
-- Both run as the caller (security invoker), so the existing row level security and column grants decide what comes back,
-- exactly as when the browser read the tables itself. They only add functions: no table, policy or data changes.
-- Apply BEFORE releasing the website that uses them. The old website and the app do not use them and keep working.
-- Safe to run more than once. Undo (only after the old website is back):
--   drop function public.my_account(boolean); drop function public.member_catalogue();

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

commit;

-- The API must learn the new functions.
notify pgrst, 'reload schema';
