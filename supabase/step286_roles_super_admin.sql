-- step286: new staff roles (owner, super_admin, admin, support) and role alert emails.
--
-- Rules (agreed 2026-11-29):
--   owner and super_admin: same powers, everything.
--   admin: everything owner and super_admin can do (people, plans, delete, trash, archive, rate, data),
--          and can see the Team page. On the team they can only add, change or remove admin and support,
--          never give a role above admin, and never touch an owner or super_admin.
--   support: People side only: see and edit people, accept or reject parents, disable or reactivate,
--          see payments, record refunds, open documents. No Team page, no delete, no give or end plan.
--   Owner and super_admin accounts cannot be changed, removed or deleted from the app (only here in SQL).
--   Nobody can change their own role.
--   When anyone gets admin or above, an email goes to every owner and super_admin
--   (table staff_role_alerts + edge function role-alerts).
--
-- Run the whole file once in the Supabase SQL editor. The last block makes Mary the owner
-- and Edward (eaacquah@proton.me) super_admin.

begin;

-- 1. Allowed roles
alter table public.admin_users drop constraint admin_users_role_check;
alter table public.admin_users add constraint admin_users_role_check
  check (role = any (array['owner','super_admin','admin','support']));
alter table public.staff_invites drop constraint staff_invites_role_check;
alter table public.staff_invites add constraint staff_invites_role_check
  check (role = any (array['super_admin','admin','support']));

-- 2. Rank helpers. owner and super_admin are the same rank (3).
create or replace function public.staff_rank(p_role text)
 returns int language sql immutable set search_path to '' as $$
  select case p_role when 'owner' then 3 when 'super_admin' then 3 when 'admin' then 2 when 'support' then 1 else 0 end;
$$;

-- Rank of the signed-in staff member, 0 unless they finished two-step verification.
create or replace function public.my_staff_rank()
 returns int language sql stable security definer set search_path to '' as $$
  select case when coalesce(auth.jwt()->>'aal', 'aal1') = 'aal2'
    then coalesce((select public.staff_rank(a.role) from public.admin_users a where a.user_id = auth.uid()), 0) else 0 end;
$$;
revoke all on function public.my_staff_rank() from public, anon;
grant execute on function public.my_staff_rank() to authenticated;

-- is_owner() now means the top tier: owner or super_admin.
create or replace function public.is_owner()
 returns boolean language sql stable security definer set search_path to '' as $$
  select public.my_staff_rank() = 3;
$$;

create or replace function public.is_admin()
 returns boolean language sql stable security definer set search_path to '' as $$
  select public.my_staff_rank() >= 2;
$$;

-- is_staff() is unchanged (any staff row plus two-step).

-- 3. Things that were owner only and are now admin and above (admin = owner except Team editing)
create or replace function public.admin_delete_account(p_user uuid)
 returns void language plpgsql security definer set search_path to '' as $function$
begin
  if not public.is_admin() then raise exception 'Only an admin or above can delete accounts'; end if;
  if p_user = auth.uid() then raise exception 'You cannot delete your own account'; end if;
  if public.staff_rank((select role from public.admin_users where user_id = p_user)) > public.my_staff_rank() then
    raise exception 'You cannot delete someone with a higher role'; end if;
  perform public.erase_account(p_user, auth.uid());
end $function$;

create or replace function public.admin_end_plan(p_user uuid, p_reason text default null)
 returns void language plpgsql security definer set search_path to '' as $function$
begin
  if not public.is_admin() then raise exception 'Only an admin or above can end a plan'; end if;
  update public.subscriptions set status = 'canceled', expires_at = now(), updated_at = now() where user_id = p_user;
  perform public.log_event('end_plan', p_user, jsonb_build_object('reason', p_reason));
end $function$;

create or replace function public.admin_grant_plan(p_user uuid, p_plan text, p_reason text default null)
 returns timestamptz language plpgsql security definer set search_path to '' as $function$
