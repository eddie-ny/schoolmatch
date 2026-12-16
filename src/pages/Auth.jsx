import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { isMinorFromDob, passwordProblem, PASSWORD_RULE } from '../lib/api'
import { supabase } from '../lib/supabase'
import { CODE_EXPIRY_TEXT, CONFIRM_BY_CODE, OTP_LENGTH } from '../lib/constants'
import { checkPhone, PHONE_HINT } from '../lib/phone'

// Read before Supabase clears the address: did the person just arrive from the email confirmation link?
const ARRIVED_CONFIRMED = /type=signup|type=email/.test(window.location.hash)
const CONFIRM_LINK_BAD = /error_code=otp_expired|error=access_denied/.test(window.location.hash)
import { DobPicker, Field, PageTitle, PasswordInput } from '../components/ui'

export function Login() {
  const { signIn, user } = useAuth()
  const nav = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const [confirmed] = useState(ARRIVED_CONFIRMED)
  const [needsCode, setNeedsCode] = useState(false)

  // The confirmation link signs the person in by itself. We end that session so they sign in on purpose.
  useEffect(() => {
    if (!confirmed) return
    supabase.auth.getSession().then(() => supabase.auth.signOut({ scope: 'local' }))
  }, [confirmed])
  useEffect(() => { if (user && !confirmed) nav('/') }, [user, nav, confirmed])

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      await signIn(email, password)
      try { localStorage.removeItem('sm_pending_confirm') } catch { /* ignore */ }
      if (confirmed) nav('/')
    } catch (err) {
      if (CONFIRM_BY_CODE && /confirm your email/i.test(err.message)) setNeedsCode(true)
      else setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  if (needsCode) return <VerifyCode email={email} firstWait={0} trial={false} />

  return (
    <div className="max-w-md mx-auto">
      <PageTitle title="Sign in" />
      {confirmed && <p role="status" className="rounded-xl bg-brand-green/25 p-4 mb-4 font-semibold">Email confirmed. Please sign in.</p>}
      {CONFIRM_LINK_BAD && <p role="alert" className="rounded-xl bg-brand-orange/25 p-4 mb-4 text-sm">That confirmation link has expired or was already used. If you already confirmed, sign in below. Otherwise sign up again.</p>}
      <form onSubmit={submit} className="card space-y-4">
        <Field label="Email"><input className="input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
        <Field label="Password"><PasswordInput required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
        {error && <p role="alert" className="text-red-700 text-sm">{error}</p>}
        {/closed or disabled/i.test(error) && <BlockedHelp email={email} />}
        <button className="btn btn-orange w-full" disabled={busy}>{busy ? 'Signing in...' : 'Sign in'}</button>
        <p className="text-xs text-neutral-600 bg-neutral-100 rounded-xl p-3">On a phone or computer that other people use, do not let the browser save your password. Sign out when you finish.</p>
        <p className="text-sm"><Link to="/forgot-password" className="underline inline-block py-3">Forgot your password?</Link></p>
        <p className="text-sm">New here? <Link to="/signup" className="underline font-semibold inline-block py-2">Create an account</Link></p>
      </form>
    </div>
  )
}


// Step two of sign-up: the person types the code from the email. Typing it confirms the address and signs them in.
// One box per digit of the code. Typing moves on, Backspace moves back, and pasting the whole code fills every box.
// OTP_LENGTH must match Supabase, Authentication > Sign In / Providers > Email > Email OTP Length.
function CodeBoxes({ value, onChange }) {
  const refs = useRef([])
  const digits = value.padEnd(OTP_LENGTH, ' ').split('').slice(0, OTP_LENGTH)
  const put = (i, d) => {
    const next = digits.map((x, k) => (k === i ? d : x)).join('').replace(/ +$/, '')
    onChange(next)
  }
  const onInput = (i, raw) => {
    const d = raw.replace(/\D/g, '')
    if (!d) return put(i, ' ')
    if (d.length > 1) { // autofill or paste of several digits
      const all = (value.slice(0, i) + d).slice(0, OTP_LENGTH)
      onChange(all)
      refs.current[Math.min(all.length, OTP_LENGTH - 1)]?.focus()
      return
    }
    put(i, d)
    if (i < OTP_LENGTH - 1) refs.current[i + 1]?.focus()
  }
  const onKey = (i, e) => {
    if (e.key === 'Backspace' && digits[i] === ' ' && i > 0) { refs.current[i - 1]?.focus() }
    if (e.key === 'ArrowLeft' && i > 0) refs.current[i - 1]?.focus()
    if (e.key === 'ArrowRight' && i < OTP_LENGTH - 1) refs.current[i + 1]?.focus()
  }
  return (
    <div className="flex justify-center gap-2" role="group" aria-label="Code from the email">
      {digits.map((d, i) => (
        <input
          key={i} ref={(el) => { refs.current[i] = el }}
          className="input !w-11 sm:!w-12 !px-0 text-2xl text-center font-semibold"
          inputMode="numeric" autoComplete={i === 0 ? 'one-time-code' : 'off'} aria-label={`Digit ${i + 1}`}
          autoFocus={i === 0} value={d.trim()} maxLength={OTP_LENGTH}
          onChange={(e) => onInput(i, e.target.value)} onKeyDown={(e) => onKey(i, e)} onFocus={(e) => e.target.select()}
        />
      ))}
    </div>
  )
}

