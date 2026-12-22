import { useEffect, useState } from 'react'
import { BackHandler, Image, Linking, ScrollView, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useAuth } from './AuthContext'
import * as api from './lib/api'
import { PHONE_HINT, checkPhone } from './lib/phone'
import { OTP_LENGTH, SITE, colors } from './lib/constants'
import { PASSWORD_RULE, dobFromParts, isMinorFromDob, passwordProblem } from './lib/validation'
import { BackLink, Button, Card, CodeBoxes, ErrorText, Field, H2, Input, Notice, PasswordInput, Screen, Seg, SelectField, Steps, Tick, Title, styles } from './ui'

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

// Android's back button does the same as the back link on the page.
function useBack(fn, on = true) {
  useEffect(() => {
    if (!on || !fn) return undefined
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { fn(); return true })
    return () => sub.remove()
  }, [on]) // eslint-disable-line react-hooks/exhaustive-deps
}

// ---------- First page ----------
export function Welcome({ goLogin, goSignup }) {
  const { notice } = useAuth()
  const insets = useSafeAreaInsets()
  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.green }} contentContainerStyle={{ flexGrow: 1, justifyContent: 'space-between', gap: 24, paddingHorizontal: 24, paddingTop: insets.top + 24, paddingBottom: insets.bottom + 28 }}>
      <Text style={{ fontSize: 32, fontWeight: '700', color: colors.ink }}>Jamba</Text>
      <Image source={require('../assets/cap.png')} style={{ width: '88%', maxWidth: 300, height: 210, alignSelf: 'center' }} resizeMode="contain" accessible={false} />
      <View style={{ gap: 14 }}>
        <Text accessibilityRole="header" style={{ fontSize: 38, lineHeight: 44, fontWeight: '700', color: colors.ink }}>Find the school that fits your results</Text>
        <Text style={{ fontSize: 17, lineHeight: 25, color: colors.ink, marginBottom: 6 }}>Schools and scholarships, in Ghana and abroad.</Text>
        {!!notice && <View style={{ backgroundColor: '#fff', borderRadius: 14, padding: 14 }}><Text style={{ fontSize: 15, lineHeight: 21, color: colors.ink }}>{notice}</Text></View>}
        <Button variant="dark" label="Create account" onPress={goSignup} />
        <Button variant="white" label="Sign in" onPress={goLogin} />
      </View>
    </ScrollView>
  )
}