declare v_months int; cur_exp timestamptz; new_exp timestamptz;
begin
  if not public.is_admin() then raise exception 'Only an admin or above can give a plan'; end if;
  select months into v_months from public.plans where id = p_plan;
  if v_months is null then raise exception 'Unknown plan'; end if;
  if not exists (select 1 from auth.users where id = p_user) then raise exception 'No such user'; end if;
  select expires_at into cur_exp from public.subscriptions where user_id = p_user and status = 'active' and expires_at > now();
  new_exp := coalesce(cur_exp, now()) + make_interval(months => v_months);
  insert into public.subscriptions (user_id, plan, status, started_at, expires_at)
  values (p_user, p_plan, 'active', now(), new_exp)
  on conflict (user_id) do update set plan = excluded.plan, status = 'active', expires_at = excluded.expires_at,
    started_at = case when cur_exp is null then now() else public.subscriptions.started_at end, updated_at = now();
  perform public.log_event('grant_plan', p_user, jsonb_build_object('plan', p_plan, 'expires_at', new_exp, 'reason', p_reason));
  return new_exp;
end $function$;

create or replace function public.admin_list_trash()
 returns table(user_id uuid, email text, full_name text, phone text, staff_role text, trashed_at timestamptz, trashed_by_name text, purge_after timestamptz)
 language plpgsql stable security definer set search_path to '' as $function$
begin
  if not public.is_admin() then raise exception 'Only an admin or above can see the trash'; end if;
  return query
    select p.id, u.email::text, p.full_name, p.phone, a.role, p.trashed_at,
           (select b.full_name from public.profiles b where b.id = p.trashed_by), p.trashed_at + interval '7 days'
      from public.profiles p
      join auth.users u on u.id = p.id
      left join public.admin_users a on a.user_id = p.id
     where p.trashed_at is not null
     order by p.trashed_at desc;
end $function$;

create or replace function public.admin_list_archive()
 returns table(id bigint, original_user_id uuid, email text, full_name text, phone text, staff_role text, deleted_at timestamptz, deleted_by uuid, snapshot jsonb)
 language plpgsql stable security definer set search_path to '' as $function$
begin
  if not public.is_admin() then raise exception 'Only an admin or above can see the archive'; end if;
  return query select d.id, d.original_user_id, d.email, d.full_name, d.phone, d.staff_role, d.deleted_at, d.deleted_by, d.snapshot
    from public.deleted_accounts d order by d.deleted_at desc;
end $function$;

create or replace function public.admin_restore_account(p_user uuid)
 returns void language plpgsql security definer set search_path to '' as $function$
declare v_was_disabled boolean;
begin
  if not public.is_admin() then raise exception 'Only an admin or above can restore accounts'; end if;
  if not exists (select 1 from public.profiles where id = p_user and trashed_at is not null) then
    raise exception 'This account is not in the trash';
  end if;
  -- Only lift the block that the trash added. An account that was disabled before stays disabled.
  select disabled_reason is distinct from 'in trash' into v_was_disabled from public.profiles where id = p_user;
  update public.profiles
     set trashed_at = null, trashed_by = null,
         disabled_at = case when v_was_disabled then disabled_at else null end,
         disabled_reason = case when v_was_disabled then disabled_reason else null end
   where id = p_user;
  if not v_was_disabled then
    update auth.users set banned_until = null where id = p_user;
  end if;
  perform public.log_event('account_restored', p_user, '{}'::jsonb);
end $function$;

create or replace function public.admin_set_rate(p_rate numeric)
 returns void language plpgsql security definer set search_path to '' as $function$
begin
  if not public.is_admin() then raise exception 'Only an admin or above can set the rate'; end if;
  if p_rate is null or p_rate < 1 or p_rate > 100 then raise exception 'That rate looks wrong'; end if;
  update public.fx_rates set per_usd = p_rate, updated_at = now(), source = 'set by staff' where currency = 'GHS';
  update public.plans set price_minor = round(price_usd_cents / 100.0 * p_rate) * 100 where price_usd_cents is not null;
  perform public.log_event('set_exchange_rate', null, jsonb_build_object('per_usd', p_rate));
end $function$;

-- Owner and super_admin cannot be trashed or erased from the app. Others only by someone of equal or higher rank.
create or replace function public.admin_trash_account(p_user uuid)
 returns void language plpgsql security definer set search_path to '' as $function$
