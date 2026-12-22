-- step328 TEST: run this first. It creates the function, checks it for real accounts and rolls everything back.
-- It changes nothing and shows no personal data. Good result: "TEST PASSED, rolled back" as an error message.

begin;

create or replace function public.member_scholarship_rules()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $function$
  select coalesce(jsonb_agg(jsonb_strip_nulls(to_jsonb(x))), '[]'::jsonb) from (
    select c.id, c.level, c.field, c.min_aggregate, c.min_sat, c.deadline from public.scholarships c) x;
$function$;

revoke all on function public.member_scholarship_rules() from public, anon;
grant execute on function public.member_scholarship_rules() to authenticated;

do $test$
declare
  u record; j jsonb; may boolean; n int := 0; n_full int := 0; n_sch int; want jsonb;
begin
  select count(*), jsonb_object_agg(id, jsonb_build_array(level, field, min_aggregate, min_sat, deadline)) into n_sch, want from public.scholarships;
  for u in select p.id from public.profiles p order by (exists (select 1 from public.admin_users a where a.user_id = p.id)) desc, p.trial_ends_at desc nulls last limit 60
  loop
    perform set_config('request.jwt.claims', jsonb_build_object('sub', u.id, 'role', 'authenticated', 'aal', 'aal1')::text, true);
    execute 'set local role authenticated';
    may := public.has_full_access();
    j := public.member_scholarship_rules();
    execute 'reset role';
    if jsonb_array_length(j) <> (case when may then n_sch else 0 end) then raise exception 'TEST FAILED: the list does not follow the access rule'; end if;
    if exists (select 1 from jsonb_array_elements(j) x
                where want->(x->>'id') is distinct from jsonb_build_array(x->'level', x->'field', x->'min_aggregate', x->'min_sat', x->'deadline'))
      then raise exception 'TEST FAILED: a rule differs from the table'; end if;
    n := n + 1; n_full := n_full + may::int;
  end loop;
  if n_full = 0 then raise exception 'TEST FAILED: no account with full access to compare'; end if;
  if has_function_privilege('anon', 'public.member_scholarship_rules()', 'execute') then raise exception 'TEST FAILED: visitors can call the new function'; end if;
  raise exception 'TEST PASSED, rolled back. Accounts checked: % (full access %), scholarships: %', n, n_full, n_sch;
end $test$;

rollback;