// ---------- Sign in ----------
export function Login({ goSignup, onBack }) {
  const { notice, clearNotice } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [needsCode, setNeedsCode] = useState(false)
  const [reset, setReset] = useState(false)
  const [sent, setSent] = useState(false)

  const leaveReset = () => { setReset(false); setSent(false); setError('') }
  useBack(leaveReset, reset)

  const sendReset = async () => {
    setError('')
    setBusy(true)
    try { await api.requestPasswordReset(email.trim()); setSent(true) } catch (err) { setError(err.message) } finally { setBusy(false) }
  }

  const submit = async () => {
    clearNotice()
    setError('')
    setBusy(true)
    try {
      await api.signIn(email.trim(), password)
      // On success the auth listener in AuthContext moves the app to the next screen.
    } catch (err) {
      if (/confirm your email/i.test(err.message)) setNeedsCode(true)
      else setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  if (needsCode) return <VerifyCode email={email.trim()} firstWait={0} onBack={() => setNeedsCode(false)} />
  if (reset) {
    return (
      <Screen>
        <BackLink label="Sign in" onPress={leaveReset} />
        <Title title="Forgot password?" sub="We will email you a link to choose a new one." />
        <Field label="Email">
          <Input placeholder="you@example.com" keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email" value={email} onChangeText={(v) => { setEmail(v); setSent(false) }} />
        </Field>
        <ErrorText>{error}</ErrorText>
        {sent && <Notice>If an account uses that email, a link is on its way. Open it on this phone, choose a new password, then come back and sign in. The link works once, for 30 minutes. If you ask again, use only the newest email.</Notice>}
        <Button label={sent ? 'Send again' : 'Send the link'} busy={busy} disabled={!email.trim()} onPress={sendReset} />
      </Screen>
    )
  }
  return (
    <Screen>
      <BackLink label="Back" onPress={onBack} />
      <Title title="Welcome back" />
      <Notice>{notice}</Notice>
      <Field label="Email">
        <Input placeholder="you@example.com" keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email" value={email} onChangeText={setEmail} />
      </Field>
      <Field label="Password">
        <PasswordInput placeholder="Your password" autoComplete="current-password" value={password} onChangeText={setPassword} />
      </Field>
      <ErrorText>{error}</ErrorText>
      <Button label="Sign in" busy={busy} disabled={!email.trim() || !password} onPress={submit} />
      <Button variant="plain" label="Forgot password?" onPress={() => { setReset(true); setError('') }} />
      <Text style={styles.small}>On a phone that other people use, sign out when you finish.</Text>
      <View style={{ gap: 12, marginTop: 12 }}>
        <Text style={styles.sub}>New here?</Text>
        <Button variant="outline" label="Create account" onPress={goSignup} />
      </View>
    </Screen>
  )
}

// ---------- Step two of sign-up: the code from the email ----------
// OTP_LENGTH must match Supabase, Authentication, Email, "Email OTP Length".
export function VerifyCode({ email, firstWait = 60, onBack, keptUntil = null }) {
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const [wait, setWait] = useState(firstWait)
  // 'email' = code from the sign-up email; 'phone' = code by SMS through Hubtel (D6, 30 Nov 2026), offered only when it is set up.
  const [via, setVia] = useState('email')
  const [smsOn, setSmsOn] = useState(false)
  const [smsTo, setSmsTo] = useState('')
  useBack(onBack)
  useEffect(() => { api.phoneConfirmEnabled().then(setSmsOn).catch(() => {}) }, [])

  useEffect(() => {
    if (wait <= 0) return
    const t = setTimeout(() => setWait(wait - 1), 1000)
    return () => clearTimeout(t)
  }, [wait])

  const phone = via === 'phone'
  const submit = async () => {
    setError('')
    setMsg('')
    const clean = code.replace(/\s+/g, '')
    if (clean.length !== OTP_LENGTH || !/^\d+$/.test(clean)) return setError(phone ? 'Enter the code from the SMS. It is made of numbers only.' : 'Enter the code from the email. It is made of numbers only.')
    setBusy(true)
    try {
      if (phone) await api.checkPhoneCode(email, clean)
      else await api.verifySignupCode(email, clean)
      // On success the person is signed in and the auth listener moves the app on.
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  const resend = async () => {
    setError('')
    setMsg('')
    setBusy(true)
    try {
      if (phone) {
        const r = await api.sendPhoneCode(email)
        setSmsTo(r?.endsWith || '')
        setMsg('A new code is on its way by SMS. Use only the newest one. Older codes stop working.')
      } else {
        await api.resendConfirmation(email)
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
      const r = await api.sendPhoneCode(email)
      setSmsTo(r?.endsWith || '')
      setVia('phone')
      setWait(60)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const sentTo = phone ? `your phone${smsTo ? ` (number ending ${smsTo})` : ''}` : email
  return (
    <Screen gap={20}>
      {onBack && <BackLink label="Sign in" onPress={onBack} />}
      <Title title="Enter your code" sub={`We sent ${OTP_LENGTH} numbers to ${sentTo}.`} />
      {keptUntil && <KeptSignupNote until={keptUntil} />}
      <CodeBoxes value={code} onChange={setCode} length={OTP_LENGTH} autoFocus />
      <ErrorText>{error}</ErrorText>
      <Notice>{msg}</Notice>
      <Button label="Confirm" busy={busy} onPress={submit} />
      <Text style={styles.sub}>{phone ? 'Nothing yet? An SMS usually takes a minute.' : 'Nothing yet? Check your spam folder. A code works for 30 minutes.'} A new code cancels the one before.</Text>
      <Button variant="outline" label={wait > 0 ? `Send a new code in ${wait}s` : 'Send a new code'} disabled={busy || wait > 0} onPress={resend} />
      {smsOn && !phone && <Button variant="plain" label="Send it by SMS instead" onPress={usePhone} />}
      {phone && <Button variant="plain" label="Use the code from the email" onPress={() => { setVia('email'); setCode(''); setError(''); setMsg('') }} />}
    </Screen>
  )
}

// Shown when the same email started signing up less than 30 minutes ago (step298). Supabase keeps that first try as it was.
function KeptSignupNote({ until }) {
  const d = new Date(until)
  const at = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
  return (
    <Card>
      <Text style={[styles.small, { fontWeight: '700', color: colors.ink }]}>You started signing up with this email less than 30 minutes ago, so we kept that first try.</Text>
      <Text style={styles.small}>Your name, phone, date of birth and password are the ones from the first try. After you enter the code, you can change your phone in My details and your password in Settings.</Text>
      <Text style={styles.small}>Your name, date of birth and parent or guardian details cannot be changed later. If any of them were wrong, do not enter the code: sign up again from {at}.</Text>
    </Card>
  )
}

// ---------- Sign up ----------
export function Signup({ goLogin, onBack }) {
  const [step, setStep] = useState(1)
  useBack(() => setStep(1), step === 2)
  const [f, setF] = useState({ fullName: '', phone: '', email: '', password: '', day: '', month: '', year: '', gender: '', parentName: '', parentPhone: '', parentEmail: '', consent: false })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [sentTo, setSentTo] = useState('')
  const [exists, setExists] = useState(false)
  const [keptUntil, setKeptUntil] = useState(null)
  const set = (k) => (v) => setF((cur) => ({ ...cur, [k]: v }))
  const dateOfBirth = dobFromParts(f.day, f.month, f.year)
  const minor = isMinorFromDob(dateOfBirth)

  const next = () => {
    setError('')
    if (passwordProblem(f.password)) return setError(PASSWORD_RULE)
    const ph = checkPhone(f.phone)
    if (ph.error) return setError(ph.error)
    return setStep(2)
  }

  const submit = async () => {
    setError('')
    setExists(false)
    if (!dateOfBirth) return setError('Please enter your full date of birth (day, month and year) as a real date in the past.')
    if (passwordProblem(f.password)) return setError(PASSWORD_RULE)
    if (!f.consent) return setError('Please accept the terms and the privacy notice to continue.')
    if (minor && (!f.parentName.trim() || !f.parentPhone.trim() || !f.parentEmail.trim())) return setError('A parent or guardian name, phone and email are required for under 18s.')
    const ph = checkPhone(f.phone)
    if (ph.error) return setError(ph.error)
    const pp = minor ? checkPhone(f.parentPhone) : { value: '' }
    if (pp.error) return setError('Parent or guardian phone: ' + pp.error)
    setBusy(true)
    try {
      const email = f.email.trim()
      const res = await api.signUp({
        fullName: f.fullName.trim(), phone: ph.value, email, password: f.password, dateOfBirth, gender: f.gender,
        parentName: f.parentName.trim(), parentPhone: pp.value, parentEmail: f.parentEmail.trim(),
      })
      if (res.alreadyRegistered) setExists(true)
      else if (res.needsConfirm) { setKeptUntil(res.keptUntil); setSentTo(email) }
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  if (sentTo) return <VerifyCode email={sentTo} onBack={goLogin} keptUntil={keptUntil} />

  const open = (path) => Linking.openURL(SITE + path)
  const ready = f.fullName.trim() && f.phone.trim() && f.email.trim() && f.password
  if (step === 1) {
    return (
      <Screen key="one" footer={<Button label="Next" disabled={!ready} onPress={next} style={{ flex: 1 }} />}>
        <BackLink label="Back" onPress={onBack} />
        <Steps at={1} />
        <Title title="Create your account" sub="Free to try for 24 hours." />
        <Field label="Full name"><Input placeholder="As on your results slip" autoComplete="name" value={f.fullName} onChangeText={set('fullName')} /></Field>
        <Field label="Phone" hint={PHONE_HINT}><Input keyboardType="phone-pad" autoComplete="tel" placeholder="024 123 4567" value={f.phone} onChangeText={set('phone')} /></Field>
        <Field label="Email"><Input placeholder="you@example.com" keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email" value={f.email} onChangeText={set('email')} /></Field>
        <Field label="Password" hint="Use capital and small letters, and a number."><PasswordInput placeholder="At least 8 characters" autoComplete="new-password" value={f.password} onChangeText={set('password')} /></Field>
        <ErrorText>{error}</ErrorText>
        <Button variant="plain" label="I already have an account" onPress={goLogin} />
      </Screen>
    )
  }
  return (
    <Screen key="two" footer={<Button label="Create account" busy={busy} onPress={submit} style={{ flex: 1 }} />}>
      <BackLink label="Back" onPress={() => { setStep(1); setError(''); setExists(false) }} />
      <Steps at={2} />
      <Title title="When were you born?" sub="If you are under 18, a parent or guardian confirms your account." />
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Input style={{ flex: 1, minWidth: 0, paddingHorizontal: 8, textAlign: 'center' }} keyboardType="number-pad" placeholder="Day" accessibilityLabel="Day of birth" maxLength={2} value={f.day} onChangeText={set('day')} />
        <View style={{ flex: 2 }}><SelectField title="Month of birth" placeholder="Month" value={f.month} onChange={set('month')} options={MONTHS.map((m, i) => ({ value: String(i + 1), label: m }))} /></View>
        <Input style={{ flex: 1.3, minWidth: 0, paddingHorizontal: 8, textAlign: 'center' }} keyboardType="number-pad" placeholder="Year" accessibilityLabel="Year of birth" maxLength={4} value={f.year} onChangeText={set('year')} />
      </View>
      {minor && (
        <Card style={{ backgroundColor: colors.greenSoft }}>
          <H2>Your parent or guardian</H2>
          <Text style={styles.small}>Your account stays limited until they confirm it.</Text>
          <Field label="Name"><Input value={f.parentName} onChangeText={set('parentName')} /></Field>
          <Field label="Phone" hint={PHONE_HINT}><Input keyboardType="phone-pad" placeholder="024 123 4567" value={f.parentPhone} onChangeText={set('parentPhone')} /></Field>
          <Field label="Email"><Input keyboardType="email-address" autoCapitalize="none" autoCorrect={false} value={f.parentEmail} onChangeText={set('parentEmail')} /></Field>
        </Card>
      )}
      <Field label="Gender (optional)" hint="Some scholarships are for women or men only.">
        <Seg value={f.gender} onChange={set('gender')} options={[['female', 'Female'], ['male', 'Male'], ['', 'Skip']]} />
      </Field>
      <Tick on={f.consent} onPress={() => set('consent')(!f.consent)} label="I agree to the terms and the privacy notice">
        I agree to the <Text style={styles.link} onPress={() => open('/terms')}>Terms of use</Text>, the <Text style={styles.link} onPress={() => open('/acceptable-use')}>Acceptable use policy</Text> and the <Text style={styles.link} onPress={() => open('/privacy')}>Privacy notice</Text>{minor ? ', and my parent or guardian has been told about them' : ''}.
      </Tick>
      {exists && <><Notice tone="orange">This email already has an account.</Notice><Button variant="outline" label="Sign in" onPress={goLogin} /></>}
      <ErrorText>{error}</ErrorText>
    </Screen>
  )
}

// ---------- Two-step verification at sign-in (only for students who turned it on) ----------
export function MfaChallenge() {
  const { signOut, refresh } = useAuth()
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async () => {
    setError('')
    setBusy(true)
    try {
      const f = await api.mfaFactor()
      if (!f) throw new Error('No authenticator is set up on this account.')
      await api.mfaVerifyCode(f.id, code)
      await refresh()
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <Screen gap={20}>
      <Title title="Enter your code" sub="Open your authenticator app and type the 6 numbers for Jamba." />
      <CodeBoxes value={code} onChange={setCode} autoFocus />
      <ErrorText>{error}</ErrorText>
      <Button label="Continue" busy={busy} disabled={code.length < 6} onPress={submit} />
      <Text style={styles.small}>Lost your phone? Contact support. We check who you are before we reset anything.</Text>
      <Button variant="plain" label="Sign out" onPress={signOut} />
    </Screen>
  )
}