declare v_role text;
begin
  if not public.is_admin() then raise exception 'Only an admin or above can delete accounts'; end if;
  if p_user = auth.uid() then raise exception 'You cannot delete your own account'; end if;
  select role into v_role from public.admin_users where user_id = p_user;
  if public.staff_rank(v_role) = 3 then raise exception 'Owners and super admins cannot be deleted here'; end if;
  if public.staff_rank(v_role) > public.my_staff_rank() then raise exception 'You cannot delete someone with a higher role'; end if;
  if not exists (select 1 from public.profiles where id = p_user) then raise exception 'Account not found'; end if;
  if exists (select 1 from public.profiles where id = p_user and trashed_at is not null) then raise exception 'This account is already in the trash'; end if;

  -- Block the account. If it was already disabled for another reason, keep that reason.
  update public.profiles
     set trashed_at = now(), trashed_by = auth.uid(),
         disabled_reason = case when disabled_at is null then 'in trash' else disabled_reason end,
         disabled_at = coalesce(disabled_at, now())
   where id = p_user;
  update auth.users set banned_until = now() + interval '100 years' where id = p_user;
  delete from auth.sessions where user_id = p_user; -- signs them out everywhere
  perform public.log_event('account_trashed', p_user, jsonb_build_object('role', coalesce(v_role, 'student')));
end $function$;

create or replace function public.erase_account(p_user uuid, p_by uuid)
 returns void language plpgsql security definer set search_path to '' as $function$
declare v_role text; v_prof public.profiles%rowtype; v_email text; v_snap jsonb;
begin
  select role into v_role from public.admin_users where user_id = p_user;
  if public.staff_rank(v_role) = 3 then raise exception 'Owners and super admins cannot be deleted here'; end if;
  select * into v_prof from public.profiles where id = p_user;
  select email into v_email from auth.users where id = p_user;
  if v_email is null then raise exception 'Account not found'; end if;

  v_snap := jsonb_build_object(
    'profile', to_jsonb(v_prof),
    'parent_contact', (select to_jsonb(c) - 'confirm_token' from public.parent_contacts c where c.student_id = p_user),
    'results', (select coalesce(jsonb_agg(to_jsonb(r) || jsonb_build_object('grades',
        (select coalesce(jsonb_agg(to_jsonb(g)), '[]') from public.result_grades g where g.result_id = r.id))), '[]') from public.results r where r.student_id = p_user),
    'subscription', (select to_jsonb(s) from public.subscriptions s where s.user_id = p_user),
    'payments', (select coalesce(jsonb_agg(to_jsonb(p)), '[]') from public.payments p where p.user_id = p_user),
    'documents', (select coalesce(jsonb_agg(jsonb_build_object('doc_type', d.doc_type, 'file_path', d.file_path, 'uploaded_at', d.uploaded_at)), '[]') from public.documents d where d.student_id = p_user),
    'saved_programs', (select count(*) from public.saved_programs sp where sp.user_id = p_user)
  );
  insert into public.deleted_accounts (original_user_id, email, full_name, phone, staff_role, deleted_by, snapshot)
    values (p_user, v_email, v_prof.full_name, v_prof.phone, v_role, p_by, v_snap);

  update public.payments set payer_email = v_email, payer_name = v_prof.full_name where user_id = p_user;
  delete from public.subscriptions where user_id = p_user;
  delete from public.parent_confirmations where student_id = p_user;
  delete from public.profiles where id = p_user;
  delete from auth.users where id = p_user;
  perform public.log_event('account_deleted', p_user, jsonb_build_object('role', coalesce(v_role, 'student')));
end $function$;

-- 4. People-side actions that support can now take
create or replace function public.admin_accept_parent(p_student uuid)
 returns void language plpgsql security definer set search_path to '' as $function$
begin
  if not public.is_staff() then raise exception 'Staff only'; end if;
  update public.parent_contacts set confirmed_at = now() where student_id = p_student and confirmed_at is null;
  if not found then raise exception 'Nothing waiting for this account'; end if;
  perform public.log_event('parent_accepted_by_staff', p_student, '{}'::jsonb);
end $function$;

create or replace function public.admin_reject_parent(p_student uuid)
 returns void language plpgsql security definer set search_path to '' as $function$
begin
  if not public.is_staff() then raise exception 'Staff only'; end if;
  update public.parent_contacts set rejected_at = now(), rejected_by = auth.uid()
   where student_id = p_student and confirmed_at is null and rejected_at is null;
  if not found then raise exception 'Nothing waiting for this account'; end if;
  update public.parent_confirmations set expires_at = now()
   where student_id = p_student and used_at is null and expires_at > now();
  perform public.log_event('parent_rejected_by_staff', p_student, '{}'::jsonb);