// Shown when sign-in fails because the account is disabled or closed, so the person can reach Jamba.
// Same contacts as the Contact page.
function BlockedHelp({ email }) {
  const text = `Hello Jamba, I cannot sign in. My account says it is closed or disabled. My email is ${email.trim()}.`
  return (
    <div className="rounded-xl bg-brand-orange/20 p-4 space-y-2 text-sm">
      <p className="font-semibold">Contact Jamba support</p>
      <a className="btn btn-outline w-full" href={`https://wa.me/233205658716?text=${encodeURIComponent(text)}`} target="_blank" rel="noreferrer">WhatsApp +233 20 565 8716</a>
      <a className="btn btn-outline w-full" href={`mailto:info@inbox.jambaconsult.com?subject=${encodeURIComponent('Cannot sign in')}&body=${encodeURIComponent(text)}`}>Email info@inbox.jambaconsult.com</a>
      <p>Or call +233 20 565 8716, or see <Link to="/contact" className="underline">all contact options</Link>.</p>
    </div>
  )
}

function VerifyCode({ email, firstWait = 60, trial = true, keptUntil = null }) {
  const { verifySignupCode, resendConfirmation, phoneConfirmEnabled, sendPhoneCode, checkPhoneCode } = useAuth()
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const [wait, setWait] = useState(firstWait)
  // 'email' = the code from the sign-up email; 'phone' = a code by SMS (D6). SMS is offered only once Hubtel is set up.
  const [via, setVia] = useState('email')
  const [smsOn, setSmsOn] = useState(false)
  const [smsTo, setSmsTo] = useState('')
  useEffect(() => { phoneConfirmEnabled().then(setSmsOn).catch(() => {}) }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (wait <= 0) return
    const t = setTimeout(() => setWait(wait - 1), 1000)
    return () => clearTimeout(t)
  }, [wait])

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    setMsg('')
    const clean = code.replace(/\s+/g, '')
    if (clean.length !== OTP_LENGTH || !/^\d+$/.test(clean)) return setError(via === 'phone' ? 'Enter the code from the SMS. It is made of numbers only.' : 'Enter the code from the email. It is made of numbers only.')
    setBusy(true)
    try {
      if (via === 'phone') await checkPhoneCode(email, clean)
      else await verifySignupCode(email, clean)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const resend = async () => {
    setError('')
    setMsg('')
    setBusy(true)
    try {
      if (via === 'phone') {
        const r = await sendPhoneCode(email)
        setSmsTo(r?.endsWith || '')
        setMsg('A new code is on its way by SMS. Use only the newest one. Older codes stop working.')
      } else {
        await resendConfirmation(email)
        setMsg('A new code is on its way. Use only the newest email. Older codes stop working.')
      }
    } catch (err) {
      setError(err.message)
    } finally {
      setWait(60)
      setBusy(false)
    }
  }

  const usePhone = async () => {
    setError('')
    setMsg('')
    setCode('')
    setBusy(true)
    try {
      const r = await sendPhoneCode(email)
      setSmsTo(r?.endsWith || '')
      setVia('phone')
      setWait(60)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const phone = via === 'phone'
  const sentTo = phone ? `your phone${smsTo ? ` (number ending ${smsTo})` : ''}` : email
  return (
    <div className="max-w-md mx-auto">
      <PageTitle title="Enter your code" sub={`We sent a code to ${sentTo}.${trial ? ' Your 24-hour free trial starts when you sign up.' : ''}`} />
      {keptUntil && <KeptSignupNote until={keptUntil} />}
      <form onSubmit={submit} className="card space-y-4">
        <Field label={phone ? 'Code from the SMS' : 'Code from the email'}><CodeBoxes value={code} onChange={setCode} /></Field>
        {error && <p role="alert" className="text-red-700 text-sm">{error}</p>}
        {msg && <p role="status" className="text-sm">{msg}</p>}
        <button className="btn btn-orange w-full" disabled={busy}>{busy ? 'Checking...' : 'Confirm and continue'}</button>
        <p className="text-sm text-neutral-600">{phone ? 'An SMS usually arrives within a minute. Only ask for a new code if nothing has arrived.' : 'Emails can take a few minutes. Check your spam folder first. Only ask for a new code if nothing has arrived after a few minutes.'} A new code cancels the one before, so always use the newest.{phone ? '' : ` ${CODE_EXPIRY_TEXT}`}</p>
        <button type="button" className="btn btn-outline w-full" onClick={resend} disabled={busy || wait > 0}>
          {wait > 0 ? `Send a new code in ${wait}s` : 'Send a new code'}
        </button>
        {smsOn && !phone && <button type="button" className="underline text-sm w-full" onClick={usePhone} disabled={busy}>No email? Send the code to my phone by SMS instead</button>}
        {phone && <button type="button" className="underline text-sm w-full" onClick={() => { setVia('email'); setCode(''); setError(''); setMsg('') }}>Use the code from the email instead</button>}
      </form>
    </div>
  )
}

// Shown when the same email started signing up less than 30 minutes ago (step298). Supabase keeps that first try as it was.
function KeptSignupNote({ until }) {
  const at = new Date(until).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  return (
    <div role="status" className="rounded-xl border-2 border-brand-orange bg-brand-orange/10 p-4 mb-4 text-sm space-y-2">
      <p className="font-semibold">You started signing up with this email less than 30 minutes ago, so we kept that first try.</p>
      <p>Your name, phone, date of birth and password are the ones from the first try. After you enter the code, you can change your phone on Profile and your password in Settings.</p>
      <p>Your name, date of birth and parent or guardian details cannot be changed later. If any of them were wrong, do not enter the code: sign up again from {at}.</p>
    </div>
  )
}

// Step two of sign-up when the email holds a link (CONFIRM_BY_CODE is false).
function CheckEmailLink({ email, firstWait = 60 }) {
  const { resendConfirmation } = useAuth()
  const [wait, setWait] = useState(firstWait)
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (wait <= 0) return
    const t = setTimeout(() => setWait(wait - 1), 1000)
    return () => clearTimeout(t)
  }, [wait])

  const resend = async () => {
    setMsg('')
    setBusy(true)
    try {
      await resendConfirmation(email)
      setMsg('Sent. Use only this newest email. Older links stop working.')
    } catch (err) {
      setMsg(err.message)
    } finally {
      setWait(60)
      setBusy(false)
    }
  }

  return (
    <div className="max-w-md mx-auto card space-y-3">
      <h1 className="text-2xl font-bold">Check your email</h1>
      <p>We sent a confirmation link to <b>{email}</b>. Click it to finish creating your account. Your 24-hour free trial starts when you sign up.</p>
      <p className="font-semibold">Use only the newest email. Older links stop working.</p>
      <p className="text-sm text-neutral-600">Emails can take a few minutes. Check your spam folder first. Only ask for a new one if nothing has arrived after a few minutes.</p>
      <p className="text-sm text-neutral-600">No email at all? This address may already have an account. <Link to="/login" className="underline font-semibold">Sign in</Link> or <Link to="/forgot-password" className="underline font-semibold">reset your password</Link>.</p>
      {msg && <p role="status" className="text-sm">{msg}</p>}
      <div className="flex flex-wrap gap-3">
        <button className="btn btn-outline" onClick={resend} disabled={busy || wait > 0}>
          {wait > 0 ? `Resend confirmation email in ${wait}s` : busy ? 'Sending...' : 'Resend confirmation email'}
        </button>
        <Link to="/login" className="btn btn-orange">Go to sign in</Link>
      </div>
    </div>
  )
}

