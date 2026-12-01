-- step292: Telegram alerts for payments and refunds. APPLIED 1 Dec 2026. Needs step291.
-- Sends the plan and amount only: no name, email, reference or refund reason.
-- The trigger catches every error of its own, so it can never block or undo a payment or a refund.
-- Safe to run more than once.

begin;

create or replace function public.telegram_payment_alert()
 returns trigger language plpgsql security definer set search_path to '' as $$
declare v_title text; v_minor int;
begin
  begin
    if new.status is not distinct from old.status then return null; end if;
    v_title := case new.status when 'success' then '🟢 Payment received' when 'refunded' then '🔵 Payment refunded'
      when 'partially_refunded' then '🔵 Payment partly refunded' when 'failed' then '🟠 Payment could not be started' end;
    if v_title is null then return null; end if;
    v_minor := case when new.status in ('refunded', 'partially_refunded') then new.refund_amount_minor else new.amount_minor end;
    perform public.telegram_enqueue('pay:' || new.id || ':' || new.status,
      v_title || chr(10) || coalesce(new.currency, '') || ' ' || coalesce(to_char(v_minor / 100.0, 'FM999,999,990.00'), '?') || ', plan: ' || coalesce(new.plan, 'unknown'));
  exception when others then raise warning 'telegram_payment_alert queue: %', sqlstate; return null;
  end;
  begin
    -- Only sent if this transaction commits. Its own block, so if it fails the alert stays queued and the 5 minute job sends it.
    perform net.http_post(
      url := 'https://zzuoqdeeegzmgtuvspgz.supabase.co/functions/v1/telegram-alerts',
      headers := '{"Content-Type":"application/json"}'::jsonb, body := '{}'::jsonb, timeout_milliseconds := 60000);
  exception when others then raise warning 'telegram_payment_alert send: %', sqlstate;
  end;
  return null;
end $$;
revoke all on function public.telegram_payment_alert() from public, anon, authenticated;

drop trigger if exists telegram_payment_alert on public.payments;
create trigger telegram_payment_alert after update of status on public.payments
  for each row execute function public.telegram_payment_alert();

commit;

-- Remove: drop trigger telegram_payment_alert on public.payments; drop function public.telegram_payment_alert();