end $function$;

create or replace function public.admin_set_account_disabled(p_user uuid, p_disabled boolean, p_reason text default null)
 returns void language plpgsql security definer set search_path to '' as $function$
declare v_t int := public.staff_rank((select role from public.admin_users where user_id = p_user)); v_me int := public.my_staff_rank();
begin
  if v_me = 0 then raise exception 'Staff only'; end if;
  if p_user = auth.uid() then raise exception 'You cannot disable your own account here'; end if;
  -- Support cannot disable staff. Nobody can disable an owner or super admin, or someone above them.
  if v_t > 0 and (v_me = 1 or v_t = 3 or v_t > v_me) then raise exception 'You cannot disable this staff account'; end if;
  if exists (select 1 from public.profiles where id = p_user and trashed_at is not null) then
    raise exception 'This account is in the trash. Restore it first.';
  end if;
  update public.profiles set disabled_at = case when p_disabled then now() else null end,
         disabled_reason = case when p_disabled then coalesce(p_reason, 'disabled by staff') else null end
   where id = p_user;
  update auth.users set banned_until = case when p_disabled then now() + interval '100 years' else null end where id = p_user;
  perform public.log_event(case when p_disabled then 'account_disabled' else 'account_reactivated' end, p_user, jsonb_build_object('reason', p_reason));
end $function$;

create or replace function public.admin_record_refund(p_payment uuid, p_amount_minor integer, p_reason text, p_reference text default null)
 returns text language plpgsql security definer set search_path to '' as $function$
declare pay public.payments; v_full boolean; v_latest uuid; v_ended boolean := false;
begin
  if not public.is_staff() then raise exception 'Staff only, signed in with 2-step'; end if;
  if coalesce(btrim(p_reason), '') = '' then raise exception 'A reason is required'; end if;
  select * into pay from public.payments where id = p_payment for update;
  if not found then raise exception 'No such payment'; end if;
  if pay.status in ('refunded', 'partially_refunded') then raise exception 'This payment already has a refund recorded'; end if;
  if pay.status <> 'success' then raise exception 'Only a successful payment can be refunded (this one is %)', pay.status; end if;
  if p_amount_minor is null or p_amount_minor <= 0 or p_amount_minor > pay.amount_minor then
    raise exception 'Amount must be more than 0 and not more than the amount paid'; end if;
  v_full := p_amount_minor = pay.amount_minor;

  -- Most recent paid payment for this person, before this refund changes its status.
  select y.id into v_latest from public.payments y
   where y.user_id = pay.user_id and y.status = 'success'
   order by y.paid_at desc nulls last, y.created_at desc limit 1;

  update public.payments set
    status = case when v_full then 'refunded' else 'partially_refunded' end,
    refunded_at = now(), refund_amount_minor = p_amount_minor, refund_reason = btrim(p_reason),
    refund_reference = nullif(btrim(coalesce(p_reference, '')), ''), refunded_by = auth.uid()
   where id = p_payment;

  if v_latest = p_payment then
    update public.subscriptions set status = 'refunded', expires_at = now(), updated_at = now()
     where user_id = pay.user_id and status = 'active' and expires_at > now();
    v_ended := found;
  end if;

  perform public.log_event('refund_recorded', pay.user_id, jsonb_build_object(
    'payment_id', pay.id, 'paystack_reference', pay.reference, 'plan', pay.plan,
    'amount_minor', p_amount_minor, 'paid_minor', pay.amount_minor, 'currency', pay.currency,
    'full', v_full, 'reason', btrim(p_reason), 'refund_reference', nullif(btrim(coalesce(p_reference, '')), ''),
    'plan_ended', v_ended));
  return case when v_ended then 'recorded_plan_ended' else 'recorded_plan_kept' end;
end $function$;

-- Payments are now shown to every staff member. Full history is still admin and above; support sees their own actions.
create or replace function public.admin_get_person(p_user uuid)
 returns jsonb language plpgsql stable security definer set search_path to '' as $function$