export function Signup() {
  const { signUp, user } = useAuth()
  const nav = useNavigate()
  const [f, setF] = useState({
    fullName: '', phone: '', email: '', password: '', dateOfBirth: '', gender: '',
    parentName: '', parentPhone: '', parentEmail: '', consent: false,
  })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [sentTo, setSentTo] = useState('')
  const [exists, setExists] = useState(false)
  const [keptUntil, setKeptUntil] = useState(null)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })
  const minor = isMinorFromDob(f.dateOfBirth)

  useEffect(() => { if (user) nav('/profile') }, [user, nav])

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    setExists(false)
    if (!f.dateOfBirth) return setError('Please choose your full date of birth (day, month and year).')
    if (passwordProblem(f.password)) return setError(PASSWORD_RULE)
    if (!f.consent) return setError('Please accept the terms and the privacy notice to continue.')
    if (minor && (!f.parentName || !f.parentPhone || !f.parentEmail)) return setError('A parent or guardian name, phone and email are required for under 18s.')
    const ph = checkPhone(f.phone)
    if (ph.error) return setError(ph.error)
    const pp = minor ? checkPhone(f.parentPhone) : { value: '' }
    if (pp.error) return setError('Parent or guardian phone: ' + pp.error)
    setBusy(true)
    try {
      const res = await signUp({ ...f, phone: ph.value, parentPhone: pp.value })
      if (res.alreadyRegistered) {
        setExists(true)
      } else if (res.needsConfirm) {
        setKeptUntil(res.keptUntil)
        setSentTo(f.email.trim())
      }
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  if (sentTo) return CONFIRM_BY_CODE ? <VerifyCode email={sentTo} keptUntil={keptUntil} /> : <CheckEmailLink email={sentTo} />

  return (
    <div className="max-w-md mx-auto">
      <PageTitle title="Create your account" sub="Your 24-hour free trial starts when you sign up. You can finish your profile later." />
      <form onSubmit={submit} className="card space-y-4">
        <Field label="Full name"><input className="input" required autoComplete="name" value={f.fullName} onChange={set('fullName')} /></Field>
        <Field label="Phone" hint={PHONE_HINT}><input className="input" type="tel" inputMode="tel" maxLength={18} required autoComplete="tel" value={f.phone} onChange={set('phone')} placeholder="024 123 4567" /></Field>
        <Field label="Email"><input className="input" type="email" required autoComplete="email" value={f.email} onChange={set('email')} /></Field>
        <Field label="Password" hint="At least 8 characters, with upper case, lower case and numbers."><PasswordInput required autoComplete="new-password" value={f.password} onChange={set('password')} /></Field>
        <Field label="Date of birth" hint="We ask so we can get a parent or guardian to confirm accounts for under 18s."><DobPicker value={f.dateOfBirth} onChange={(v) => { setF((cur) => ({ ...cur, dateOfBirth: v })); setError('') }} /></Field>
        <Field label="Gender (optional)" hint="Some scholarships are open to one gender only. You can skip this and add it on Profile later.">
          <select className="input" value={f.gender} onChange={set('gender')}>
            <option value="">Prefer not to say</option>
            <option value="female">Female</option>
            <option value="male">Male</option>
          </select>
        </Field>

        {minor && (
          <div className="rounded-xl border-2 border-brand-green p-4 space-y-4 bg-brand-green/10">
            <p className="text-sm font-semibold">You are under 18. A parent or guardian must confirm your account. Your account stays limited until they do.</p>
            <Field label="Parent or guardian name"><input className="input" value={f.parentName} onChange={set('parentName')} /></Field>
            <Field label="Parent or guardian phone" hint={PHONE_HINT}><input className="input" type="tel" inputMode="tel" maxLength={18} value={f.parentPhone} onChange={set('parentPhone')} placeholder="024 123 4567" /></Field>
            <Field label="Parent or guardian email"><input className="input" type="email" value={f.parentEmail} onChange={set('parentEmail')} /></Field>
          </div>
        )}

        <label className="flex gap-3 items-start text-sm">
          <input type="checkbox" className="mt-1 w-5 h-5 shrink-0" checked={f.consent} onChange={set('consent')} />
          <span>
            I agree to the <Link to="/terms" className="underline">Terms of use</Link>, the <Link to="/acceptable-use" className="underline">Acceptable use policy</Link> and the <Link to="/privacy" className="underline">Privacy notice</Link>{minor ? ', and my parent or guardian has been told about them' : ''}.
          </span>
        </label>

        {exists && (
          <p role="alert" className="rounded-xl bg-brand-orange/25 p-3 text-sm">
            This email already has an account. <Link to="/login" className="underline font-semibold">Sign in</Link> instead, or <Link to="/forgot-password" className="underline font-semibold">reset your password</Link> if you forgot it.
          </p>
        )}
        {error && <p className="text-red-700 text-sm">{error}</p>}
        <button className="btn btn-orange w-full disabled:opacity-50 disabled:cursor-not-allowed" disabled={busy || !f.consent}>{busy ? 'Creating...' : 'Create account'}</button>
        <p className="text-xs text-neutral-600 bg-neutral-100 rounded-xl p-3">On a phone or computer that other people use, do not let the browser save your password. Sign out when you finish.</p>
        <p className="text-sm">Already have an account? <Link to="/login" className="underline font-semibold inline-block py-2">Sign in</Link></p>
      </form>
    </div>
  )
}

