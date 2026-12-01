// Plan reminder emails, run once a day by a pg_cron job (see supabase/step214_plan_reminder_cron.sql).
//   POST /plan-reminders           sends what is due
//   POST /plan-reminders?dry=1     lists what would be sent, sends nothing
// Two emails per paid plan, and never more: one when the plan has 3 days or less left ("soon"), one after it ends
// ("ended", only within 7 days of the end so old plans are never emailed). Each is marked on the user's
// app_metadata.plan_notices with the plan's expires_at, so calling this again sends nothing new, and a renewed plan
// (new expires_at) gets its own two emails. Resend also gets an Idempotency-Key per user, kind and end date.
// These are account notices about a plan the person paid for. Payment happens on the website only; an email
// (outside the app) may link to the Pricing page.
// Secrets: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, RESEND_INBOX_API_KEY (already set).
// 30 Nov 2026: the same two notices also go by SMS through Hubtel (_shared/sms.ts), marked separately in
// app_metadata.plan_sms_notices so an email already sent does not block the SMS and nothing is sent twice. SMS is off until the HUBTEL_* secrets are set.
// 1 Dec 2026 (owner): one more notice, when the 24-hour FREE TRIAL has ended and the person has not paid. Email and SMS, once per trial
// (app_metadata.trial_notice / trial_sms_notice = trial_ends_at). Only trials that ended in the last 3 days; skips disabled or trashed
// accounts and anyone with a plan that ends after the trial ended (they paid). This is how people who signed up in the
// app learn that plans are bought on the website: the app itself must not show prices or link to payment (Apple/Google rules).
import { createClient } from 'npm:@supabase/supabase-js@2'
import { sendSms, smsReady } from '../_shared/sms.ts'

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
const RESEND_KEY = Deno.env.get('RESEND_INBOX_API_KEY')!
const SITE = 'https://jambaconsult.com'
const DAY = 24 * 60 * 60 * 1000

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!))
const when = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Africa/Accra' })

type Kind = 'soon' | 'ended' | 'trial'

function words(kind: Kind, first: string, plan: string, end: string) {
  const hi = `Hi ${first || 'there'},`
  if (kind === 'trial') {
    return { subject: 'Your Jamba free trial has ended', title: 'Your free trial has ended', hi,
      lines: ['Your 24-hour free trial is over, so Jamba is now in the summary view on the website and in the app: you can still see schools and programs, but not the full details, eligibility results and scholarship links.', 'Your profile and results are saved. To get full access back, choose a plan on the website. It works in the app as soon as you pay.'],
      button: 'See plans on jambaconsult.com',
      footer: 'You got this email because your free trial on Jamba ended. We send it once.' }
  }
  return kind === 'soon'
    ? { subject: `Your Jamba plan ends on ${end}`, title: 'Your plan ends soon', hi,
        lines: [`Your ${plan} plan gives you full access until ${end}.`, 'After that, Jamba goes back to the summary view: you will still see schools and programs, but not the full details, eligibility results and scholarship links.', 'If you want to keep full access, you can renew on the website before then. The new time is added to the end of your current plan.'],
        button: 'Renew on jambaconsult.com', footer: PAID_FOOTER }
    : { subject: 'Your Jamba plan has ended', title: 'Your plan has ended', hi,
        lines: [`Your ${plan} plan ended on ${end}, so your account is back to the summary view on the website and in the app.`, 'Your profile, results and saved programs are still there. When you renew, full access comes back straight away.'],
        button: 'See plans on jambaconsult.com', footer: PAID_FOOTER }
}
const PAID_FOOTER = 'You got this email because you have a paid plan on Jamba. We send at most two emails per plan: a few days before it ends and when it ends.'