declare v_admin boolean := public.is_admin();
begin
  if not public.is_staff() then raise exception 'Staff only'; end if;
  if not exists (select 1 from public.profiles where id = p_user) then raise exception 'No such person'; end if;
  return jsonb_build_object(
    'profile', (select to_jsonb(p) from public.profiles p where p.id = p_user),
    'staff_role', (select a.role from public.admin_users a where a.user_id = p_user),
    'unconfirmed', (select u.email_confirmed_at is null from auth.users u where u.id = p_user),
    'parent', (select jsonb_build_object('name', c.name, 'phone', c.phone, 'email', c.email, 'confirmed_at', c.confirmed_at)
                 from public.parent_contacts c where c.student_id = p_user),
    'subscription', (select to_jsonb(s) from public.subscriptions s where s.user_id = p_user),
    'payments', (
        select coalesce(jsonb_agg(jsonb_build_object(
          'id', y.id, 'created_at', y.created_at, 'paid_at', y.paid_at, 'amount_minor', y.amount_minor,
          'currency', y.currency, 'plan', y.plan, 'reference', y.reference, 'status', y.status,
          'refunded_at', y.refunded_at, 'refund_amount_minor', y.refund_amount_minor,
          'refund_reason', y.refund_reason, 'refund_reference', y.refund_reference,
          'refunded_by_name', (select r.full_name from public.profiles r where r.id = y.refunded_by))
          order by y.created_at desc), '[]'::jsonb)
        from public.payments y where y.user_id = p_user),
    'documents', (select coalesce(jsonb_agg(jsonb_build_object('id', d.id, 'doc_type', d.doc_type,
          'file_path', d.file_path, 'uploaded_at', d.uploaded_at) order by d.uploaded_at desc), '[]'::jsonb)
        from public.documents d where d.student_id = p_user),
    'saved', (select coalesce(jsonb_agg(jsonb_build_object('program_id', sp.program_id, 'saved_at', sp.created_at,
          'name', pr.name, 'level', pr.level, 'school', sc.name) order by sp.created_at desc), '[]'::jsonb)
        from public.saved_programs sp
        left join public.programs pr on pr.id = sp.program_id
        left join public.schools sc on sc.id = pr.school_id
        where sp.user_id = p_user),
    'history', (select coalesce(jsonb_agg(jsonb_build_object('id', l.id, 'at', l.at, 'action', l.action,
          'actor_role', l.actor_role, 'actor_name', (select r.full_name from public.profiles r where r.id = l.actor_id),
          'detail', l.detail) order by l.at desc), '[]'::jsonb)
        from public.audit_log l
        where l.target_user = p_user and (v_admin or l.actor_id = auth.uid()))
  );
end $function$;

create or replace function public.staff_update_profile(p_user uuid, p_full_name text, p_phone text)
 returns void language plpgsql security definer set search_path to '' as $function$
declare v_name text := btrim(coalesce(p_full_name, '')); v_phone text := btrim(coalesce(p_phone, '')); v_me int; v_target text;
begin
  if not public.is_staff() then raise exception 'Staff only'; end if;
  if v_name = '' or length(v_name) > 120 then raise exception 'Enter a name (up to 120 characters)'; end if;
  if length(regexp_replace(v_phone, '\D', '', 'g')) < 9 or length(v_phone) > 20 then raise exception 'Enter a valid phone number'; end if;
  v_me := public.my_staff_rank();
  select role into v_target from public.admin_users where user_id = p_user;
  if v_target is not null and p_user <> auth.uid() then
    if v_me = 1 then raise exception 'Support cannot edit staff accounts'; end if;
    if public.staff_rank(v_target) > v_me or (public.staff_rank(v_target) = 3 and v_me < 3) then
      raise exception 'You cannot edit someone with a higher role'; end if;
  end if;
  update public.profiles set full_name = v_name, phone = v_phone where id = p_user;
  if not found then raise exception 'Account not found'; end if;
  perform public.log_event('profile_updated_by_staff', p_user, jsonb_build_object('fields', jsonb_build_array('full_name', 'phone')));
end $function$;

-- 5. Team page. Admin and above can see it. Changes only to roles at or below your own,
--    never to an owner or super admin unless you are one, never the owner role itself, never yourself.
create or replace function public.admin_list_staff()
 returns table(user_id uuid, email text, full_name text, role text, created_at timestamptz)
 language plpgsql stable security definer set search_path to '' as $function$