export function ForgotPassword() {
  const { requestPasswordReset } = useAuth()
  const [email, setEmail] = useState('')
  const [done, setDone] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [wait, setWait] = useState(0) // seconds until another link can be requested

  useEffect(() => {
    if (wait <= 0) return
    const t = setTimeout(() => setWait(wait - 1), 1000)
    return () => clearTimeout(t)
  }, [wait])

  const submit = async (e) => {
    e?.preventDefault()
    setError('')
    setBusy(true)
    try {
      await requestPasswordReset(email)
      setDone(true)
      setWait(60)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="max-w-md mx-auto">
      <PageTitle title="Reset your password" />
      {done ? (
        <div className="card space-y-3">
          <p>If an account exists for <b>{email}</b>, a reset link is on its way. The link can be used once and expires 30 minutes after it is sent.</p>
          <p className="text-sm text-neutral-600">Sending another link cancels the one before. If you get more than one email, use the newest.</p>
          <p className="text-sm text-neutral-600">Nothing arrived? Check your spam folder.</p>
          {error && <p className="text-red-700 text-sm">{error}</p>}
          <div className="flex flex-wrap gap-3">
            <button className="btn btn-outline" onClick={submit} disabled={busy || wait > 0}>
              {wait > 0 ? `Send another link in ${wait}s` : busy ? 'Sending...' : 'Send another link'}
            </button>
            <Link to="/login" className="btn btn-orange">Back to sign in</Link>
          </div>
        </div>
      ) : (
        <form onSubmit={submit} className="card space-y-4">
          <Field label="Email"><input className="input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
          {error && <p className="text-red-700 text-sm">{error}</p>}
          <button className="btn btn-orange w-full" disabled={busy}>{busy ? 'Sending...' : 'Send reset link'}</button>
        </form>
      )}
    </div>
  )
}

export function ResetPassword() {
  const { recovering, setNewPassword, user } = useAuth()
  const nav = useNavigate()
  const [pw, setPw] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)
  const [busy, setBusy] = useState(false)
  // Supabase sends people back with #error_code=otp_expired when the link is expired or already used.
  const [linkProblem] = useState(() => /error_code=otp_expired|error=access_denied/.test(window.location.hash + window.location.search))

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    if (passwordProblem(pw)) return setError(PASSWORD_RULE)
    if (pw !== confirm) return setError('The two passwords do not match.')
    setBusy(true)
    try {
      await setNewPassword(pw)
      setDone(true)
      setTimeout(() => nav('/'), 1500)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  if (!recovering && !user) {
    return (
      <div className="max-w-md mx-auto card space-y-3">
        <p>{linkProblem ? 'This reset link has expired or was already used. Each link works once.' : 'This reset link is missing, expired or already used.'}</p>
        <Link to="/forgot-password" className="btn btn-orange">Request a new link</Link>
      </div>
    )
  }

  return (
    <div className="max-w-md mx-auto">
      <PageTitle title="Choose a new password" />
      {done ? <p className="card">Password updated. Taking you home...</p> : (
        <form onSubmit={submit} className="card space-y-4">
          <Field label="New password" hint="At least 8 characters, with upper case, lower case and numbers."><PasswordInput required autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} /></Field>
          <Field label="Confirm new password"><PasswordInput required autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} /></Field>
          {error && <p className="text-red-700 text-sm">{error}</p>}
          <button className="btn btn-orange w-full" disabled={busy}>{busy ? 'Saving...' : 'Save password'}</button>
        </form>
      )}
    </div>
  )
}
