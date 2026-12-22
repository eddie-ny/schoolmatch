-- step328: a small answer for the scholarship rules (22 Dec 2026). APPLIED 22 Dec 2026 after the owner's yes.
--
-- Why: a crowd test on a private copy showed that member_catalogue() (step327) still sends 0.9 MB on every signed-in visit,
-- mostly long scholarship texts that only the scholarship page shows. This sends the rules the lists need, about 0.09 MB.
-- The website reads the long texts of one scholarship when that page is opened.
--
-- Runs as the caller (security invoker), so row level security still decides: nothing comes back without full access.
-- It only adds a function: no table, policy or data changes. Apply BEFORE releasing the website that uses it.
-- member_catalogue() stays, because pages that are already open still use it.
-- Safe to run more than once. Undo (after the old website is back): drop function public.member_scholarship_rules();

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

commit;

-- The API must learn the new function.
notify pgrst, 'reload schema';
