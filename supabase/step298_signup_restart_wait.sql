-- STEP 298 (NOT RUN YET. Needs the owner's approval. Run in the Supabase SQL editor, project "Pathfinder".)
-- Security audit 7 Dec 2026, finding 1.
-- Problem: discard_unconfirmed_signup (step176) can be called by anyone without signing in. Anyone who types or
-- sends the email of a person who is part way through sign-up deletes that unfinished sign-up, and the code that
-- person was sent stops working. Done over and over, it stops them from ever signing up.
-- Fix: an unfinished sign-up is only cleared once it is at least 30 minutes old. A newer one is kept, and the function
-- returns the time from which a fresh start is allowed, so the sign-up page can tell the person what happens.
-- Trade-off (owner agreed 7 Dec): someone who signs up again within 30 minutes keeps the details AND the password from
-- the first try (Supabase never changes an unconfirmed account on a repeat sign-up). Name, phone and password can be
-- changed in Settings after confirming. Date of birth and parent details cannot, so the page tells them to wait.
-- The return type changes from void to timestamptz, so the function is dropped and created again.
-- Old website and app versions ignore the returned value, so they keep working.

begin;

drop function if exists public.discard_unconfirmed_signup(text);

create function public.discard_unconfirmed_signup(p_email text)
returns timestamptz
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_created timestamptz;
begin
  select id, created_at into v_id, v_created from auth.users
   where lower(email) = lower(trim(p_email)) and email_confirmed_at is null;
  if v_id is null then return null; end if;
  if exists (select 1 from public.subscriptions where user_id = v_id)
     or exists (select 1 from public.payments where user_id = v_id) then return null; end if;
  -- Started less than 30 minutes ago: keep it, and say when a fresh start is allowed.
  if v_created > now() - interval '30 minutes' then
    return v_created + interval '30 minutes';
  end if;
  delete from public.trial_ledger where user_id = v_id;
  delete from public.parent_confirmations where student_id = v_id;
  delete from public.profiles where id = v_id;
  delete from auth.users where id = v_id;
  return null;
end;
$$;

revoke all on function public.discard_unconfirmed_signup(text) from public;
grant execute on function public.discard_unconfirmed_signup(text) to anon, authenticated;

commit;

-- Check (should return one row: returns = 'timestamp with time zone', anon_can_run = true):
select pg_get_function_result('public.discard_unconfirmed_signup(text)'::regprocedure) as returns,
       has_function_privilege('anon', 'public.discard_unconfirmed_signup(text)', 'execute') as anon_can_run;
