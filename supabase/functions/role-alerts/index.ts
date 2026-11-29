// Role alert emails (step286).
// When anyone is given admin, super_admin or owner, the database adds a row to public.staff_role_alerts
// and calls this function. It emails every owner and super admin about each unsent row, then marks it sent.
// Calling it with no new rows does nothing, so the public (anon) key in the database trigger is enough.
// Secrets: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, RESEND_INBOX_API_KEY (already set).
import { createClient } from 'npm:@supabase/supabase-js@2'

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
const RESEND_KEY = Deno.env.get('RESEND_INBOX_API_KEY')!
const SITE = 'https://jambaconsult.com'
const LABEL: Record<string, string> = { owner: 'Owner', super_admin: 'Super admin', admin: 'Admin', support: 'Support' }
const esc = (x: string) => x.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!))
const when = (iso: string) => new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Accra' }) + ' (Accra time)'

function email(who: string, role: string, oldRole: string | null, by: string, at: string) {
  const subject = `${who} is now ${LABEL[role] || role} on Jamba`
  const lines = [
    `${who} was given the ${LABEL[role] || role} role${oldRole ? ` (was ${LABEL[oldRole] || oldRole})` : ''}.`,
    `Changed by: ${by}.`,
    `When: ${when(at)}.`,
    'If you did not expect this, open the Team page in the Admin area and check it.',
  ]
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(subject)}</title></head>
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
<h1 style="margin:0 0 18px;font-family:Poppins,Segoe UI,Helvetica,Arial,sans-serif;font-size:24px;line-height:1.25;color:#1F1F1F">Team role change</h1>
${lines.map((l) => `<p style="margin:0 0 14px">${esc(l)}</p>`).join('\n')}
<p style="margin:0"><a href="${SITE}/login" style="color:#6B8E0A;font-weight:600">Sign in to Jamba</a></p>
</td></tr>
</table>
<p style="max-width:560px;margin:14px auto 0;font-size:12px;line-height:1.5;color:#7A7A7A">You got this email because you are an owner or super admin on Jamba.<br>&copy; Jamba</p>
</td></tr></table>
</body></html>`
  const text = ['Team role change', '', ...lines.flatMap((l) => [l, '']), `Sign in: ${SITE}/login`].join('\n')
  return { subject, html, text }
}

async function nameOf(id: string | null) {
  if (!id) return 'a database change (SQL editor)'
  const [{ data: p }, { data: u }] = await Promise.all([
    db.from('profiles').select('full_name').eq('id', id).maybeSingle(),
    db.auth.admin.getUserById(id),
  ])
  const mail = u?.user?.email ?? ''
  return p?.full_name ? `${p.full_name}${mail ? ` (${mail})` : ''}` : (mail || 'unknown')
}

Deno.serve(async () => {
  try {
    const { data: rows, error } = await db.from('staff_role_alerts').select('*')
      .is('sent_at', null).gt('created_at', new Date(Date.now() - 3 * 86400e3).toISOString()).order('id').limit(20)
    if (error) throw error
    if (!rows?.length) return json({ sent: 0 })

    // Recipients: every owner and super admin, read fresh each time.
    const { data: top } = await db.from('admin_users').select('user_id').in('role', ['owner', 'super_admin'])
    const to: string[] = []
    for (const t of top ?? []) {
      const { data: u } = await db.auth.admin.getUserById(t.user_id)
      if (u?.user?.email) to.push(u.user.email)
    }
    if (!to.length) return json({ sent: 0, error: 'no owner or super admin email' })

    let sent = 0
    for (const r of rows) {
      const { data: p } = await db.from('profiles').select('full_name').eq('id', r.user_id).maybeSingle()
      const who = p?.full_name ? `${p.full_name} (${r.email})` : (r.email || r.user_id)
      const m = email(who, r.role, r.old_role, await nameOf(r.changed_by), r.created_at)
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${RESEND_KEY}`, 'Content-Type': 'application/json', 'Idempotency-Key': `role-alert-${r.id}` },
        body: JSON.stringify({ from: 'Jamba <info@inbox.jambaconsult.com>', to, subject: m.subject, html: m.html, text: m.text }),
      })
      if (res.ok) {
        await db.from('staff_role_alerts').update({ sent_at: new Date().toISOString(), error: null }).eq('id', r.id)
        sent++
      } else {
        const msg = `${res.status} ${(await res.text()).slice(0, 300)}`
        console.error('Resend failed', r.id, msg)
        await db.from('staff_role_alerts').update({ error: msg }).eq('id', r.id)
      }
    }
    return json({ sent })
  } catch (e) {
    console.error(e)
    return json({ error: 'failed' }, 500)
  }
})
