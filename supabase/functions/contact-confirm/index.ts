// Confirm an account by email OR by phone, and confirm the other one later from the account page (D6, 30 Nov 2026).
// Owner's rule: a new account needs ONE of the two. Whichever is still open shows a "Confirm" button on Profile.
// Nothing is blocked while the other one is unconfirmed. The email stays the login.
//
// At sign-up (not signed in yet):
//   POST /contact-confirm/status                     { enabled }: SMS is offered only when Hubtel is set up
//   POST /contact-confirm/send   { email }           texts a 6-digit code to the phone given at sign-up
//   POST /contact-confirm/check  { email, code }     right code -> account opened (Supabase email_confirm), phone_verified true,
//                                                    app_metadata.email_unverified true, and a one-time sign-in token_hash
//                                                    that the browser trades for a session (verifyOtp type 'email')
// Later (signed in, JWT):
//   POST /contact-confirm/verify-send  { channel: 'email' | 'phone' }   sends a code to the account email (Resend) or profile phone (Hubtel)
//   POST /contact-confirm/verify-check { channel, code }                email -> clears email_unverified; phone -> phone_verified true
//
// Why app_metadata.email_unverified: Supabase only lets a person sign in once email_confirmed_at is set, so the phone route
// has to set it. This flag remembers that the address itself was never proved. Users cannot edit app_metadata.
// Limits for every code: one send a minute, 5 a day per channel, 10 minutes to use it, 5 wrong tries.
// Only a hash of each code is kept (public.verify_codes, step289). Deploy with verify_jwt false (sign-up has no session yet).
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
const RESEND_KEY = Deno.env.get('RESEND_INBOX_API_KEY') ?? ''

const MIN = 60 * 1000
const DAY = 24 * 60 * MIN
async function hash(text: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
}
const sixDigits = () => String(crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000).padStart(6, '0')
const lastDigits = (p: string) => p.replace(/\D/g, '').slice(-3)
type Channel = 'email' | 'phone'
class Fail extends Error { constructor(msg: string, public status = 400) { super(msg) } }

// ---- codes (shared by sign-up and the account page) ----
async function issueCode(userId: string, channel: Channel, target: string, deliver: (code: string) => Promise<boolean>) {
  const { data: prev } = await admin.from('verify_codes').select('*').eq('user_id', userId).eq('channel', channel).maybeSingle()
  const now = Date.now()
  const newDay = !prev || now - Date.parse(prev.day_start) > DAY
  if (prev && now - Date.parse(prev.last_sent_at) < MIN) throw new Fail('Please wait a minute before asking for another code.', 429)
  if (prev && !newDay && prev.sends_today >= 5) throw new Fail('Too many codes today. Please try again tomorrow.', 429)
  const code = sixDigits()
  if (!(await deliver(code))) throw new Fail(channel === 'phone' ? 'The SMS could not be sent. Please try again later.' : 'The email could not be sent. Please try again later.', 502)
  await admin.from('verify_codes').upsert({
    user_id: userId, channel, target, code_hash: await hash(`${userId}:${channel}:${code}`), expires_at: new Date(now + 10 * MIN).toISOString(),
    attempts: 0, last_sent_at: new Date(now).toISOString(),
    day_start: newDay ? new Date(now).toISOString() : prev.day_start, sends_today: newDay ? 1 : prev.sends_today + 1,
  })
}

async function checkCode(userId: string, channel: Channel, target: string, code: string) {
  if (!/^\d{6}$/.test(code)) throw new Fail(channel === 'phone' ? 'Enter the 6 numbers from the SMS.' : 'Enter the 6 numbers from the email.')
  const { data: row } = await admin.from('verify_codes').select('*').eq('user_id', userId).eq('channel', channel).maybeSingle()
  if (!row || Date.parse(row.expires_at) < Date.now() || row.attempts >= 5) throw new Fail('This code has expired. Ask for a new one.')
  if (row.target !== target) throw new Fail(channel === 'phone' ? 'The phone number changed. Ask for a new code.' : 'Ask for a new code.')
  if (row.code_hash !== await hash(`${userId}:${channel}:${code}`)) {
    await admin.from('verify_codes').update({ attempts: row.attempts + 1 }).eq('user_id', userId).eq('channel', channel)
    throw new Fail(row.attempts + 1 >= 5 ? 'Too many wrong tries. Ask for a new code.' : 'That code is not right. Check it and try again.')
  }
  await admin.from('verify_codes').delete().eq('user_id', userId).eq('channel', channel)
}

const smsCode = (userId: string, phone: string) => (code: string) =>
  sendSms(admin, { to: phone, kind: 'phone-code', userId, text: `${code} is your Jamba code. It expires in 10 minutes and cancels any earlier code. Do not share it with anyone.` }).then((r) => r.ok)

const emailCode = (to: string) => async (code: string) => {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${RESEND_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: 'Jamba <info@inbox.jambaconsult.com>', to: [to], subject: `${code} is your Jamba code`,
      text: `Your Jamba code is ${code}.\n\nEnter it on your Profile page to confirm this email address. It expires in 10 minutes. If you asked more than once, use the newest code: each new code cancels the one before.\n\nIf you did not ask for it, you can ignore this email.\n\nThe Jamba team`,
      html: `<div style="font-family:Inter,Segoe UI,Helvetica,Arial,sans-serif;font-size:16px;line-height:1.6;color:#333;max-width:520px">
<p>Your Jamba code is</p><p style="font-size:32px;font-weight:700;letter-spacing:6px;margin:8px 0 16px">${code}</p>
<p>Enter it on your Profile page to confirm this email address. It expires in 10 minutes. If you asked more than once, use the newest code: each new code cancels the one before.</p>
<p style="color:#777;font-size:14px">If you did not ask for it, you can ignore this email.</p><p>The Jamba team</p></div>`,
    }),
  })
  if (!res.ok) console.error('Resend failed', res.status, await res.text())
  return res.ok
}

