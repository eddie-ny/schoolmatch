import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import ComboBox from '../components/ComboBox'
import { useAuth } from '../context/AuthContext'
import { FIELDS, SHS_PROGRAMS } from '../lib/constants'
import { Badge, Field, PageTitle, RequireAuth, SectionLabel } from '../components/ui'
import { saveAccount } from '../lib/api'
import { timeLeft } from '../lib/access'
import { checkPhone } from '../lib/phone'

const ALLOWED = ['application/pdf', 'image/jpeg', 'image/png']
const MAX_MB = 5

function ProfileInner() {
  const { user, access, saveProfile, addDocument, removeDocument, profileComplete, parentPending } = useAuth()
  const [p, setP] = useState({ ...user.profile, phone: user.phone || '' })
  const [saved, setSaved] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => { setP({ ...user.profile, phone: user.phone || '' }) }, [user.profile, user.phone])

  const save = async (e) => {
    e.preventDefault()
    setError('')
    setSaved('')
    if (!p.shsAttended.trim() || !p.shsProgram) return setError('SHS attended and the program you studied are required.')
    setBusy(true)
    try {
      if (p.phone !== (user.phone || '')) {
        const ph = checkPhone(p.phone)
        if (ph.error) { setError(ph.error); return }
        await saveAccount(user.id, { fullName: user.fullName, phone: ph.value })
      }
      await saveProfile(p)
      setSaved('Changes saved.')
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const onFile = async (e) => {
    setError('')
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (!ALLOWED.includes(file.type)) return setError('Only PDF, JPG or PNG files are allowed.')
    if (file.size > MAX_MB * 1024 * 1024) return setError(`File is too large. Maximum is ${MAX_MB} MB.`)
    try {
      await addDocument(file)
    } catch (err) {
      setError(err.message)
    }
  }

  const remove = async (d) => {
    setError('')
    try {
      await removeDocument(d)
    } catch (err) {
      setError(err.message)
    }
  }

  return (
    <div className="space-y-6 max-w-2xl">
      <PageTitle title="Profile" />

      {!profileComplete && (
        <div className="rounded-xl bg-brand-orange/20 p-4 text-sm font-medium">
          Complete your profile: tell us the SHS you attended and the program you studied to unlock the features.
        </div>
      )}

      {parentPending && (
        <div className="card border-brand-green space-y-2">
          <h2 className="font-bold">Waiting for parent or guardian</h2>
          <p className="text-sm">
            {user.parent
              ? `${user.parent.name} (${user.parent.email}) needs to confirm your account. Your account stays limited until they do.`
              : 'A parent or guardian must confirm your account. Your account stays limited until they do.'}
          </p>
          <p className="text-xs text-neutral-500">The team confirms with your parent or guardian directly and sends them a one-time link. Once they agree, refresh this page. Automatic emails are added later.</p>
        </div>
      )}
      {user.isMinor && !parentPending && <Badge tone="green">Parent confirmed</Badge>}

      <ConfirmContact user={user} />

      <form onSubmit={save} className="card space-y-5">
        <SectionLabel>Personal information</SectionLabel>
        <Field label="Full name" hint="Your name cannot be changed once it is set. If it is wrong, contact support.">
          <input className="input bg-neutral-50 text-neutral-600" value={user.fullName} readOnly disabled />
        </Field>
        <Field label="Email" hint="Email cannot be changed.">
          <input className="input bg-neutral-50 text-neutral-600" value={user.email} readOnly disabled />
        </Field>
        <Field label="Phone number">
          <input className="input" type="tel" inputMode="tel" maxLength={18} placeholder="024 123 4567" value={p.phone} onChange={(e) => setP({ ...p, phone: e.target.value })} />
        </Field>
        <Field label="Date of birth" hint="Your date of birth cannot be changed once it is set. If it is wrong, contact support.">
          <input className="input bg-neutral-50 text-neutral-600" value={user.dateOfBirth || ''} readOnly disabled />
        </Field>

        <Field label="Gender" hint="Used only to match you to scholarships. Some are open to one gender only.">
          <select className="input" value={p.gender || ''} onChange={(e) => setP({ ...p, gender: e.target.value })}>
            <option value="">Select</option>
            <option value="female">Female</option>
            <option value="male">Male</option>
          </select>
        </Field>

        <SectionLabel>School details</SectionLabel>
        <Field label="SHS attended *"><input className="input" value={p.shsAttended} onChange={(e) => setP({ ...p, shsAttended: e.target.value })} /></Field>
        <Field label="High school program studied *">
          <select className="input" value={p.shsProgram} onChange={(e) => setP({ ...p, shsProgram: e.target.value })}>
            <option value="">Select program</option>
            {SHS_PROGRAMS.map((s) => <option key={s}>{s}</option>)}
          </select>
        </Field>
        <Field label="Funding" hint={user.isMinor ? 'Under 18: funding goes through your sponsor.' : ''}>
          <select className="input" value={p.fundingType} onChange={(e) => setP({ ...p, fundingType: e.target.value })}>
            <option value="">Select</option>
            <option>Self-funded</option>
            <option>Partial funding</option>
            <option>Fully funded</option>
          </select>
        </Field>
        <Field label="What do you want to study? (optional)">
          <select className="input" value={p.studyLevel || ''} onChange={(e) => setP({ ...p, studyLevel: e.target.value })}>
            <option value="">Level</option>
            <option>Bachelors</option>
            <option>Masters</option>
            <option>Diploma</option>
            <option>Certificate</option>
            <option>Graduate Certificate</option>
          </select>
        </Field>
        <Field label="Field you are interested in (optional)">
          <ComboBox ariaLabel="Field you are interested in" allLabel="No field chosen" placeholder="Type or pick a field" value={p.studyField || ''} onChange={(v) => setP({ ...p, studyField: v })}
            options={FIELDS.map((f) => ({ value: f.id, label: f.id }))} />
        </Field>
        <Field label="Desired programs (optional)"><input className="input" placeholder="e.g. Computer Science, Engineering" value={p.desiredPrograms} onChange={(e) => setP({ ...p, desiredPrograms: e.target.value })} /></Field>
        {error && <p className="text-red-700 text-sm" role="alert">{error}</p>}
        {saved && <p className="text-sm font-semibold text-green-800" role="status">{saved}</p>}
        <button className="btn btn-orange w-full" disabled={busy}>{busy ? 'Saving...' : 'Save changes'}</button>
      </form>

      <div className="card space-y-3">
        <SectionLabel>Documents</SectionLabel>
        <p className="text-sm text-neutral-600">PDF, JPG or PNG, up to {MAX_MB} MB each. Only you can see these files.</p>
        <div className="dropzone"><input type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={onFile} /></div>
        {user.documents.length === 0 && <p className="text-sm text-neutral-500">No documents uploaded yet.</p>}
        <ul className="space-y-2">
          {user.documents.map((d) => (
            <li key={d.id} className="flex items-center justify-between gap-3 text-sm border border-neutral-200 rounded-lg px-3 py-2">
              <span className="truncate">{d.name.replace(/^\d+-/, '')}</span>
              <button className="underline min-h-11 px-2" onClick={() => remove(d)}>Remove</button>
            </li>
          ))}
        </ul>
      </div>

      <div className="card space-y-2">
        <SectionLabel>Access</SectionLabel>
        <p className="text-sm">{access.detail}{access.expiresAt ? `, ${timeLeft(access.expiresAt)} left` : ''}</p>
        <Link to="/pricing" className="btn btn-green">See pricing</Link>
        <p className="text-sm text-neutral-600">Name, phone, password and closing your account are in <Link to="/settings" className="underline">Settings</Link>.</p>
      </div>
    </div>
  )
}


// Owner's rule (30 Nov 2026): an account needs email OR phone confirmed to open. Whichever is still open gets a Confirm button here.
// Nothing is blocked while it stays unconfirmed. The phone row shows only when SMS (Hubtel) is switched on.
function ConfirmContact({ user }) {
  const { phoneConfirmEnabled, sendContactCode, checkContactCode } = useAuth()
  const [smsOn, setSmsOn] = useState(false)
  const [open, setOpen] = useState(null) // 'email' | 'phone' while a code is out
  const [code, setCode] = useState('')
  const [msg, setMsg] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => { phoneConfirmEnabled().then(setSmsOn).catch(() => {}) }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const rows = [
    { ch: 'email', label: 'Email', value: user.email, ok: user.emailVerified },
    ...(smsOn || user.phoneVerified ? [{ ch: 'phone', label: 'Phone', value: user.phone, ok: user.phoneVerified }] : []),
  ]
  if (rows.every((r) => r.ok)) return null

  const send = async (ch) => {
    setError(''); setMsg(''); setCode(''); setBusy(true)
    try {
      const r = await sendContactCode(ch)
      setOpen(ch)
      setMsg((ch === 'phone' ? `We sent a code by SMS${r?.endsWith ? ` to the number ending ${r.endsWith}` : ''}.` : `We sent a code to ${user.email}. Check your spam folder too.`) + ' A new code cancels the one before, so use the newest.')
    } catch (err) { setError(err.message) } finally { setBusy(false) }
  }
  const check = async (e) => {
    e.preventDefault()
    setError(''); setBusy(true)
    try {
      await checkContactCode(open, code)
      setMsg(open === 'phone' ? 'Phone number confirmed.' : 'Email confirmed.')
      setOpen(null); setCode('')
    } catch (err) { setError(err.message) } finally { setBusy(false) }
  }

  return (
    <div className="card space-y-3">
      <SectionLabel>Confirm your details</SectionLabel>
      <p className="text-sm text-neutral-600">Your account works as it is. Confirming both means we can always reach you, for example to reset your password.</p>
      {rows.map((r) => (
        <div key={r.ch} className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-sm"><span className="font-semibold">{r.label}:</span> {r.value || 'not added'}</div>
          {r.ok ? <Badge tone="green">Confirmed</Badge>
            : r.value ? <button type="button" className="btn btn-outline !py-2" disabled={busy} onClick={() => send(r.ch)}>{open === r.ch ? 'Send a new code' : `Confirm ${r.label.toLowerCase()}`}</button>
            : <span className="text-sm text-neutral-500">Add a number below first</span>}
        </div>
      ))}
      {open && (
        <form onSubmit={check} className="flex flex-wrap gap-3 items-end">
          <Field label={open === 'phone' ? 'Code from the SMS' : 'Code from the email'}>
            <input className="input !w-40 tracking-widest" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} />
          </Field>
          <button className="btn btn-orange" disabled={busy || code.length !== 6}>{busy ? 'Checking...' : 'Confirm'}</button>
        </form>
      )}
      {msg && <p role="status" className="text-sm">{msg}</p>}
      {error && <p role="alert" className="text-red-700 text-sm">{error}</p>}
    </div>
  )
}

export default function Profile() {
  return (
    <RequireAuth>
      <ProfileInner />
    </RequireAuth>
  )
}
