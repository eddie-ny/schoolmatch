-- step293 TEST (optional). Run AFTER step293_purge_archived.sql, as one run in the Supabase SQL editor.
-- It makes a fake archive entry, deletes it permanently, checks the result and that public.payments did
-- not change, then rolls everything back. Nothing is kept. If a check fails you get an error starting
-- with FAIL; if all is well the run finishes without an error.

begin;
do $test$
declare v_id bigint; v_paths text[]; v_row public.deleted_accounts%rowtype;
        v_pay_before text; v_pay_after text; v_fake uuid := gen_random_uuid();
begin
  select md5(coalesce(string_agg(to_jsonb(p)::text, '' order by p.id), '')) into v_pay_before from public.payments p;
  insert into public.deleted_accounts (original_user_id, email, full_name, phone, staff_role, snapshot)
  values (v_fake, 'test@example.com', 'Test Person', '0200000000', null, jsonb_build_object(
    'profile', jsonb_build_object('full_name', 'Test Person'),
    'parent_contact', jsonb_build_object('name', 'Test Parent'),
    'results', '[{"id":1,"grades":[]}]'::jsonb,
    'subscription', jsonb_build_object('plan', '1y'),
    'payments', '[{"id":"p1","amount_minor":1000,"reference":"ref-1"}]'::jsonb,
    'documents', '[{"doc_type":"transcript","file_path":"x/a.pdf"},{"doc_type":"id","file_path":"x/b.pdf"}]'::jsonb,
    'saved_programs', 3))
  returning id into v_id;

  v_paths := public.purge_archived_core(v_id, null, 'test');
  select * into v_row from public.deleted_accounts where id = v_id;

  if v_paths is distinct from array['x/a.pdf', 'x/b.pdf'] then raise exception 'FAIL paths: %', v_paths; end if;
  if v_row.email is not null or v_row.full_name is not null or v_row.phone is not null then raise exception 'FAIL: contact kept'; end if;
  if v_row.snapshot->'payments' <> '[{"id":"p1","amount_minor":1000,"reference":"ref-1"}]'::jsonb then raise exception 'FAIL: payments copy changed'; end if;
  if v_row.snapshot ?| array['profile','parent_contact','results','subscription','documents','saved_programs'] then raise exception 'FAIL: personal data kept'; end if;
  if not v_row.snapshot ? 'purged_at' then raise exception 'FAIL: no purged_at'; end if;
  begin
    perform public.purge_archived_core(v_id, null, 'again');
    raise exception 'FAIL: second purge allowed';
  exception when raise_exception then
    if sqlerrm like 'FAIL%' then raise; end if;
  end;
  select md5(coalesce(string_agg(to_jsonb(p)::text, '' order by p.id), '')) into v_pay_after from public.payments p;
  if v_pay_before <> v_pay_after then raise exception 'FAIL: public.payments changed'; end if;
  raise notice 'step293 test passed';
end $test$;
rollback;