begin
  if not public.is_admin() then raise exception 'Only an admin or above can see the team'; end if;
  return query
    select a.user_id, u.email::text, p.full_name, a.role, a.created_at
      from public.admin_users a
      join auth.users u on u.id = a.user_id
      left join public.profiles p on p.id = a.user_id
     order by case a.role when 'owner' then 0 when 'super_admin' then 1 when 'admin' then 2 else 3 end, a.created_at;
end $function$;

create or replace function public.admin_list_invites()
 returns table(email text, role text, created_at timestamptz)
 language plpgsql stable security definer set search_path to '' as $function$
begin
  if not public.is_admin() then raise exception 'Only an admin or above can see invites'; end if;
  return query select i.email, i.role, i.created_at from public.staff_invites i
    where i.claimed_at is null and i.cancelled_at is null order by i.created_at desc;
end $function$;

create or replace function public.admin_set_staff_role(p_email text, p_role text)
 returns void language plpgsql security definer set search_path to '' as $function$
declare v_target uuid; v_cur text; v_me int := public.my_staff_rank();
begin
  if v_me < 2 then raise exception 'Only an admin or above can change roles'; end if;
  if p_role not in ('super_admin', 'admin', 'support', 'none') then raise exception 'Bad role'; end if;
  if public.staff_rank(p_role) > v_me then raise exception 'You cannot give a role above your own'; end if;
  select id into v_target from auth.users where lower(email) = lower(btrim(p_email));
  if v_target is null then raise exception 'No account with that email. They must sign up first.'; end if;
  if v_target = auth.uid() then raise exception 'You cannot change your own role'; end if;
  select role into v_cur from public.admin_users where user_id = v_target;
  if v_cur = 'owner' then raise exception 'The owner cannot be changed here'; end if;
  if public.staff_rank(v_cur) > v_me then raise exception 'You cannot change someone with a higher role'; end if;
  if p_role = 'none' then
    delete from public.admin_users where user_id = v_target;
  else
    insert into public.admin_users (user_id, role) values (v_target, p_role)
      on conflict (user_id) do update set role = excluded.role;
  end if;
  perform public.log_event('staff_role_set', v_target, jsonb_build_object('role', p_role, 'old_role', v_cur));
end $function$;

create or replace function public.admin_invite_staff(p_email text, p_role text)
 returns text language plpgsql security definer set search_path to '' as $function$
declare v_email text := lower(btrim(coalesce(p_email, '')));
begin
  if public.my_staff_rank() < 2 then raise exception 'Only an admin or above can add staff'; end if;
  if p_role not in ('super_admin', 'admin', 'support') then raise exception 'Bad role'; end if;
  if public.staff_rank(p_role) > public.my_staff_rank() then raise exception 'You cannot give a role above your own'; end if;
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or length(v_email) > 200 then raise exception 'Enter a valid email address'; end if;
  if exists (select 1 from auth.users u where lower(u.email) = v_email) then
    perform public.admin_set_staff_role(v_email, p_role);
    return 'role_set';
  end if;
  insert into public.staff_invites (email, role, invited_by) values (v_email, p_role, auth.uid())
    on conflict (email) do update set role = excluded.role, invited_by = excluded.invited_by, created_at = now(), claimed_at = null, cancelled_at = null;
  perform public.log_event('staff_invited', null, jsonb_build_object('email', v_email, 'role', p_role));
  return 'invited';
end $function$;

create or replace function public.admin_cancel_invite(p_email text)
 returns void language plpgsql security definer set search_path to '' as $function$
declare v_role text;
begin
  if public.my_staff_rank() < 2 then raise exception 'Only an admin or above can cancel invites'; end if;
  select role into v_role from public.staff_invites where email = lower(btrim(p_email)) and claimed_at is null;
  if public.staff_rank(v_role) > public.my_staff_rank() then raise exception 'You cannot cancel an invite for a higher role'; end if;
  update public.staff_invites set cancelled_at = now() where email = lower(btrim(p_email)) and claimed_at is null;
  perform public.log_event('staff_invite_cancelled', null, jsonb_build_object('email', lower(btrim(p_email))));
end $function$;

create or replace function public.admin_delete_staff(p_user uuid)
 returns text language plpgsql security definer set search_path to '' as $function$