// ---- who is asking ----
// Sign-up: an unconfirmed account under 48 hours old. Same answer for "no such sign-up" and "already confirmed".
const NOT_FOUND = 'We could not send a code for this email. Check the address, or use the code we emailed you.'
async function signupTarget(email: string) {
  if (!email || email.length > 200) throw new Fail(NOT_FOUND)
  const { data } = await admin.rpc('phone_confirm_target', { p_email: email })
  const row = Array.isArray(data) ? data[0] : data
  if (!row || row.email_confirmed_at || Date.now() - Date.parse(row.created_at) > 2 * DAY) throw new Fail(NOT_FOUND)
  return row as { user_id: string; phone: string | null }
}
async function signedIn(req: Request) {
  const jwt = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '')
  const { data } = await admin.auth.getUser(jwt)
  if (!data?.user) throw new Fail('Please sign in.', 401)
  return data.user
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405)
  const path = new URL(req.url).pathname
  if (path.endsWith('/status')) return json({ enabled: smsReady() })
  const body = await req.json().catch(() => ({}))

  try {
    // ---------- sign-up by SMS ----------
    if (path.endsWith('/send') || path.endsWith('/check')) {
      if (!smsReady()) throw new Fail('SMS codes are not available yet. Please use the code we emailed you.', 503)
      const t = await signupTarget(String(body.email ?? '').trim())
      if (!toMsisdn(t.phone)) throw new Fail('The phone number on this sign-up cannot get SMS. Please use the code we emailed you.')
      if (path.endsWith('/send')) {
        await issueCode(t.user_id, 'phone', t.phone!, smsCode(t.user_id, t.phone!))
        return json({ sent: true, endsWith: lastDigits(t.phone!) })
      }
      await checkCode(t.user_id, 'phone', t.phone!, String(body.code ?? '').replace(/\s+/g, ''))
      const { data: cur } = await admin.auth.admin.getUserById(t.user_id)
      const { data: up, error: upErr } = await admin.auth.admin.updateUserById(t.user_id, {
        email_confirm: true, app_metadata: { ...(cur?.user?.app_metadata ?? {}), email_unverified: true },
      })
      if (upErr || !up?.user?.email) { console.error(upErr); throw new Fail('Could not confirm the account. Please try again.', 500) }
      await admin.from('profiles').update({ phone_verified: true }).eq('id', t.user_id)
      await admin.from('audit_log').insert({ actor_id: t.user_id, actor_role: 'student', action: 'account_confirmed_by_sms', target_user: t.user_id, detail: {} })
      // One-time sign-in token so the person lands signed in, like after the email code. generateLink only creates it; nothing is emailed.
      const { data: link, error: linkErr } = await admin.auth.admin.generateLink({ type: 'magiclink', email: up.user.email })
      if (linkErr) { console.error(linkErr); return json({ confirmed: true }) }
      return json({ confirmed: true, tokenHash: link.properties.hashed_token })
    }

    // ---------- confirm the other one later, from the account page ----------
    if (path.endsWith('/verify-send') || path.endsWith('/verify-check')) {
      const user = await signedIn(req)
      const channel = body.channel === 'phone' ? 'phone' : body.channel === 'email' ? 'email' : null
      if (!channel) throw new Fail('Choose email or phone.')
      let target = ''
      if (channel === 'email') {
        if (!user.app_metadata?.email_unverified) return json({ already: true })
        target = String(user.email ?? '')
      } else {
        if (!smsReady()) throw new Fail('SMS codes are not available yet.', 503)
        const { data: p } = await admin.from('profiles').select('phone, phone_verified').eq('id', user.id).maybeSingle()
        if (p?.phone_verified) return json({ already: true })
        if (!toMsisdn(p?.phone)) throw new Fail('Add a phone number that can get SMS on your profile first.')
        target = p!.phone
      }
      if (path.endsWith('/verify-send')) {
        await issueCode(user.id, channel, target, channel === 'phone' ? smsCode(user.id, target) : emailCode(target))
        return json({ sent: true, endsWith: channel === 'phone' ? lastDigits(target) : undefined })
      }
      await checkCode(user.id, channel, target, String(body.code ?? '').replace(/\s+/g, ''))
      if (channel === 'phone') await admin.from('profiles').update({ phone_verified: true }).eq('id', user.id)
      else {
        const { email_unverified: _drop, ...rest } = user.app_metadata ?? {}
        await admin.auth.admin.updateUserById(user.id, { app_metadata: { ...rest, email_unverified: false } })
      }
      await admin.from('audit_log').insert({ actor_id: user.id, actor_role: 'student', action: `${channel}_confirmed`, target_user: user.id, detail: {} })
      return json({ confirmed: true })
    }

    return json({ error: 'Not found' }, 404)
  } catch (e) {
    if (e instanceof Fail) return json({ error: e.message }, e.status)
    console.error(e)
    return json({ error: 'Something went wrong. Please try again.' }, 500)
  }
})
