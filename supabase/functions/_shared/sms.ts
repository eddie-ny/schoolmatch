// Text messages through Hubtel (30 Nov 2026). Shared by welcome-email, plan-reminders, parent-confirm, staff-users and contact-confirm.
// Endpoint, fields and codes are from Hubtel's SMS API page (developers.hubtel.com/docs/api-documentation/notification-apis/sms, read 30 Nov 2026):
//   POST https://sms.hubtel.com/v1/messages/send, Basic auth (Client ID : Client Secret), JSON { From, To, Content }.
//   Success is HTTP 200/201 with status 0. From is the sender ID, at most 11 characters.
// SMS stays OFF until all three secrets are set in Supabase (Edge Functions > Secrets):
//   HUBTEL_CLIENT_ID, HUBTEL_CLIENT_SECRET, HUBTEL_SENDER_ID (the sender ID Hubtel approved, for example JAMBA).
// Nothing here throws: a failed SMS never stops an email or a sign-up. Every attempt is written to public.sms_log (step289).
// deno-lint-ignore-file no-explicit-any

const ID = Deno.env.get('HUBTEL_CLIENT_ID') ?? ''
const SECRET = Deno.env.get('HUBTEL_CLIENT_SECRET') ?? ''
const FROM = (Deno.env.get('HUBTEL_SENDER_ID') ?? '').slice(0, 11)
const URL_SEND = 'https://sms.hubtel.com/v1/messages/send'

export const smsReady = () => !!(ID && SECRET && FROM)

// Stored numbers (src/lib/phone.js): Ghana as 0XXXXXXXXX, other countries as +<8 to 15 digits>.
// Hubtel's examples use the international form without "+", for example 233546335113.
export function toMsisdn(phone: string | null | undefined): string | null {
  const p = String(phone ?? '').replace(/[\s()-]/g, '')
  if (/^0\d{9}$/.test(p)) return '233' + p.slice(1)
  if (/^\+\d{8,15}$/.test(p)) return p.slice(1)
  if (/^233\d{9}$/.test(p)) return p
  return null
}
const mask = (n: string) => n.slice(0, 5) + '****' + n.slice(-2)

export type SmsResult = { ok: true; messageId: string } | { ok: false; reason: string }

// kind: a short label for the log (welcome, plan-soon, plan-ended, parent-link, refund, phone-code).
export async function sendSms(admin: any, opts: { to: string | null | undefined; text: string; kind: string; userId?: string | null }): Promise<SmsResult> {
  if (!smsReady()) return { ok: false, reason: 'sms_off' }
  const to = toMsisdn(opts.to)
  if (!to) return { ok: false, reason: 'bad_number' }
  let out: SmsResult
  try {
    const res = await fetch(URL_SEND, {
      method: 'POST',
      headers: { Authorization: 'Basic ' + btoa(`${ID}:${SECRET}`), 'Content-Type': 'application/json' },
      body: JSON.stringify({ From: FROM, To: to, Content: opts.text }),
    })
    const body: any = await res.json().catch(() => ({}))
    const status = body?.status ?? body?.Status
    if (res.ok && Number(status) === 0) out = { ok: true, messageId: String(body?.messageId ?? body?.MessageId ?? '') }
    else out = { ok: false, reason: `http_${res.status}_status_${status ?? 'none'}` }
  } catch (e) {
    out = { ok: false, reason: 'network: ' + String((e as Error)?.message ?? e).slice(0, 120) }
  }
  if (!out.ok) console.error('Hubtel SMS failed', opts.kind, out.reason)
  try {
    await admin.from('sms_log').insert({
      user_id: opts.userId ?? null, kind: opts.kind, to_masked: mask(to), ok: out.ok,
      message_id: out.ok ? out.messageId : null, error: out.ok ? null : out.reason,
    })
  } catch { /* the log must never break sending */ }
  return out
}
