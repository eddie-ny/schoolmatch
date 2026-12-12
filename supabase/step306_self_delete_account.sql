-- step306: "Delete my account" really deletes (needed for Google Play and the App Store).
-- NOT YET APPLIED. Needs the owner's approval before it runs on the live database.
--
-- Today a student's own "Close account" (app and website) only disables the account; nothing is ever erased.
-- Apple guideline 5.1.1(v) and Google Play's account deletion rule both need real deletion started by the user.
--
-- What changes
--  * close_my_account now puts the account in the existing 7-day Trash (step223), like a staff Delete:
--    signed out everywhere, blocked, hidden. trashed_by is the person themselves, which marks it as their own request.
--    A super admin can still Restore it within 7 days if the person contacts Jamba.
--  * After 7 days the hourly purge-trash job erases it as today (erase_account). For accounts the person deleted
--    themselves, the Archive copy is then cut down straight away with the step293 "Delete permanently" core:
--    name, email, phone, profile, parent contact, results, subscription and the documents list are dropped.
--    Kept: payment records (owner's rule, legal), the bare archive row with dates, the audit log, and the
--    trial_ledger phone hash (a one-way hash that stops a second free trial). Uploaded files are removed by
--    purge-trash as today. No edge function change.
--  * A super admin (role owner) cannot delete their own account this way (erase_account refuses owners, so the
--    hourly purge would fail on it forever).
--
-- Safe to run more than once. Optional check afterwards: step306_self_delete_account_TEST.sql (rolls itself back).

begin;

create or replace function public.close_my_account()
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
end $function$;
revoke all on function public.close_my_account() from public, anon;
grant execute on function public.close_my_account() to authenticated;

-- Same as step223, plus: if the person deleted their own account, cut the Archive copy down right away.
create or replace function public.purge_trashed_account(p_user uuid)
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
end $function$;
revoke all on function public.purge_trashed_account(uuid) from public, anon, authenticated;
grant execute on function public.purge_trashed_account(uuid) to service_role;

commit;
