# Telegram alerts

Alerts go to a Telegram bot, as an extra to the existing emails. Code: `supabase/functions/telegram-alerts`, `supabase/step291_telegram_alerts.sql`.

| Alert | From |
|---|---|
| New or returning app error, including query timeouts | Sentry webhook |
| Scheduled job failed, function call failed, query stuck over 2 minutes, catalogue not refreshing | Check in the database every 5 minutes |
| Someone was given admin or above | `staff_role_alerts` (step286) |

Messages carry no names, emails, phone numbers or grades. The same problem is sent at most once an hour. At most 30 messages an hour.
If Supabase itself is down, nothing here can send. Use an outside monitor (for example UptimeRobot) for that.

## Set up, in this order

1. Secret `TELEGRAM_BOT_TOKEN` in Supabase (Edge Functions, Secrets). Never put it in chat or in this public repo. If it leaks, use /revoke in @BotFather.
2. Deploy `telegram-alerts` with verify_jwt **off**.
3. Run step291 in the SQL editor.
4. Send `/start` to the bot (in a group: `/start@YourBotName`). Within 5 minutes it answers with the chat ID.
5. Save that as the secret `TELEGRAM_CHAT_ID`. From then on it stops answering `/start`.
6. Test: `select public.telegram_enqueue('test:' || now(), 'Test alert'); select public.telegram_check();` in the SQL editor.
7. Sentry: Settings, Custom Integrations, create an internal integration.
   - Webhook URL: `https://zzuoqdeeegzmgtuvspgz.supabase.co/functions/v1/telegram-alerts/sentry`
   - Issue & Event permission: Read. Turn on "Alert Rule Action" and the "issue" webhook.
   - Save its **Client Secret** as the Supabase secret `SENTRY_WEBHOOK_SECRET`.

Pause: `select cron.unschedule('telegram-alerts');`
