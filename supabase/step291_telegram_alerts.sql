-- step291: Telegram alerts. APPLIED 1 Dec 2026. Setup: docs/TELEGRAM-ALERTS.md
--
-- 1. telegram_outbox: alerts waiting to be sent. The same key is queued once, so repeats do not flood the chat.
-- 2. telegram_enqueue, telegram_claim, telegram_done: used by the telegram-alerts function (service role only).
-- 3. telegram_check(): every 5 minutes, queues failures it finds and calls the function.
-- At most 10 messages a run and 30 an hour. No names, emails, phone numbers or grades are ever queued.
-- Query timeouts cannot be seen from SQL; those come from Sentry.
-- Safe to run more than once. Deploy the function BEFORE running this.

begin;

create table if not exists public.telegram_outbox (
  id bigint generated always as identity primary key,
  key text not null unique,
  body text not null,
  url text,
  created_at timestamptz not null default now(),
  claimed_at timestamptz,
  sent_at timestamptz,
  attempts int not null default 0,
  error text
);
alter table public.telegram_outbox enable row level security; -- no policies: server only
revoke all on public.telegram_outbox from public, anon, authenticated;

create or replace function public.telegram_enqueue(p_key text, p_body text, p_url text default null)
 returns void language sql security definer set search_path to '' as $$
  insert into public.telegram_outbox (key, body, url) values (left(p_key, 200), left(p_body, 1000), left(p_url, 500))
  on conflict (key) do nothing;
$$;

-- Hands each row to one caller only. A row whose sender died is handed out again after 5 minutes. 5 tries, 24 hours, then it is dropped.
create or replace function public.telegram_claim()
 returns table (id bigint, body text, url text) language plpgsql security definer set search_path to '' as $$
declare v_room int;
begin
  perform pg_advisory_xact_lock(hashtext('telegram_claim'));
  select 30 - count(*) into v_room from public.telegram_outbox o where o.claimed_at > now() - interval '1 hour';
  return query
    update public.telegram_outbox o set claimed_at = now(), attempts = o.attempts + 1
     where o.id in (
       select x.id from public.telegram_outbox x
        where x.sent_at is null and x.attempts < 5 and x.created_at > now() - interval '24 hours'
          and (x.claimed_at is null or x.claimed_at < now() - interval '5 minutes')
        order by x.id limit least(10, greatest(v_room, 0)))
    returning o.id, o.body, o.url;
end $$;

create or replace function public.telegram_done(p_id bigint, p_error text default null)
 returns void language sql security definer set search_path to '' as $$
  update public.telegram_outbox set sent_at = case when p_error is null then now() end, error = left(p_error, 200) where id = p_id;
$$;

create or replace function public.telegram_check()
 returns void language plpgsql security definer set search_path to '' as $$
declare v_day text := to_char(now(), 'YYYY-MM-DD'); v_hour text := to_char(now(), 'YYYY-MM-DD HH24'); v_n bigint; r record;
begin
  -- Each check stands alone: one that fails must not stop the others or the sending.
  begin -- scheduled jobs that failed
    for r in select j.jobname as name, count(*) as n from cron.job_run_details d join cron.job j using (jobid)
              where d.status = 'failed' and d.start_time > now() - interval '1 hour' group by j.jobname loop
      perform public.telegram_enqueue('job:' || r.name || ':' || v_hour, '🟠 Scheduled job failed' || chr(10) || r.name || ' (' || r.n || ' in the last hour)');
    end loop;
  exception when others then raise warning 'telegram_check jobs: %', sqlstate; end;

  begin -- calls from the database to edge functions (pg_net does not keep the address, so it cannot say which one)
    select count(*) into v_n from net._http_response h where h.created > now() - interval '15 minutes' and (h.timed_out or h.error_msg is not null or h.status_code >= 400);
    if v_n > 0 then
      perform public.telegram_enqueue('http:' || v_hour, '🟠 A scheduled function call failed' || chr(10) || v_n || ' in the last 15 minutes (purge-trash, plan-reminders, role-alerts or telegram-alerts)');
    end if;
  exception when others then raise warning 'telegram_check http: %', sqlstate; end;

  begin -- queries running for over 2 minutes
    select count(*) into v_n from pg_catalog.pg_stat_activity a where a.state = 'active' and a.backend_type = 'client backend'
       and a.pid <> pg_catalog.pg_backend_pid() and a.query_start < now() - interval '2 minutes';
    if v_n > 0 then perform public.telegram_enqueue('slow:' || v_hour, '🟠 Database query stuck' || chr(10) || v_n || ' running for over 2 minutes'); end if;
  exception when others then raise warning 'telegram_check slow: %', sqlstate; end;

  begin -- catalogue refresh not happening (step290)
    if exists (select 1 from public.catalogue_changes c where c.at < now() - interval '90 minutes') then
      perform public.telegram_enqueue('stale:' || v_day, '🟠 Catalogue not refreshing' || chr(10) || 'Changes have waited over 90 minutes');
    end if;
  exception when others then raise warning 'telegram_check stale: %', sqlstate; end;

  begin -- someone was made admin or above (no name: the email alert has it)
    for r in select s.id, s.role from public.staff_role_alerts s where s.created_at > now() - interval '1 hour' loop
      perform public.telegram_enqueue('role:' || r.id, '🟣 Team role change' || chr(10) || 'Someone was given the ' || replace(r.role, '_', ' ') || ' role. If you did not expect this, check the Team page.', 'https://jambaconsult.com/login');
    end loop;
  exception when others then raise warning 'telegram_check roles: %', sqlstate; end;

  delete from public.telegram_outbox o where o.created_at < now() - interval '30 days';

  perform net.http_post(
    url := 'https://zzuoqdeeegzmgtuvspgz.supabase.co/functions/v1/telegram-alerts',
    headers := '{"Content-Type":"application/json"}'::jsonb, body := '{}'::jsonb, timeout_milliseconds := 60000);
end $$;

revoke all on function public.telegram_enqueue(text, text, text), public.telegram_claim(), public.telegram_done(bigint, text), public.telegram_check() from public, anon, authenticated;
grant execute on function public.telegram_enqueue(text, text, text), public.telegram_claim(), public.telegram_done(bigint, text) to service_role;

select cron.schedule('telegram-alerts', '*/5 * * * *', 'select public.telegram_check()');

commit;

notify pgrst, 'reload schema';

-- Pause:  select cron.unschedule('telegram-alerts');
-- Remove: the line above, then
--   drop function public.telegram_check(), public.telegram_done(bigint, text), public.telegram_claim(), public.telegram_enqueue(text, text, text); drop table public.telegram_outbox;
