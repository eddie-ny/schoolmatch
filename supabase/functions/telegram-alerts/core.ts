// The logic of telegram-alerts, kept apart from index.ts so it can be tested without Deno or a database.
// Nothing here may put a person's name, email, phone or grades in a message: bot chats are not end-to-end encrypted.

export type Row = { id: number; body: string; url: string | null }
export type Deps = {
  token: string
  chatId: string
  sentrySecret: string
  githubSecret: string
  fetch: typeof fetch
  enqueue: (key: string, body: string, url: string | null) => Promise<void>
  claim: () => Promise<Row[]>
  done: (id: number, error: string | null) => Promise<void>
  later: (work: Promise<unknown>) => void // keeps working after the answer has gone back
}

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

// Error text can quote data, so remove anything that looks personal or secret, and keep it short.
export function scrub(text: string, max = 200) {
  return String(text ?? '')
    .replace(/[^\s@<>"'(),;:=]+@[^\s@<>"'(),;:=]+/g, '[email]')
    .replace(/\b(eyJ|sb_|sk_|pk_|re_)[A-Za-z0-9._-]{8,}/g, '[key]')
    .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, '[id]')
    .replace(/https?:\/\/\S+/gi, '[link]')
    .replace(/\+?\d[\d\s().-]{6,}\d/g, '[number]')
    .replace(/\s+/g, ' ').trim().slice(0, max)
}

const safeId = (x: unknown) => String(x ?? '').replace(/[^A-Za-z0-9-]/g, '').slice(0, 64) || 'unknown'

// Only links to our own Sentry are passed on.
export function sentryLink(url: unknown) {
  try {
    const u = new URL(String(url))
    return u.protocol === 'https:' && (u.hostname === 'sentry.io' || u.hostname.endsWith('.sentry.io')) ? `${u.origin}${u.pathname}` : null
  } catch { return null }
}

export async function validSignature(secret: string, raw: string, given: string | null) {
  if (!secret || !given || !/^[0-9a-f]{64}$/i.test(given)) return false
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify'])
  const sig = new Uint8Array(given.match(/../g)!.map((h) => parseInt(h, 16)))
  return crypto.subtle.verify('HMAC', key, sig, new TextEncoder().encode(raw))
}

// Sentry's uptime monitor. Its title holds the address, which scrub() would hide, so the message is our own words.
const isDowntime = (title: unknown) => /^downtime detected/i.test(String(title ?? ''))
const DOWN = '🔴 Site down\njambaconsult.com is not answering'

// deno-lint-ignore no-explicit-any
export function sentryAlert(resource: string | null, p: any, now = new Date()) {
  const hour = now.toISOString().slice(0, 13)
  if (resource === 'event_alert') {
    const e = p?.data?.event ?? {}
    // Ids are only cleaned of odd characters. Never scrub() them: it turns a long number into [number], so every error would look the same.
    // The alert rule in Sentry already limits how often one error is sent, so here only the same event is a repeat.
    const id = safeId(e.issue_id), event = safeId(e.event_id)
    return { key: `sentry-alert:${id}:${event === 'unknown' ? now.toISOString() : event}`, body: isDowntime(e.title) ? DOWN : `🔴 App error\n${scrub(e.title ?? 'Unknown error')}`, url: sentryLink(e.web_url) }
  }
  if (resource === 'issue' && isDowntime(p?.data?.issue?.title)) {
    const i = p.data.issue, back = p.action === 'resolved'
    if (!back && !['created', 'unresolved'].includes(p.action)) return null
    return { key: `site:${back ? 'up' : 'down'}:${safeId(i.id)}:${now.toISOString().slice(0, 15)}`, body: back ? '🟢 Site back up\njambaconsult.com is answering again' : DOWN, url: sentryLink(i.web_url ?? i.permalink) }
  }
  if (resource === 'issue' && ['created', 'unresolved'].includes(p?.action)) {
    const i = p?.data?.issue ?? {}
    const id = /^\d+$/.test(String(i.id)) ? String(i.id) : 'unknown'
    const seen = /^\d+$/.test(String(i.count)) ? `\nSeen ${i.count} time(s)` : ''
    return { key: `sentry:${id}:${hour}`, body: `🔴 ${p.action === 'created' ? 'New app error' : 'App error is back'}\n${scrub(i.title ?? 'Unknown error')}${seen}`, url: sentryLink(i.web_url ?? i.permalink) }
  }
  return null
}

// Vercel reports each build to GitHub as a commit status. Only failures of the real site's project (jamba) are passed on.
// deno-lint-ignore no-explicit-any
export function buildAlert(event: string | null, p: any) {
  if (event !== 'status' || p?.repository?.full_name !== 'eddie-ny/schoolmatch') return null
  if (!['failure', 'error'].includes(p.state) || !/^Vercel .*\bjamba$/.test(String(p.context ?? ''))) return null
  if (/cancel|skipped/i.test(String(p.description ?? ''))) return null
  // deno-lint-ignore no-explicit-any
  const live = Array.isArray(p.branches) && p.branches.some((b: any) => b?.name === 'main' && b?.commit?.sha === p.sha)
  let url = null
  try {
    const u = new URL(String(p.target_url))
    if (u.origin === 'https://vercel.com') url = u.origin + u.pathname
  } catch { /* no link */ }
  return { key: `build:${safeId(p.sha)}`, body: `${live ? '🔴 Live site build failed' : '🟠 Preview build failed'}\nCommit ${safeId(p.sha).slice(0, 7)}${live ? '. The site stays on the previous version.' : ''}`, url }
}

// Telegram's address contains the token, so an error from fetch is never logged or returned as it is.
async function telegram(d: Deps, method: string, body: unknown) {
  try {
    const r = await d.fetch(`https://api.telegram.org/bot${d.token}/${method}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(10000),
    })
    const j = await r.json().catch(() => ({}))
    return { ok: r.ok && j.ok === true, status: r.status, result: j.result }
  } catch { return { ok: false, status: 0, result: null } }
}

// Until TELEGRAM_CHAT_ID is set: answer each /start once with that chat's own id. Telegram forgets an update once it is acknowledged.
async function tellChatIds(d: Deps) {
  const r = await telegram(d, 'getUpdates', { timeout: 0, limit: 20, allowed_updates: ['message'] })
  if (!r.ok) return json({ setup: true, error: `Telegram answered ${r.status}. Check TELEGRAM_BOT_TOKEN.` }, 502)
  let answered = 0, last = 0
  for (const u of r.result ?? []) {
    last = Math.max(last, u.update_id)
    if (!/^\/start(@\w+)?(\s|$)/.test(u.message?.text ?? '')) continue
    const s = await telegram(d, 'sendMessage', { chat_id: u.message.chat.id, text: `Your chat ID is ${u.message.chat.id}\nSave it in Supabase as TELEGRAM_CHAT_ID.` })
    if (s.ok) answered++
  }
  if (last) await telegram(d, 'getUpdates', { offset: last + 1, timeout: 0, limit: 1 })
  return json({ setup: true, answered })
}

// Sends what is waiting. Calling it early or twice sends nothing extra, because claim() hands each row out once.
export async function sendWaiting(d: Deps) {
  if (!d.token) return json({ error: 'TELEGRAM_BOT_TOKEN is not set' }, 503)
  if (!d.chatId) return tellChatIds(d)
  let sent = 0, failed = 0
  for (const row of await d.claim()) {
    const r = await telegram(d, 'sendMessage', { chat_id: d.chatId, text: row.body + (row.url ? `\n${row.url}` : ''), link_preview_options: { is_disabled: true } })
    await d.done(row.id, r.ok ? null : `Telegram answered ${r.status}`)
    if (r.ok) sent++
    else failed++
  }
  return json({ sent, failed }, failed ? 502 : 200)
}

export async function handle(req: Request, d: Deps) {
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405)
  const path = new URL(req.url).pathname.replace(/\/+$/, '')
  if (path.endsWith('/telegram-alerts/sentry') || path.endsWith('/telegram-alerts/github')) {
    const raw = await req.text()
    if (raw.length > 1_000_000) return json({ error: 'Too large' }, 413)
    const sentry = path.endsWith('/sentry')
    const given = sentry ? req.headers.get('sentry-hook-signature') : (req.headers.get('x-hub-signature-256') ?? '').replace(/^sha256=/, '')
    if (!(await validSignature(sentry ? d.sentrySecret : d.githubSecret, raw, given))) return json({ error: 'Bad signature' }, 401)
    let p
    try { p = JSON.parse(raw) } catch { return json({ error: 'Bad JSON' }, 400) }
    const a = sentry ? sentryAlert(req.headers.get('sentry-hook-resource'), p) : buildAlert(req.headers.get('x-github-event'), p)
    if (!a) return json({ ignored: true })
    await d.enqueue(a.key, a.body, a.url)
    // Send now, after answering, so the sender is not kept waiting. If this fails the row stays queued and the 5 minute job retries it.
    if (d.token && d.chatId) d.later(sendWaiting(d).catch(() => console.error('send now failed, left for the 5 minute job')))
    return json({ queued: true })
  }
  if (path.endsWith('/telegram-alerts')) return sendWaiting(d)
  return json({ error: 'Not found' }, 404)
}
