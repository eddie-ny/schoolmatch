-- step289: SMS through Hubtel (30 Nov 2026).
-- 1. sms_log: one row per SMS attempt (who, which kind, masked number, ok or the error). Staff can read it; only the server writes.
-- 2. verify_codes: 6-digit codes sent by SMS (sign-up or later from Profile) or by email (Profile, for accounts opened by phone).
--    One open code per person per channel. Only a hash is kept. Server only.
-- 3. phone_confirm_target(email): lets the contact-confirm function find an unconfirmed sign-up by email. Server only.
-- 4. If a person changes the phone on their profile, phone_verified goes back to false.
-- Safe to run more than once.

begin;

create table if not exists public.sms_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  user_id uuid references auth.users(id) on delete set null,
  kind text not null,
  to_masked text,
  ok boolean not null,
  message_id text,
  error text
);
create index if not exists sms_log_at_idx on public.sms_log (at desc);
alter table public.sms_log enable row level security;
revoke all on public.sms_log from anon, authenticated;
grant select on public.sms_log to authenticated;
drop policy if exists "staff read sms log" on public.sms_log;
create policy "staff read sms log" on public.sms_log for select to authenticated using (public.is_staff());

create table if not exists public.verify_codes (
  user_id uuid not null references auth.users(id) on delete cascade,
  channel text not null check (channel in ('email', 'phone')),
  target text not null,
  code_hash text not null,
  expires_at timestamptz not null,
  attempts int not null default 0,
  last_sent_at timestamptz not null default now(),
  day_start timestamptz not null default now(),
  sends_today int not null default 1,
  primary key (user_id, channel)
);
alter table public.verify_codes enable row level security;
revoke all on public.verify_codes from anon, authenticated;

create or replace function public.phone_confirm_target(p_email text)
returns table (user_id uuid, phone text, email_confirmed_at timestamptz, created_at timestamptz)
language sql stable security definer set search_path = public, auth as $$
  select u.id, p.phone, u.email_confirmed_at, u.created_at
  from auth.users u join public.profiles p on p.id = u.id
  where lower(u.email) = lower(trim(p_email))
  limit 1
$$;
revoke all on function public.phone_confirm_target(text) from public, anon, authenticated;
grant execute on function public.phone_confirm_target(text) to service_role;

create or replace function public.reset_phone_verified()
returns trigger language plpgsql set search_path = public as $$
begin
  if new.phone is distinct from old.phone then new.phone_verified := false; end if;
  return new;
end $$;
drop trigger if exists trg_profiles_phone_changed on public.profiles;
create trigger trg_profiles_phone_changed before update of phone on public.profiles
  for each row execute function public.reset_phone_verified();

commit;

-- Check (should return 3 rows: sms_log, verify_codes, and the function):
select 'table' as what, relname as name from pg_class where relname in ('sms_log', 'verify_codes') and relnamespace = 'public'::regnamespace
union all
select 'function', proname from pg_proc where proname = 'phone_confirm_target';
