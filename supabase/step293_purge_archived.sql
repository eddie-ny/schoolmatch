-- step293: "Delete permanently" for an Archive entry (owner and super_admin only).
-- NOT YET APPLIED. Needs the owner's approval before it runs on the live database.
--
-- Asked by the owner on 2 Dec 2026; rule from 4 Dec 2026: financial records are never deleted or changed.
--
-- Design (the simplest that keeps the money side whole):
--   * public.payments is NOT touched at all. Every payment row of the person stays exactly as it is,
--     including payer_email, payer_name, amounts, references and refund fields. Nothing is anonymised.
--   * The public.deleted_accounts row is KEPT as a small tombstone, so the archive still shows that an
--     account existed, when it was deleted and which payments it had. On that row:
--       - email, full_name and phone are cleared (null). The payment rows still carry payer_email/payer_name.
--       - snapshot becomes only { payments: <the payments copy, unchanged>, purged_at, purged_by }.
--         Profile, parent contact, results and grades, subscription, documents list and the saved
--         programme count are dropped.
--       - id, original_user_id, staff_role, deleted_at and deleted_by stay (no personal details in them;
--         original_user_id is what ties the row to the kept payments copy).
--   * The function returns the storage paths that were listed under "documents", so the caller
--     (edge function staff-users/purge-archived) can remove any files still left in the private
--     "documents" bucket. Files cannot be removed from SQL.
--   * The action is logged with public.log_event('archive_purged', <original user id>, {archive_id, reason,
--     files, payments_kept}). No name, email, phone or other personal data goes into the log. Staff are
--     asked in the app not to write the person's name in the reason.
--
-- Not touched on purpose: audit_log (history of what staff did), trial_ledger (phone hash that stops a
-- second free trial; see step13), payments (owner's rule).
--
-- Run the whole file once in the Supabase SQL editor. Optional check afterwards:
-- step293_purge_archived_TEST.sql (rolls itself back, keeps nothing).

begin;

-- Core: does the work. No permission check, so it is not callable from the website (no grants).
create or replace function public.purge_archived_core(p_id bigint, p_by uuid, p_reason text)
 returns text[] language plpgsql security definer set search_path to '' as $function$
declare v_row public.deleted_accounts%rowtype; v_paths text[];
begin
  select * into v_row from public.deleted_accounts where id = p_id for update;
  if not found then raise exception 'Archive entry not found'; end if;
  if v_row.snapshot ? 'purged_at' then raise exception 'This entry was already deleted permanently'; end if;

  select coalesce(array_agg(d->>'file_path') filter (where coalesce(d->>'file_path', '') <> ''), '{}')
    into v_paths
    from jsonb_array_elements(case when jsonb_typeof(v_row.snapshot->'documents') = 'array'
                                   then v_row.snapshot->'documents' else '[]'::jsonb end) d;

  update public.deleted_accounts
     set email = null, full_name = null, phone = null,
         snapshot = jsonb_build_object(
           'payments', coalesce(v_row.snapshot->'payments', '[]'::jsonb),
           'purged_at', now(),
           'purged_by', p_by)
   where id = p_id;

  perform public.log_event('archive_purged', v_row.original_user_id, jsonb_build_object(
    'archive_id', p_id,
    'reason', p_reason,
    'files', coalesce(array_length(v_paths, 1), 0),
    'payments_kept', jsonb_array_length(coalesce(v_row.snapshot->'payments', '[]'::jsonb))));
  return v_paths;
end $function$;
revoke all on function public.purge_archived_core(bigint, uuid, text) from public, anon, authenticated;

-- What the app calls (through the staff-users edge function, as the signed-in staff member).
create or replace function public.admin_purge_archived(p_id bigint, p_reason text)
 returns text[] language plpgsql security definer set search_path to '' as $function$
declare v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
begin
  if not public.is_owner() then raise exception 'Only an owner or super admin can delete archive entries permanently'; end if;
  if v_reason is null then raise exception 'Give a reason'; end if;
  if length(v_reason) > 500 then raise exception 'Keep the reason under 500 characters'; end if;
  return public.purge_archived_core(p_id, auth.uid(), v_reason);
end $function$;
revoke all on function public.admin_purge_archived(bigint, text) from public, anon;
grant execute on function public.admin_purge_archived(bigint, text) to authenticated;

commit;