function html(w: ReturnType<typeof words>) {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(w.subject)}</title></head>
<body style="margin:0;padding:0;background:#FBFAF1;font-family:Inter,Segoe UI,Helvetica,Arial,sans-serif;color:#333333">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#FBFAF1"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#FFFFFF;border-radius:16px;overflow:hidden;border:1px solid #ECEADF">
<tr><td style="height:6px;background:#FFB02E;font-size:0;line-height:0">&nbsp;</td></tr>
<tr><td style="padding:24px 32px 8px">
<table role="presentation" cellpadding="0" cellspacing="0"><tr>
<td style="vertical-align:middle"><img src="${SITE}/android-chrome-192x192.png" width="44" height="44" alt="Jamba" style="display:block;border-radius:10px"></td>
<td style="vertical-align:middle;padding-left:12px;font-family:Poppins,Inter,Segoe UI,Helvetica,Arial,sans-serif;font-size:24px;font-weight:700"><span style="color:#FFB02E">Jam</span><span style="color:#8DB51A">ba</span></td>
</tr></table></td></tr>
<tr><td style="padding:16px 32px 28px;font-size:16px;line-height:1.6">
<h1 style="margin:0 0 18px;font-family:Poppins,Segoe UI,Helvetica,Arial,sans-serif;font-size:26px;line-height:1.25;color:#1F1F1F">${esc(w.title)}</h1>
<p style="margin:0 0 14px">${esc(w.hi)}</p>
${w.lines.map((l) => `<p style="margin:0 0 14px">${esc(l)}</p>`).join('\n')}
<table role="presentation" cellpadding="0" cellspacing="0" style="margin:20px 0"><tr><td style="background:#FFB02E;border-radius:999px"><a href="${SITE}/pricing" style="display:inline-block;padding:11px 22px;font-weight:700;font-size:15px;line-height:20px;white-space:nowrap;color:#1F1F1F;text-decoration:none">${esc(w.button)}</a></td></tr></table>
<p style="margin:0">Questions? Reply to this email or message us on WhatsApp.<br><b>The Jamba team</b></p>
</td></tr>
<tr><td style="background:#F1FAD3;padding:22px 32px;font-size:13px;line-height:1.6;color:#4A4A4A">
<p style="margin:0">Call or WhatsApp: <a href="https://wa.me/233205658716" style="color:#6B8E0A;font-weight:600;text-decoration:none">+233 20 565 8716</a><br>
Email: <a href="mailto:info@inbox.jambaconsult.com" style="color:#6B8E0A;font-weight:600;text-decoration:none">info@inbox.jambaconsult.com</a><br>
Web: <a href="${SITE}" style="color:#6B8E0A;font-weight:600;text-decoration:none">jambaconsult.com</a></p>
</td></tr>
</table>
<p style="max-width:560px;margin:14px auto 0;font-size:12px;line-height:1.5;color:#7A7A7A">${esc(w.footer)}<br>&copy; Jamba</p>
</td></tr></table>
</body></html>`
}

const text = (w: ReturnType<typeof words>) =>
  [w.title, '', w.hi, '', ...w.lines.flatMap((l) => [l, '']), `${w.button}: ${SITE}/pricing`, '', 'Questions? Reply to this email or WhatsApp +233 20 565 8716.', 'The Jamba team'].join('\n')

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405)
  const dry = new URL(req.url).searchParams.get('dry') === '1'
  const now = Date.now()

  // Plans ending in the next 3 days, or ended in the last 7.
  const { data: subs, error } = await admin.from('subscriptions').select('user_id, plan, status, expires_at')
    .gte('expires_at', new Date(now - 7 * DAY).toISOString()).lte('expires_at', new Date(now + 3 * DAY).toISOString())
  if (error) return json({ error: error.message }, 500)
  const { data: plans } = await admin.from('plans').select('id, label')
  const label = (id: string) => plans?.find((p) => p.id === id)?.label || 'Jamba'

  const out: unknown[] = []
  for (const s of subs || []) {
    if (s.status === 'cancelled' || s.status === 'refunded') continue
    const kind: Kind = Date.parse(s.expires_at) > now ? 'soon' : 'ended'
    const { data: got } = await admin.auth.admin.getUserById(s.user_id)
    const user = got?.user
    if (!user?.email) continue
    const notices = (user.app_metadata?.plan_notices ?? {}) as Record<string, string>
    const smsNotices = (user.app_metadata?.plan_sms_notices ?? {}) as Record<string, string>
    const emailDue = notices[kind] !== s.expires_at
    const smsDue = smsReady() && smsNotices[kind] !== s.expires_at
    if (!emailDue && !smsDue) continue // already sent for this plan
    const { data: p } = await admin.from('profiles').select('full_name, phone').eq('id', s.user_id).maybeSingle()
    const first = String(p?.full_name ?? '').trim().split(/\s+/)[0].slice(0, 40)
    const w = words(kind, first, label(s.plan), when(s.expires_at))
    if (dry) { out.push({ user: s.user_id, kind, expires_at: s.expires_at, subject: w.subject, email: emailDue, sms: smsDue && !!p?.phone }); continue }

    let meta = { ...user.app_metadata }
    if (smsDue && p?.phone) {
      const text = kind === 'soon'
        ? `Jamba: your ${label(s.plan)} plan ends on ${when(s.expires_at)}. To keep full access, renew at jambaconsult.com/pricing. Help: WhatsApp 0205658716`
        : `Jamba: your ${label(s.plan)} plan ended on ${when(s.expires_at)}. Your profile and saved programs are kept. Renew any time at jambaconsult.com/pricing`
      const r = await sendSms(admin, { to: p.phone, text, kind: `plan-${kind}`, userId: s.user_id })
      if (r.ok) {
        meta = { ...meta, plan_sms_notices: { ...smsNotices, [kind]: s.expires_at } }
        await admin.auth.admin.updateUserById(s.user_id, { app_metadata: meta })
      }
      out.push({ user: s.user_id, kind, sms: r.ok })
    }
    if (!emailDue) continue

    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${RESEND_KEY}`, 'Content-Type': 'application/json', 'Idempotency-Key': `plan-${kind}-${s.user_id}-${s.expires_at}` },
      body: JSON.stringify({ from: 'Jamba <info@inbox.jambaconsult.com>', to: [user.email], subject: w.subject, html: html(w), text: text(w) }),
    })
    if (!res.ok) { console.error('Resend failed', s.user_id, res.status, await res.text()); out.push({ user: s.user_id, kind, sent: false }); continue }
    await admin.auth.admin.updateUserById(s.user_id, { app_metadata: { ...meta, plan_notices: { ...notices, [kind]: s.expires_at } } })
    out.push({ user: s.user_id, kind, sent: true })
  }

  // ---- Free trial ended in the last 3 days, not paid since (1 Dec 2026) ----
  const { data: trials, error: tErr } = await admin.from('profiles').select('id, full_name, phone, trial_ends_at')
    .gte('trial_ends_at', new Date(now - 3 * DAY).toISOString()).lte('trial_ends_at', new Date(now).toISOString())
    .is('disabled_at', null).is('trashed_at', null)
  if (tErr) console.error('trial query', tErr.message)
  for (const p of trials || []) {
    const { data: paid } = await admin.from('subscriptions').select('user_id').eq('user_id', p.id).gt('expires_at', p.trial_ends_at).limit(1)
    if (paid?.length) continue // they bought a plan after the trial: nothing to say
    const { data: got } = await admin.auth.admin.getUserById(p.id)
    const user = got?.user
    if (!user?.email) continue
    const meta0 = user.app_metadata ?? {}
    const emailDue = meta0.trial_notice !== p.trial_ends_at
    const smsDue = smsReady() && !!p.phone && meta0.trial_sms_notice !== p.trial_ends_at
    if (!emailDue && !smsDue) continue
    const first = String(p.full_name ?? '').trim().split(/\s+/)[0].slice(0, 40)
    const w = words('trial', first, '', '')
    if (dry) { out.push({ user: p.id, kind: 'trial', ended: p.trial_ends_at, email: emailDue, sms: smsDue }); continue }
    let meta = { ...meta0 }
    if (smsDue) {
      const r = await sendSms(admin, { to: p.phone, kind: 'trial-ended', userId: p.id,
        text: 'Jamba: your free trial has ended. You can still see summaries. For full access, choose a plan at jambaconsult.com/pricing (it works in the app too). Help: WhatsApp 0205658716' })
      if (r.ok) { meta = { ...meta, trial_sms_notice: p.trial_ends_at }; await admin.auth.admin.updateUserById(p.id, { app_metadata: meta }) }
      out.push({ user: p.id, kind: 'trial', sms: r.ok })
    }
    if (!emailDue) continue
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${RESEND_KEY}`, 'Content-Type': 'application/json', 'Idempotency-Key': `trial-ended-${p.id}-${p.trial_ends_at}` },
      body: JSON.stringify({ from: 'Jamba <info@inbox.jambaconsult.com>', to: [user.email], subject: w.subject, html: html(w), text: text(w) }),
    })
    if (!res.ok) { console.error('Resend failed', p.id, res.status, await res.text()); out.push({ user: p.id, kind: 'trial', sent: false }); continue }
    await admin.auth.admin.updateUserById(p.id, { app_metadata: { ...meta, trial_notice: p.trial_ends_at } })
    out.push({ user: p.id, kind: 'trial', sent: true })
  }

  return json({ dry, checked: subs?.length ?? 0, trials: trials?.length ?? 0, results: out })
})
