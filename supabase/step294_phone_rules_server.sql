-- step294: phone number rules on the server (7 Dec 2026)
-- Same rules as src/lib/phone.js (website) and mobile/src/lib/phone.js (app):
--   Ghana: 10 digits starting with 0, stored as 0XXXXXXXXX. +233 / 233 / 00233 plus 9 digits is stored as 0 plus 9 digits.
--   Other countries: + and 8 to 15 digits, stored as +digits.
-- Spaces, dashes, dots and brackets are allowed when typing and removed when saving.
-- A trigger on profiles and parent_contacts cleans the number when it is NEW or CHANGED, and refuses a number that
-- breaks the rules. Numbers already saved are not touched until someone changes them.
-- This covers every way a number is saved: sign-up (handle_new_user), Profile saves, staff edits (staff_update_profile)
-- and staff-created students (staff-users function).
-- Schema change: needs the owner's approval. Run once in the Supabase SQL editor. Safe to run twice.

create or replace function public.normalize_phone(raw text)
returns text
language plpgsql
immutable
set search_path to ''
as $$
declare s text := btrim(coalesce(raw, '')); d text; rest text; plus boolean;
begin
  if s = '' then return null; end if;
  if s ~ '[^0-9\s()+\-.]' then
    raise exception 'A phone number can only have digits, spaces and a + at the start.' using errcode = '22023';
  end if;
  plus := left(s, 1) = '+' or left(s, 2) = '00';
  d := regexp_replace(s, '\D', '', 'g');
  if left(s, 2) = '00' then d := substr(d, 3); end if;
  if plus or left(d, 3) = '233' then
    if left(d, 3) = '233' then
      rest := substr(d, 4);
      if length(rest) = 10 and left(rest, 1) = '0' then rest := substr(rest, 2); end if;
      if length(rest) <> 9 or left(rest, 1) = '0' then
        raise exception 'A Ghana number after +233 must have 9 digits, like +233 24 123 4567.' using errcode = '22023';
      end if;
      return '0' || rest;
    end if;
    if length(d) < 8 or length(d) > 15 then
      raise exception 'An international number must have 8 to 15 digits after the +.' using errcode = '22023';
    end if;
    return '+' || d;
  end if;
  if length(d) <> 10 or left(d, 1) <> '0' then
    raise exception 'A Ghana phone number must have 10 digits and start with 0, like 024 123 4567.' using errcode = '22023';
  end if;
  return d;
end $$;

create or replace function public.clean_phone_column()
returns trigger
language plpgsql
set search_path to ''
as $$
begin
  if tg_op = 'INSERT' or new.phone is distinct from old.phone then
    new.phone := public.normalize_phone(new.phone);
  end if;
  return new;
end $$;

drop trigger if exists clean_phone on public.profiles;
create trigger clean_phone before insert or update of phone on public.profiles
  for each row execute function public.clean_phone_column();

drop trigger if exists clean_phone on public.parent_contacts;
create trigger clean_phone before insert or update of phone on public.parent_contacts
  for each row execute function public.clean_phone_column();

-- Check after running (expect 2 rows, one per table):
-- select c.relname, t.tgname from pg_trigger t join pg_class c on c.oid = t.tgrelid where t.tgname = 'clean_phone';
