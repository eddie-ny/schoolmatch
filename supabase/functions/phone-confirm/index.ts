// Confirm a new account by SMS instead of email (D6, 30 Nov 2026). The email stays the login.
//   POST /phone-confirm/status                    public: { enabled } so the site and app only offer SMS when Hubtel is set up
//   POST /phone-confirm/send  { email }           public: texts a 6-digit code to the phone given at sign-up
//   POST /phone-confirm/check { email, code }     public: right code -> email marked confirmed, phone_verified true,
//                                                 and a one-time sign-in token_hash the browser trades for a session (verifyOtp type 'email')
// Only for sign-ups that are not confirmed yet and are under 48 hours old. Limits: one SMS a minute, 5 a day,
// 5 wrong tries per code, a code lasts 10 minutes. Only a hash of the code is kept (public.phone_codes, step289).
// Deploy with verify_jwt false (people are not signed in yet). Needs the HUBTEL_* secrets (see _shared/sms.ts).
import { createClient } from 'npm:@supabase/supabase-js@2'
import { sendSms, smsReady, toMsisdn } from '../_shared/sms.ts'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })
const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)

const MIN = 60 * 1000
const DAY = 24 * 60 * MIN
async function hash(text: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
}
const sixDigits = () => String(crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000).padStart(6, '0')
const lastDigits = (p: string) => p.replace(/\D/g, '').slice(-3)

// The same answer for "no such sign-up" and "already confirmed", so the endpoint does not reveal who has an account.
const NOT_FOUND = { error: 'We could not send a code for this email. Check the address, or use the code we emailed you.' }

async function target(email: string) {
  if (!email || email.length > 200) return null
  const { data } = await admin.rpc('phone_confirm_target', { p_email: email })
  const row = Array.isArray(data) ? data[0] : data
  if (!row || row.email_confirmed_at) return null
  if (Date.now() - Date.parse(row.created_at) > 2 * DAY) return null
  return row as { user_id: string; phone: string | null }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405)
  const path = new URL(req.url).pathname
  if (path.endsWith('/status')) return json({ enabled: smsReady() })
  if (!smsReady()) return json({ error: 'SMS codes are not available yet. Please use the code we emailed you.' }, 503)

  const body = await req.json().catch(() => ({}))
  const email = String(body.email ?? '').trim()

  try {
    if (path.endsWith('/send')) {
      const t = await target(email)
      if (!t) return json(NOT_FOUND, 400)
      if (!toMsisdn(t.phone)) return json({ error: 'The phone number on this sign-up cannot get SMS. Please use the code we emailed you.' }, 400)
      const { data: prev } = await admin.from('phone_codes').select('*').eq('user_id', t.user_id).maybeSingle()
      const now = Date.now()
      const newDay = !prev || now - Date.parse(prev.day_start) > DAY
      if (prev && now - Date.parse(prev.last_sent_at) < MIN) return json({ error: 'Please wait a minute before asking for another code.' }, 429)
      if (prev && !newDay && prev.sends_today >= 5) return json({ error: 'Too many codes today. Please use the code we emailed you, or try again tomorrow.' }, 429)

      const code = sixDigits()
      const r = await sendSms(admin, { to: t.phone, kind: 'phone-code', userId: t.user_id, text: `${code} is your Jamba code. It expires in 10 minutes. Do not share it with anyone.` })
      if (!r.ok) return json({ error: 'The SMS could not be sent. Please use the code we emailed you.' }, 502)
      await admin.from('phone_codes').upsert({
        user_id: t.user_id, phone: t.phone, code_hash: await hash(`${t.user_id}:${code}`), expires_at: new Date(now + 10 * MIN).toISOString(),
        attempts: 0, last_sent_at: new Date(now).toISOString(),
        day_start: newDay ? new Date(now).toISOString() : prev.day_start, sends_today: newDay ? 1 : prev.sends_today + 1,
      })
      return json({ sent: true, endsWith: lastDigits(t.phone ?? '') })
    }

    if (path.endsWith('/check')) {
      const code = String(body.code ?? '').replace(/\s+/g, '')
      if (!/^\d{6}$/.test(code)) return json({ error: 'Enter the 6 numbers from the SMS.' }, 400)
      const t = await target(email)
      if (!t) return json(NOT_FOUND, 400)
      const { data: row } = await admin.from('phone_codes').select('*').eq('user_id', t.user_id).maybeSingle()
      if (!row || Date.parse(row.expires_at) < Date.now() || row.attempts >= 5) return json({ error: 'This code has expired. Ask for a new one.' }, 400)
      if (row.phone !== t.phone) return json({ error: 'The phone number changed. Ask for a new code.' }, 400)
      if (row.code_hash !== await hash(`${t.user_id}:${code}`)) {
        await admin.from('phone_codes').update({ attempts: row.attempts + 1 }).eq('user_id', t.user_id)
        return json({ error: row.attempts + 1 >= 5 ? 'Too many wrong tries. Ask for a new code.' : 'That code is not right. Check the SMS and try again.' }, 400)
      }

      const { data: up, error: upErr } = await admin.auth.admin.updateUserById(t.user_id, { email_confirm: true })
      if (upErr || !up?.user?.email) { console.error(upErr); return json({ error: 'Could not confirm the account. Please try again.' }, 500) }
      await admin.from('phone_codes').delete().eq('user_id', t.user_id)
      await admin.from('profiles').update({ phone_verified: true }).eq('id', t.user_id)
      await admin.from('audit_log').insert({ actor_id: t.user_id, actor_role: 'student', action: 'account_confirmed_by_sms', target_user: t.user_id, detail: {} })
      // A one-time sign-in token so the person lands signed in, like after the email code. Not emailed: generateLink only creates it.
      const { data: link, error: linkErr } = await admin.auth.admin.generateLink({ type: 'magiclink', email: up.user.email })
      if (linkErr) { console.error(linkErr); return json({ confirmed: true }) }
      return json({ confirmed: true, tokenHash: link.properties.hashed_token })
    }

    return json({ error: 'Not found' }, 404)
  } catch (e) {
    console.error(e)
    return json({ error: 'Something went wrong. Please use the code we emailed you.' }, 500)
  }
})
