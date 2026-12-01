# Telegram alerts

Alerts go to a Telegram bot, as an extra to the existing emails. Code: `supabase/functions/telegram-alerts`, `supabase/step291_telegram_alerts.sql`, `supabase/step292_telegram_payments.sql`.

| Alert | From |
|---|---|
| New or returning app error, including query timeouts | Sentry webhook |
| Scheduled job failed, function call failed, query stuck over 2 minutes, catalogue not refreshing | Check in the database every 5 minutes |
| Someone was given admin or above | `staff_role_alerts` (step286) |
| Payment received, refunded, or could not be started (plan and amount only) | Trigger on `payments` (step292) |
| Live or preview build failed (Vercel project jamba) | GitHub webhook |
| jambaconsult.com not answering, and answering again | Sentry uptime monitor, alert "Telegram: site down" |

Messages carry no names, emails, phone numbers or grades. Repeats are limited: most checks to once an hour, repeated Sentry errors by the alert rule in Sentry. At most 30 messages an hour.
If Supabase itself is down, nothing here can send. Use an outside monitor (for example UptimeRobot) for that. The site-down alert watches the website on Vercel, not Supabase.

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
8. Payments: run step292 in the SQL editor.
9. Builds: in GitHub, repository Settings, Webhooks, Add webhook.
   - Payload URL: `https://zzuoqdeeegzmgtuvspgz.supabase.co/functions/v1/telegram-alerts/github`
   - Content type: `application/json`
   - Secret: a long random password, also saved in Supabase as `GITHUB_WEBHOOK_SECRET`.
   - Let me select individual events: tick **Statuses** only, untick Pushes.

Pause: `select cron.unschedule('telegram-alerts');`
