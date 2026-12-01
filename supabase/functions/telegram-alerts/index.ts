// Telegram alerts (step291). Setup: docs/TELEGRAM-ALERTS.md
//   POST /telegram-alerts          sends the alerts waiting in public.telegram_outbox. Called every 5 minutes by the database.
//                                  Sends only what is already queued, so it needs no key.
//   POST /telegram-alerts/sentry   Sentry webhook, sent on at once. Refused unless the signature matches SENTRY_WEBHOOK_SECRET.
//   POST /telegram-alerts/github   GitHub webhook (failed Vercel builds). Refused unless signed with GITHUB_WEBHOOK_SECRET.
// Deploy with verify_jwt false (Sentry and GitHub have no Supabase key).
// Secrets: TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID, SENTRY_WEBHOOK_SECRET, GITHUB_WEBHOOK_SECRET.
import { createClient } from 'npm:@supabase/supabase-js@2'
import { handle } from './core.ts'

declare const EdgeRuntime: { waitUntil: (work: Promise<unknown>) => void }

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
const env = (k: string) => (Deno.env.get(k) ?? '').trim()

Deno.serve(async (req) => {
  try {
    return await handle(req, {
      token: env('TELEGRAM_BOT_TOKEN'),
      chatId: env('TELEGRAM_CHAT_ID'),
      sentrySecret: env('SENTRY_WEBHOOK_SECRET'),
      githubSecret: env('GITHUB_WEBHOOK_SECRET'),
      fetch,
      enqueue: async (key, body, url) => {
        const { error } = await db.rpc('telegram_enqueue', { p_key: key, p_body: body, p_url: url })
        if (error) throw error
      },
      claim: async () => {
        const { data, error } = await db.rpc('telegram_claim')
        if (error) throw error
        return data ?? []
      },
      done: async (id, message) => {
        const { error } = await db.rpc('telegram_done', { p_id: id, p_error: message })
        if (error) throw error
      },
      later: (work) => EdgeRuntime.waitUntil(work),
    })
  } catch (e) {
    console.error('telegram-alerts failed', (e as { code?: string })?.code ?? 'unknown')
    return new Response(JSON.stringify({ error: 'failed' }), { status: 500, headers: { 'Content-Type': 'application/json' } })
  }
})