declare v_role text; v_result text := 'deleted';
begin
  if public.my_staff_rank() < 2 then raise exception 'Only an admin or above can delete staff'; end if;
  if p_user = auth.uid() then raise exception 'You cannot delete your own account'; end if;
  select role into v_role from public.admin_users where user_id = p_user;
  if v_role is null then raise exception 'That account is not a staff account'; end if;
  if public.staff_rank(v_role) = 3 then raise exception 'Owners and super admins cannot be deleted here'; end if;
  if public.staff_rank(v_role) > public.my_staff_rank() then raise exception 'You cannot delete someone with a higher role'; end if;
  perform public.log_event('staff_deleted', p_user, jsonb_build_object('role', v_role));
  begin
    if exists (select 1 from public.payments where user_id = p_user) or exists (select 1 from public.subscriptions where user_id = p_user) then
      raise exception 'has payment records';
    end if;
    delete from public.admin_users where user_id = p_user;
    delete from public.profiles where id = p_user;
    delete from auth.users where id = p_user;
  exception when others then
    delete from public.admin_users where user_id = p_user;
    update public.profiles set disabled_at = now(), disabled_reason = 'staff account closed' where id = p_user;
    update auth.users set banned_until = now() + interval '100 years' where id = p_user;
    v_result := 'disabled';
  end;
  return v_result;
end $function$;

-- 6. Role alert emails. Any change that gives admin or above (app, invite claim, or SQL) adds a row here.
--    The trigger then pokes the role-alerts edge function, which emails every owner and super admin
--    and marks the row sent. Poking it only makes it process rows already here, so the public key is enough.
create table if not exists public.staff_role_alerts (
  id bigint generated always as identity primary key,
  user_id uuid not null,
  email text,
  role text not null,
  old_role text,
  changed_by uuid,
  created_at timestamptz not null default now(),
  sent_at timestamptz,
  error text
);
alter table public.staff_role_alerts enable row level security; -- no policies: only the service role reads it

create or replace function public.staff_role_alert()
 returns trigger language plpgsql security definer set search_path to '' as $function$
declare v_by uuid := auth.uid(); v_email text;
begin
  if public.staff_rank(new.role) < 2 then return new; end if;
  if tg_op = 'UPDATE' and old.role is not distinct from new.role then return new; end if;
  select lower(u.email) into v_email from auth.users u where u.id = new.user_id;
  if v_by is null or v_by = new.user_id then -- claimed an invite: credit whoever invited them
    select i.invited_by into v_by from public.staff_invites i where i.email = v_email and i.claimed_at is not null
      order by i.claimed_at desc limit 1;
  end if;
  insert into public.staff_role_alerts (user_id, email, role, old_role, changed_by)
    values (new.user_id, v_email, new.role, case when tg_op = 'UPDATE' then old.role end, v_by);
  begin
    perform net.http_post(
      url := 'https://zzuoqdeeegzmgtuvspgz.supabase.co/functions/v1/role-alerts',
      headers := jsonb_build_object('Content-Type', 'application/json',
        'Authorization', 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inp6dW9xZGVlZWd6bWd0dXZzcGd6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTE1ODc4MDksImV4cCI6MjEwNzE2MzgwOX0.jwEB1H67AfZ8lBURcL470MGmKhZAvfK2gqJyja3sc7E'),
      body := '{}'::jsonb, timeout_milliseconds := 30000);
  exception when others then null; -- never block a role change because the email could not be queued
  end;
  return new;
end $function$;

-- 7. Support can open uploaded documents too (was admin only).
drop policy if exists "admin reads documents files" on storage.objects;
drop policy if exists "staff reads documents files" on storage.objects;
create policy "staff reads documents files" on storage.objects for select to authenticated
  using (bucket_id = 'documents' and (select public.is_staff()));

drop trigger if exists staff_role_alert on public.admin_users;
create trigger staff_role_alert after insert or update of role on public.admin_users
  for each row execute function public.staff_role_alert();

commit;

-- 8. Make Mary the owner and Edward super_admin (runs after the roles above exist).
--    Each change sends a role alert email to the owner and super admins.
update public.admin_users set role = 'super_admin'
 where user_id = (select id from auth.users where lower(email) = 'eaacquah@proton.me');
update public.admin_users set role = 'owner'
 where user_id = (select id from auth.users where lower(email) = 'maryalorh@gmail.com');

-- Check: should show Mary owner, Edward super_admin, Caleb admin.
select u.email, a.role from public.admin_users a join auth.users u on u.id = a.user_id order by public.staff_rank(a.role) desc, u.email;
