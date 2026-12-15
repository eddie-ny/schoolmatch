-- STEP 307 (written 15 Dec 2026, NOT applied): age and gender numbers for the admin page.
-- Adds one read-only function, admin_age_gender(). Staff only. Changes no table and no data.
-- Counts every account that is not in the trash (same people as the Sign-ups list).
-- Age comes from date_of_birth (asked at sign-up). Gender is only known if the student set it on Profile,
-- so "Not given" is shown as its own group.

create or replace function public.admin_age_gender() returns jsonb language plpgsql stable security definer set search_path = '' as $f$
begin
  if not public.is_staff() then raise exception 'Staff only'; end if;
  return (
    with p as (
      select case
               when date_of_birth is null then 'Not given'
               when extract(year from age(current_date, date_of_birth)) < 18 then 'Under 18'
               when extract(year from age(current_date, date_of_birth)) <= 20 then '18 to 20'
               when extract(year from age(current_date, date_of_birth)) <= 24 then '21 to 24'
               when extract(year from age(current_date, date_of_birth)) <= 29 then '25 to 29'
               else '30 and over' end as band,
             case gender when 'female' then 'Female' when 'male' then 'Male' else 'Not given' end as g
      from public.profiles where trashed_at is null)
    select jsonb_build_object(
      'byAge', (select coalesce(jsonb_agg(jsonb_build_object('label', b.band, 'n', (select count(*) from p where p.band = b.band)) order by b.o), '[]'::jsonb)
                from (values ('Under 18', 1), ('18 to 20', 2), ('21 to 24', 3), ('25 to 29', 4), ('30 and over', 5), ('Not given', 6)) b(band, o)),
      'byGender', (select coalesce(jsonb_agg(jsonb_build_object('label', x.g, 'n', (select count(*) from p where p.g = x.g)) order by x.o), '[]'::jsonb)
                   from (values ('Female', 1), ('Male', 2), ('Not given', 3)) x(g, o)))
  );
end $f$;

revoke all on function public.admin_age_gender() from public, anon;
grant execute on function public.admin_age_gender() to authenticated;
