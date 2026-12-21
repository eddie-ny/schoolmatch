import { useEffect, useMemo, useRef, useState } from 'react'
import { ActivityIndicator, Linking, Modal, Pressable, Text, View } from 'react-native'
import { WebView } from 'react-native-webview'
import * as DocumentPicker from 'expo-document-picker'
import { useAuth } from './AuthContext'
import { ConfirmDialog } from './Chrome'
import { useSaved } from './SavedContext'
import { usePull } from './SchoolParts'
import * as api from './lib/api'
import { getAccess, timeLeft } from './lib/access'
import { PHONE_HINT, checkPhone } from './lib/phone'
import { FIELDS, PAYMENTS, SHS_PROGRAMS, SITE, colors } from './lib/constants'
import { PASSWORD_RULE, passwordProblem } from './lib/validation'
import { groupPrograms } from './lib/variants'
import { ShellActions } from './ui'
import { Badge, BackLink, Button, Card, CodeBoxes, ErrorText, Field, Input, Notice, PasswordInput, Screen, SelectField, Title, styles } from './ui'
import { useContext } from 'react'

const opts = (list, any) => [{ value: '', label: any }, ...list.map((x) => ({ value: x, label: x }))]
const FUNDING = ['Self-funded', 'Partial funding', 'Fully funded']
const LEVELS = ['Bachelors', 'Masters', 'Diploma', 'Certificate', 'Graduate Certificate']
const Section = ({ children }) => <Text style={{ fontSize: 12, fontWeight: '700', letterSpacing: 1, textTransform: 'uppercase', color: colors.muted }}>{children}</Text>

// ---------- Profile (editable, same fields as the website) ----------

// Owner's rule (30 Nov 2026): an account needs email OR phone confirmed to open. Whichever is still open gets a Confirm button here.
// Nothing is blocked while it stays unconfirmed. The phone row shows only when SMS (Hubtel) is switched on. Same as the website.
function ConfirmContact({ user, refresh }) {
  const [smsOn, setSmsOn] = useState(false)
  const [open, setOpen] = useState(null)
  const [code, setCode] = useState('')
  const [msg, setMsg] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => { api.phoneConfirmEnabled().then(setSmsOn).catch(() => {}) }, [])
  const rows = [
    { ch: 'email', label: 'Email', value: user.email, ok: user.emailVerified },
    ...(smsOn || user.phoneVerified ? [{ ch: 'phone', label: 'Phone', value: user.phone, ok: user.phoneVerified }] : []),
  ]
  if (rows.every((r) => r.ok)) return null
  const send = async (ch) => {
    setError(''); setMsg(''); setCode(''); setBusy(true)
    try {
      const r = await api.sendContactCode(ch)
      setOpen(ch)
      setMsg((ch === 'phone' ? `We sent a code by SMS${r?.endsWith ? ` to the number ending ${r.endsWith}` : ''}.` : `We sent a code to ${user.email}. Check your spam folder too.`) + ' A new code cancels the one before, so use the newest.')
    } catch (err) { setError(err.message) } finally { setBusy(false) }
  }
  const check = async () => {
    setError(''); setBusy(true)
    try {
      await api.checkContactCode(open, code)
      setMsg(open === 'phone' ? 'Phone number confirmed.' : 'Email confirmed.')
      setOpen(null); setCode('')
      await refresh()
    } catch (err) { setError(err.message) } finally { setBusy(false) }
  }
  return (
    <Card>
      <Text style={{ fontSize: 13, fontWeight: '700', letterSpacing: 0.6, textTransform: 'uppercase', color: colors.muted }}>Confirm your details</Text>
      <Text style={styles.hint}>Your account works as it is. Confirming both means we can always reach you, for example to reset your password.</Text>
      {rows.map((r) => (
        <View key={r.ch} style={{ gap: 8 }}>
          <Text style={{ fontSize: 15, color: colors.ink }}><Text style={{ fontWeight: '700' }}>{r.label}: </Text>{r.value || 'not added'}</Text>
          {r.ok ? <Badge tone="green">Confirmed</Badge>
            : r.value ? <Button variant="outline" label={open === r.ch ? 'Send a new code' : `Confirm ${r.label.toLowerCase()}`} disabled={busy} onPress={() => send(r.ch)} />
            : <Text style={styles.hint}>Add a number below first.</Text>}
        </View>
      ))}
      {!!open && (
        <View style={{ gap: 10 }}>
          <Field label={open === 'phone' ? 'Code from the SMS' : 'Code from the email'}><CodeBoxes value={code} onChange={setCode} length={6} autoFocus /></Field>
          <Button label={busy ? 'Checking...' : 'Confirm'} busy={busy} disabled={code.length !== 6} onPress={check} />
        </View>
      )}
      <Notice>{msg}</Notice>
      <ErrorText>{error}</ErrorText>
    </Card>
  )
}

export function ProfilePage({ onBack }) {
  const { user, refresh } = useAuth()
  const { openPage } = useContext(ShellActions)
  const [p, setP] = useState({ ...user.profile, phone: user.phone || '' })
  const [msg, setMsg] = useState({ ok: '', err: '' })
  const [busy, setBusy] = useState(false)
  const set = (k) => (v) => setP((c) => ({ ...c, [k]: v }))
  const access = getAccess(user)
  const parentPending = user.isMinor && !user.parent?.confirmedAt
  const complete = !!(user.profile.shsAttended.trim() && user.profile.shsProgram)

  const save = async () => {
    setMsg({ ok: '', err: '' })
    if (!p.shsAttended.trim() || !p.shsProgram) return setMsg({ ok: '', err: 'SHS attended and the program you studied are required.' })
    setBusy(true)
    try {
      if (p.phone.trim() !== (user.phone || '')) {
        const ph = checkPhone(p.phone)
        if (ph.error) return setMsg({ ok: '', err: ph.error })
        await api.saveAccount(user.id, { fullName: user.fullName, phone: ph.value })
      }
      await api.saveProfile(user.id, { ...p, shsAttended: p.shsAttended.trim() })
      await refresh()
      setMsg({ ok: 'Changes saved.', err: '' })
    } catch (e) { setMsg({ ok: '', err: e.message }) } finally { setBusy(false) }
  }

  return (
    <Screen>
      <BackLink label="Back" onPress={onBack} />
      <Title title="Profile" />
      {!complete && <View style={{ marginBottom: 12 }}><Notice tone="orange">Complete your profile: tell us the SHS you attended and the program you studied to unlock the features.</Notice></View>}
      {parentPending && (
        <View style={{ marginBottom: 12 }}>
          <Card>
            <Text style={{ fontWeight: '700', fontSize: 16, color: colors.ink }}>Waiting for parent or guardian</Text>
            <Text style={styles.body}>A parent or guardian must confirm your account. Your account stays limited until they do. The team confirms with them directly, then pull down on this page or reopen the app.</Text>
          </Card>
        </View>
      )}
      {user.isMinor && !parentPending && <View style={{ marginBottom: 12, alignItems: 'flex-start' }}><Badge tone="green">Parent confirmed</Badge></View>}
      <ConfirmContact user={user} refresh={refresh} />
      <Card>
        <Section>Personal information</Section>
        <Field label="Full name" hint="Cannot be changed. If it is wrong, contact support."><Input value={user.fullName || ''} editable={false} style={{ backgroundColor: '#f4f4f4', color: colors.muted }} /></Field>
        <Field label="Email" hint="Email cannot be changed."><Input value={user.email || ''} editable={false} style={{ backgroundColor: '#f4f4f4', color: colors.muted }} /></Field>
        <Field label="Phone number" hint={PHONE_HINT}><Input value={p.phone} onChangeText={set('phone')} keyboardType="phone-pad" /></Field>
        <Field label="Date of birth" hint="Cannot be changed. If it is wrong, contact support."><Input value={user.dateOfBirth || ''} editable={false} style={{ backgroundColor: '#f4f4f4', color: colors.muted }} /></Field>
        <Field label="Gender" hint="Used only to match you to scholarships. Some are open to one gender only.">
          <SelectField title="Gender" placeholder="Select" value={p.gender} onChange={set('gender')} options={[{ value: '', label: 'Select' }, { value: 'female', label: 'Female' }, { value: 'male', label: 'Male' }]} />
        </Field>
        <Section>School details</Section>
        <Field label="SHS attended *"><Input value={p.shsAttended} onChangeText={set('shsAttended')} /></Field>
        <Field label="High school program studied *"><SelectField title="Program studied" placeholder="Select program" value={p.shsProgram} onChange={set('shsProgram')} options={opts(SHS_PROGRAMS, 'Select program')} /></Field>
        <Field label="Funding" hint={user.isMinor ? 'Under 18: funding goes through your sponsor.' : ''}><SelectField title="Funding" placeholder="Select" value={p.fundingType} onChange={set('fundingType')} options={opts(FUNDING, 'Select')} /></Field>
        <Field label="What do you want to study? (optional)"><SelectField title="Level" placeholder="Level" value={p.studyLevel} onChange={set('studyLevel')} options={opts(LEVELS, 'Level')} /></Field>
        <Field label="Field you are interested in (optional)"><SelectField searchable title="Field" placeholder="Choose a field" value={p.studyField} onChange={set('studyField')} options={opts(FIELDS, 'Choose a field')} /></Field>
        <Field label="Desired programs (optional)"><Input placeholder="e.g. Computer Science, Engineering" value={p.desiredPrograms} onChangeText={set('desiredPrograms')} /></Field>
        <ErrorText>{msg.err}</ErrorText>
        {!!msg.ok && <Notice>{msg.ok}</Notice>}
        <Button label={busy ? 'Saving...' : 'Save changes'} busy={busy} onPress={save} />
      </Card>
      <View style={{ marginTop: 12 }}>
        <DocumentsCard />
      </View>
      <View style={{ marginTop: 12 }}>
        <Card>
          <Section>Access</Section>
          <Text style={styles.body}>{access.detail}{access.expiresAt ? `, ${timeLeft(access.expiresAt)} left` : ''}</Text>
          {user.subscription?.plan === 'premium5' && access.level === 'full' && !access.trial && (
            <>
              <Text style={styles.body}>Premium: for counselling, guidance and help with your 5 scholarship applications, message the Jamba team on WhatsApp.</Text>
              <Button label="Chat on WhatsApp" onPress={() => Linking.openURL(`https://wa.me/233205658716?text=${encodeURIComponent('Hello Jamba, I am a Premium member and would like counselling.')}`)} />
            </>
          )}
          <Text style={styles.hint}>Password, two-step verification and closing your account are in Account Settings.</Text>
        </Card>
      </View>
    </Screen>
  )
}


// ---------- My plan (1 Dec 2026, owner) ----------
// Shows what the person has: plan name, status, end date, time left, what is included. Status ONLY.
// No prices, no buy or renew buttons and no links to the website: Apple and Google do not allow an app to point people
// to another way of paying (outside the US). People learn about plans from the website, the welcome email/SMS and
// the trial-ended and plan-ending emails/SMS, which the stores allow because they are outside the app.
// EXCEPTION (owner, 15 Dec 2026): when PAYMENTS is on (website APK and Expo Go preview only, never a store build),
// PayCard below shows the plans and opens Paystack's checkout inside the app.
const FULL = ['Full school and program details', 'Your eligibility results', 'Scholarship details and links', 'Saving programs to Interested']
export function MyPlanPage({ onBack }) {
  const { user, refresh } = useAuth()
  const [labels, setLabels] = useState({})
  const [, tick] = useState(0)
  useEffect(() => { api.planLabels().then(setLabels).catch(() => {}) }, [])
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 60000); return () => clearInterval(t) }, [])
  const pull = usePull(refresh)
  const a = getAccess(user)
  const sub = user.subscription
  const subActive = sub && sub.status === 'active' && new Date(sub.expiresAt).getTime() > Date.now()
  const endText = (iso) => new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })

  let name, status, tone, end
  if (a.staff) { name = 'Staff account'; status = 'Full access'; tone = 'green' }
  else if (subActive) { name = labels[sub.plan] || 'Paid plan'; status = 'Active'; tone = 'green'; end = sub.expiresAt }
  else if (a.trial) { name = 'Free trial'; status = 'Active'; tone = 'green'; end = user.trialEndsAt }
  else if (a.needsParent) { name = 'Waiting for parent or guardian'; status = 'Summaries only'; tone = 'orange' }
  else if (sub && new Date(sub.expiresAt).getTime() <= Date.now()) { name = labels[sub.plan] || 'Paid plan'; status = 'Ended'; tone = 'orange'; end = sub.expiresAt }
  else if (a.noTrial) { name = 'No plan'; status = 'Summaries only'; tone = 'orange' }
  else { name = 'Free trial'; status = 'Ended'; tone = 'orange'; end = user.trialEndsAt }
  const full = a.level === 'full'

  return (
    <Screen {...pull}>
      <BackLink onPress={onBack} />
      <Title title="My plan" />
      <Card>
        <Section>Your plan</Section>
        <Text style={{ fontSize: 22, fontWeight: '700', color: colors.ink }}>{name}</Text>
        <Badge tone={tone}>{status}</Badge>
        {!!end && <Text style={styles.body}>{full ? `Ends ${endText(end)} (${timeLeft(end)} left).` : `Ended ${endText(end)}.`}</Text>}
        {a.needsParent && <Text style={styles.body}>Full access starts once your parent or guardian confirms your account.</Text>}
      </Card>
      <View style={{ marginTop: 12 }}>
        <Card>
          <Section>{full ? 'What you have' : 'What you can see now'}</Section>
          {full
            ? FULL.map((x) => <Text key={x} style={styles.body}>{'\u2713'}  {x}</Text>)
            : <Text style={styles.body}>Summaries of schools, programs and scholarships. Full details, eligibility results and scholarship links need full access.</Text>}
        </Card>
      </View>
      {subActive && sub.plan === 'premium5' && (
        <View style={{ marginTop: 12 }}>
          <Card>
            <Section>Premium</Section>
            <Text style={styles.body}>For counselling, guidance and help with your 5 scholarship applications, message the Jamba team on WhatsApp.</Text>
            <Button label="Chat on WhatsApp" onPress={() => Linking.openURL(`https://wa.me/233205658716?text=${encodeURIComponent('Hello Jamba, I am a Premium member and would like counselling.')}`)} />
          </Card>
        </View>
      )}
      {PAYMENTS && !a.staff && <PayCard subActive={subActive} refresh={refresh} />}
      <Text style={[styles.hint, { marginTop: 12 }]}>Pull down to refresh. A plan you get on your Jamba account shows here as soon as you sign in.</Text>
    </Screen>
  )
}

// ---------- Pay with Paystack inside the app (PAYMENTS only) ----------
// Same plans, prices and server checks as the website's Pricing page. The price comes from the server, never the phone.
// Paystack's page opens in a WebView. When Paystack sends the person back to SITE/pricing, the app catches it,
// closes the page and asks the server to confirm. The paystack webhook also activates the plan if the app is closed.
// Same look and numbers as the website's Pricing page: grid of plans, Best value, Save %, a month, Premium on its own card.
const digits = (minor) => (minor % 100 ? 2 : 0)
const usd = (cents) => `USD ${(cents / 100).toLocaleString('en-GB', { minimumFractionDigits: digits(cents), maximumFractionDigits: 2 })}`
const money = (minor, currency) => `${currency} ${(minor / 100).toLocaleString('en-GB', { minimumFractionDigits: digits(minor), maximumFractionDigits: 2 })}`
const PREMIUM = 'premium5'
const PERKS = [
  'Full access to everything on Jamba for 5 months',
  'We help you apply to up to 5 fully funded scholarships',
  '1-on-1 counselling and guidance consultation',
  'Message your Jamba counsellor on WhatsApp at any time',
]
const Pill = ({ children, bg, color = '#fff' }) => (
  <View style={{ position: 'absolute', top: -11, left: 12, backgroundColor: bg, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 2 }}>
    <Text style={{ fontSize: 12, fontWeight: '700', color }}>{children}</Text>
  </View>
)
const priceOf = (p) => (p.price_usd_cents > 0 ? usd(p.price_usd_cents) : p.price_minor ? money(p.price_minor, p.currency) : 'Price to be set')

function PlanCard({ p, regular, on, onPress }) {
  const base = regular.find((x) => x.months === 1)
  const hasUsd = p.price_usd_cents > 0
  const main = hasUsd ? p.price_usd_cents : p.price_minor
  const baseMain = hasUsd ? base?.price_usd_cents : base?.price_minor
  const perMonth = main / p.months
  const save = baseMain && p.months > 1 ? Math.round((1 - perMonth / baseMain) * 100) : 0
  const best = p.months === Math.max(...regular.map((x) => x.months))
  return (
    <Pressable onPress={onPress} accessibilityRole="radio" accessibilityState={{ selected: on }}
      style={{ width: '48%', marginTop: 16, borderWidth: 2, borderColor: on ? colors.orange : '#e5e5e5', backgroundColor: on ? colors.orangeSoft : '#fff', borderRadius: 16, padding: 12, paddingTop: 18,
        shadowColor: '#000', shadowOpacity: on ? 0.12 : 0, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: on ? 4 : 0 }}>
      {best && <Pill bg={colors.orange}>Best value</Pill>}
      <Text style={{ fontSize: 17, fontWeight: '700', color: colors.ink }}>{p.label}</Text>
      <Text style={{ fontSize: 22, fontWeight: '800', color: colors.ink, marginTop: 4 }}>{priceOf(p)}</Text>
      {main > 0 && <Text style={{ fontSize: 11, fontWeight: '700', color: colors.muted, marginTop: 2 }}>Includes 20% VAT and levies</Text>}
      {hasUsd && p.price_minor > 0 && <Text style={styles.hint}>{money(p.price_minor, p.currency)} at checkout</Text>}
      {main > 0 && p.months > 1 && <Text style={styles.hint}>{hasUsd ? usd(Math.round(perMonth)) : money(Math.round(perMonth), p.currency)} a month</Text>}
      {save > 0 && (
        <View style={{ alignSelf: 'flex-start', marginTop: 6, backgroundColor: colors.greenSoft, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 2 }}>
          <Text style={{ fontSize: 12, fontWeight: '700', color: colors.ink }}>Save {save}%</Text>
        </View>
      )}
    </Pressable>
  )
}
const RETURN = SITE + '/pricing'

function PayCard({ subActive, refresh }) {
  const [plans, setPlans] = useState(null)
  const [plan, setPlan] = useState('3m')
  const [agreed, setAgreed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [msg, setMsg] = useState('')
  const [checkout, setCheckout] = useState(null) // { url, reference }
  const done = useRef(false) // the return address can fire more than once; confirm only once per payment
  useEffect(() => { api.listPlans().then(setPlans).catch((e) => { setPlans([]); setErr(e.message) }) }, [])
  const chosen = plans?.find((p) => p.id === plan)
  const regular = (plans || []).filter((p) => p.id !== PREMIUM)
  const premium = plans?.find((p) => p.id === PREMIUM)

  const pay = async () => {
    setErr(''); setMsg(''); setBusy(true)
    try { const c = await api.startCheckout(plan); done.current = false; setCheckout(c) } catch (e) { setErr(e.message) }
    setBusy(false)
  }

  // Called when Paystack sends the person back, or when they close the page themselves.
  const finish = async (reference) => {
    if (done.current) return
    done.current = true
    setCheckout(null)
    setMsg('Confirming your payment...')
    try {
      const status = await api.verifyPayment(reference)
      await refresh()
      if (status === 'activated' || status === 'already_activated') setMsg('Payment received. Your plan is active.')
      else if (status === 'not_paid') setMsg('Paystack has not confirmed a payment. If you were charged, wait a minute and pull down to refresh.')
      else setMsg('We could not match this payment. Contact us with your payment reference: ' + reference)
    } catch (e) { setMsg(''); setErr(e.message) }
  }

  const onNav = (req) => {
    if (req.url.startsWith(RETURN)) { finish(checkout.reference); return false }
    if (!/^https?:/i.test(req.url)) { Linking.openURL(req.url).catch(() => {}); return false } // bank or Mobile Money apps
    return true
  }

  if (!plans) return <View style={{ marginTop: 12 }}><Card><ActivityIndicator color={colors.orangeInk} /></Card></View>
  return (
    <View style={{ marginTop: 12 }}>
      <Card>
        <Section>{subActive ? 'Add more time' : 'Get full access'}</Section>
        <Text style={[styles.hint, { marginTop: 4 }]}>Pick a plan. Pay by card or Mobile Money.</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' }}>
          {regular.map((p) => <PlanCard key={p.id} p={p} regular={regular} on={plan === p.id} onPress={() => setPlan(p.id)} />)}
        </View>
        {!!premium && (
          <Pressable onPress={() => setPlan(premium.id)} accessibilityRole="radio" accessibilityState={{ selected: plan === premium.id }}
            style={{ marginTop: 18, borderWidth: 2, borderColor: plan === premium.id ? colors.orange : '#e5e5e5', backgroundColor: plan === premium.id ? colors.orangeSoft : '#fff', borderRadius: 16, padding: 14, paddingTop: 18 }}>
            <Pill bg="#1f1f1f">Premium</Pill>
            <Text style={{ fontSize: 17, fontWeight: '700', color: colors.ink }}>{premium.label}</Text>
            <Text style={{ fontSize: 26, fontWeight: '800', color: colors.ink, marginTop: 4 }}>{priceOf(premium)}</Text>
            {premium.price_minor > 0 && <Text style={{ fontSize: 11, fontWeight: '700', color: colors.muted }}>Includes 20% VAT and levies</Text>}
            {premium.price_usd_cents > 0 && premium.price_minor > 0 && <Text style={styles.hint}>{money(premium.price_minor, premium.currency)} at checkout</Text>}
            <Text style={[styles.body, { marginTop: 8 }]}>Personal help from the Jamba team, for 5 months.</Text>
            {PERKS.map((t) => <Text key={t} style={styles.body}><Text style={{ color: colors.orangeInk, fontWeight: '700' }}>{'\u2713'}  </Text>{t}</Text>)}
            <Text style={[styles.hint, { marginTop: 6 }]}>We help with your applications, but no one can promise that a scholarship will be awarded: the funder decides.</Text>
          </Pressable>
        )}
        <Pressable onPress={() => setAgreed(!agreed)} accessibilityRole="checkbox" accessibilityState={{ checked: agreed }} style={{ flexDirection: 'row', gap: 10, marginTop: 12, alignItems: 'flex-start' }}>
          <View style={{ width: 22, height: 22, borderRadius: 4, borderWidth: 2, borderColor: colors.ink, backgroundColor: agreed ? colors.green : '#fff', alignItems: 'center', justifyContent: 'center' }}>
            {agreed && <Text style={{ fontWeight: '700' }}>{'\u2713'}</Text>}
          </View>
          <Text style={[styles.body, { flex: 1 }]}>I have read the Terms of use and the Refund policy. I agree that my plan starts as soon as Paystack confirms my payment, and I understand this may end my 7-day right to cancel.</Text>
        </Pressable>
        <View style={{ flexDirection: 'row', gap: 16 }}>
          <Text style={[styles.hint, { textDecorationLine: 'underline' }]} onPress={() => Linking.openURL(SITE + '/terms')}>Terms of use</Text>
          <Text style={[styles.hint, { textDecorationLine: 'underline' }]} onPress={() => Linking.openURL(SITE + '/refunds')}>Refund policy</Text>
        </View>
        <ErrorText>{err}</ErrorText>
        <Notice>{msg}</Notice>
        <Button busy={busy} disabled={!agreed || !chosen?.price_minor}
          label={chosen?.price_minor ? `Pay ${money(chosen.price_minor, chosen.currency)} with Paystack` : 'This plan has no price yet'} onPress={pay} />
        <Text style={styles.hint}>You pay on Paystack's secure page by card or Mobile Money. Never share your PIN or OTP with anyone, including us. If you pay again before your plan ends, the new time is added to the end of it.</Text>
      </Card>
      <Modal visible={!!checkout} animationType="slide" onRequestClose={() => finish(checkout.reference)}>
        <View style={{ flex: 1, backgroundColor: '#fff', paddingTop: 40 }}>
          <Pressable onPress={() => finish(checkout.reference)} accessibilityRole="button" style={{ padding: 14, borderBottomWidth: 1, borderColor: colors.line }}>
            <Text style={{ fontSize: 16, fontWeight: '700', color: colors.ink }}>{'\u2715'}  Close payment</Text>
          </Pressable>
          {!!checkout && (
            <WebView source={{ uri: checkout.url }} onShouldStartLoadWithRequest={onNav} startInLoadingState
              onNavigationStateChange={(n) => { if (n.url?.startsWith(RETURN)) finish(checkout.reference) }}
              originWhitelist={['*']} setSupportMultipleWindows={false} />
          )}
        </View>
      </Modal>
    </View>
  )
}

// ---------- Documents: same bucket, file types and size limit as the website's Profile page ----------
const MAX_MB = 5
const ALLOWED = ['application/pdf', 'image/jpeg', 'image/png']
function DocumentsCard() {
  const [docs, setDocs] = useState(null)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const load = () => api.listDocuments().then(setDocs).catch((e) => { setDocs([]); setErr(e.message) })
  useEffect(() => { load() }, [])
  const pick = async () => {
    setErr('')
    const res = await DocumentPicker.getDocumentAsync({ type: ALLOWED, copyToCacheDirectory: true })
    if (res.canceled || !res.assets?.[0]) return
    const f = res.assets[0]
    const type = f.mimeType || (/\.pdf$/i.test(f.name) ? 'application/pdf' : /\.png$/i.test(f.name) ? 'image/png' : /\.jpe?g$/i.test(f.name) ? 'image/jpeg' : '')
    if (!ALLOWED.includes(type)) return setErr('Only PDF, JPG or PNG files are allowed.')
    if (f.size && f.size > MAX_MB * 1024 * 1024) return setErr(`File is too large. Maximum is ${MAX_MB} MB.`)
    setBusy(true)
    try { await api.uploadDocument({ uri: f.uri, name: f.name, mimeType: type }); await load() } catch (e) { setErr(e.message) } finally { setBusy(false) }
  }
  const remove = async (d) => {
    setErr('')
    try { await api.removeDocument(d); await load() } catch (e) { setErr(e.message) }
  }
  return (
    <Card>
      <Section>Documents</Section>
      <Text style={styles.hint}>PDF, JPG or PNG, up to {MAX_MB} MB each. Only you can see these files.</Text>
      <Button label={busy ? 'Uploading...' : 'Upload a document'} busy={busy} onPress={pick} />
      <ErrorText>{err}</ErrorText>
      {docs === null ? <ActivityIndicator color={colors.orange} /> : docs.length === 0 ? <Text style={styles.hint}>No documents uploaded yet.</Text> : docs.map((d) => (
        <View key={d.id} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, borderWidth: 1, borderColor: colors.line, borderRadius: 10, paddingHorizontal: 12, minHeight: 48 }}>
          <Text numberOfLines={1} style={[styles.body, { flex: 1 }]}>{d.name.replace(/^\d+-/, '')}</Text>
          <Pressable onPress={() => remove(d)} accessibilityRole="button" accessibilityLabel={`Remove ${d.name.replace(/^\d+-/, '')}`} style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 6 }}>
            <Text style={styles.link}>Remove</Text>
          </Pressable>
        </View>
      ))}
    </Card>
  )
}

// ---------- Interested: hearted programs, grouped by university ----------
export function InterestedPage({ onBack, onOpenProgram, onOpenSchool }) {
  const { ids, error, toggle, reload } = useSaved()
  const [loadErr, setLoadErr] = useState('')
  const { goTab } = useContext(ShellActions)
  const [programs, setPrograms] = useState([])
  const [busy, setBusy] = useState(true)
  const [tries, setTries] = useState(0)
  const pull = usePull(() => { reload(); setTries((n) => n + 1) }, busy)
  const key = [...ids].sort().join(',')
  useEffect(() => {
    let live = true
    if (!ids.size) { setPrograms([]); setBusy(false); return undefined }
    setBusy(true)
    setLoadErr('')
    api.getProgramsFull([...ids]).then((x) => live && setPrograms(x)).catch((e) => { if (live) { setPrograms([]); setLoadErr(e.message) } }).finally(() => live && setBusy(false))
    return () => { live = false }
  }, [key, tries]) // eslint-disable-line react-hooks/exhaustive-deps

  const groups = useMemo(() => {
    const g = {}
    groupPrograms(programs.filter((p) => ids.has(p.id))).forEach((p) => { (g[p.schoolId] ||= { schoolId: p.schoolId, name: p.schoolName, items: [] }).items.push(p) })
    return Object.values(g).sort((a, b) => (a.name || '').localeCompare(b.name || ''))
  }, [programs, ids])
  const total = groups.reduce((n, g) => n + g.items.length, 0)

  return (
    <Screen onRefresh={pull.onRefresh} refreshing={pull.refreshing}>
      <BackLink label="Back" onPress={onBack} />
      <Title title="Interested" sub="Programs you have marked with a heart, with their universities." />
      <ErrorText>{error || loadErr}</ErrorText>
      {busy ? <View style={{ paddingVertical: 32 }}><ActivityIndicator color={colors.orangeInk} /></View> : total === 0 ? (
        <Card>
          <Text style={styles.body}>You have not marked any programs yet. Press the heart on a program to keep it here.</Text>
          <Button label="Find a program" onPress={() => goTab('programs')} />
        </Card>
      ) : (
        <View style={{ gap: 20 }}>
          <Text style={styles.hint}>{total} program{total === 1 ? '' : 's'} at {groups.length} universit{groups.length === 1 ? 'y' : 'ies'}</Text>
          {groups.map((g) => (
            <View key={g.schoolId} style={{ gap: 10 }}>
              <Text onPress={() => onOpenSchool({ id: g.schoolId })} style={{ fontSize: 18, fontWeight: '700', color: colors.ink }}>{g.name}</Text>
              {g.items.map((p) => (
                <Card key={p.id}>
                  <Text style={{ fontSize: 18, fontWeight: '700', color: colors.ink }}>{p.name}</Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{!!p.level && <Badge>{p.level}</Badge>}{!!p.field && <Badge>{p.field}</Badge>}</View>
                  <Button label="View programme information" onPress={() => onOpenProgram({ id: p.id })} />
                  <Button variant="outline" label="Remove from Interested" onPress={() => toggle(p.variants.map((v) => v.id), false)} />
                </Card>
              ))}
            </View>
          ))}
        </View>
      )}
    </Screen>
  )
}

// ---------- Account settings: password, two-step verification, close account ----------
function MfaSection() {
  const { user, refresh } = useAuth()
  const [factor, setFactor] = useState(undefined) // undefined loading, null off
  const [setup, setSetup] = useState(null)
  const [code, setCode] = useState('')
  const [msg, setMsg] = useState({ ok: '', err: '' })
  const [busy, setBusy] = useState(false)
  const [confirmOff, setConfirmOff] = useState(false)
  const load = () => api.mfaFactor().then(setFactor).catch((e) => { setFactor(null); setMsg({ ok: '', err: e.message }) })
  useEffect(() => { load() }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const start = async () => {
    setMsg({ ok: '', err: '' }); setBusy(true)
    try { setSetup(await api.mfaStartEnroll()); setCode('') } catch (e) { setMsg({ ok: '', err: e.message }) } finally { setBusy(false) }
  }
  const confirm = async () => {
    setMsg({ ok: '', err: '' }); setBusy(true)
    try {
      await api.mfaVerifyCode(setup.factorId, code)
      setSetup(null); setCode('')
      await load(); await refresh()
      setMsg({ ok: 'Two-step verification is on. You will be asked for a code each time you sign in.', err: '' })
    } catch (e) { setMsg({ ok: '', err: e.message }) } finally { setBusy(false) }
  }
  const turnOff = async () => {
    setConfirmOff(false); setMsg({ ok: '', err: '' })
    try { await api.mfaRemove(factor.id); await load(); await refresh(); setMsg({ ok: 'Two-step verification is off.', err: '' }) } catch (e) { setMsg({ ok: '', err: e.message }) }
  }
  const openApp = () => Linking.openURL(setup.uri).catch(() => setMsg({ ok: '', err: 'No authenticator app opened. Type the setup key into your app instead.' }))
  const isStaff = user.staffRole === 'admin' || user.staffRole === 'support'

  return (
    <Card>
      <Section>Two-step verification</Section>
      {isStaff && <Text style={[styles.body, { fontWeight: '700' }]}>Staff accounts need this to use the Admin page.</Text>}
      {factor === undefined && <ActivityIndicator color={colors.orangeInk} />}
      {factor && !setup && (
        <>
          <Text style={styles.body}>On. Your authenticator app is needed each time you sign in.</Text>
          <Button variant="outline" label="Turn off" onPress={() => setConfirmOff(true)} />
        </>
      )}
      {factor === null && !setup && (
        <>
          <Text style={styles.body}>Add a second step with an authenticator app (Google Authenticator, Authy or 1Password). Even if someone learns your password, they cannot sign in without the code from your phone.</Text>
          <Button label={busy ? 'Starting...' : 'Turn on'} busy={busy} onPress={start} />
        </>
      )}
      {!!setup && (
        <>
          <Text style={styles.body}>1. Open your authenticator app on this phone and add the key below. The button tries to open it for you.</Text>
          <Button label="Open in authenticator app" onPress={openApp} />
          <Text style={styles.hint}>Or type this setup key into the app yourself:</Text>
          <Text selectable style={{ fontSize: 16, fontWeight: '700', color: colors.ink, letterSpacing: 1 }}>{setup.secret}</Text>
          <Text style={styles.body}>2. Type the 6-digit code the app shows.</Text>
          <CodeBoxes value={code} onChange={setCode} />
          <Button label={busy ? 'Checking...' : 'Turn on'} busy={busy} disabled={code.length < 6} onPress={confirm} />
          <Button variant="outline" label="Cancel" onPress={() => { setSetup(null); load() }} />
        </>
      )}
      <ErrorText>{msg.err}</ErrorText>
      {!!msg.ok && <Notice>{msg.ok}</Notice>}
      <Text style={styles.hint}>If you lose your phone you will need support to reset this. Staff must verify who you are first.</Text>
      <ConfirmDialog open={confirmOff} title="Turn off two-step verification?" text="Your account will be protected by your password only."
        confirmLabel="Turn off" cancelLabel="Keep it on" onConfirm={turnOff} onCancel={() => setConfirmOff(false)} />
    </Card>
  )
}

export function SettingsPage({ onBack }) {
  const { user, signOut } = useAuth()
  const { openPage } = useContext(ShellActions)
  const [pw, setPw] = useState('')
  const [pw2, setPw2] = useState('')
  const [pwMsg, setPwMsg] = useState({ ok: '', err: '' })
  const [busy, setBusy] = useState(false)
  const [confirmClose, setConfirmClose] = useState(false)
  const [closeErr, setCloseErr] = useState('')

  const changePassword = async () => {
    setPwMsg({ ok: '', err: '' })
    if (passwordProblem(pw)) return setPwMsg({ ok: '', err: PASSWORD_RULE })
    if (pw !== pw2) return setPwMsg({ ok: '', err: 'The two passwords do not match.' })
    setBusy(true)
    try { await api.setNewPassword(pw); setPw(''); setPw2(''); setPwMsg({ ok: 'Password changed.', err: '' }) } catch (e) { setPwMsg({ ok: '', err: e.message }) } finally { setBusy(false) }
  }
  const close = async () => {
    setCloseErr('')
    try { await api.closeMyAccount(); setConfirmClose(false); await signOut() } catch (e) { setConfirmClose(false); setCloseErr(e.message) }
  }

  return (
    <Screen>
      <BackLink label="Back" onPress={onBack} />
      <Title title="Account Settings" sub="Manage your security and account" />
      <View style={{ gap: 12 }}>
        <Card>
          <Section>Account</Section>
          <Text style={{ fontWeight: '700', fontSize: 16, color: colors.ink }}>{user.fullName}</Text>
          <Text style={styles.body}>{user.email}</Text>
          <Text style={styles.hint}>Signed in with email and password</Text>
          <Button variant="outline" label="Open profile" onPress={() => openPage('profile')} />
        </Card>
        <Card>
          <Section>Password</Section>
          <Field label="New password" hint="At least 8 characters, with upper case, lower case and numbers."><PasswordInput value={pw} onChangeText={setPw} autoComplete="new-password" /></Field>
          <Field label="Confirm new password"><PasswordInput value={pw2} onChangeText={setPw2} autoComplete="new-password" /></Field>
          <ErrorText>{pwMsg.err}</ErrorText>
          {!!pwMsg.ok && <Notice>{pwMsg.ok}</Notice>}
          <Button label={busy ? 'Saving...' : 'Change password'} busy={busy} disabled={!pw || !pw2} onPress={changePassword} />
        </Card>
        <MfaSection />
        <Card>
          <Text style={{ fontSize: 12, fontWeight: '700', letterSpacing: 1, textTransform: 'uppercase', color: '#b91c1c' }}>Danger zone</Text>
          <Text style={{ fontWeight: '700', color: colors.ink }}>Delete account</Text>
          <Text style={styles.body}>Signs you out everywhere. After 7 days your account, details, results and documents are erased. Payment records are kept. Changed your mind? Contact us within the 7 days.</Text>
          <Button variant="outline" label="Delete account" onPress={() => setConfirmClose(true)} />
          <ErrorText>{closeErr}</ErrorText>
        </Card>
      </View>
      <ConfirmDialog open={confirmClose} title="Delete your account?" text="You will be signed out at once. After 7 days your account and your data are erased for good. Payment records are kept."
        confirmLabel="Delete account" cancelLabel="Keep my account" onConfirm={close} onCancel={() => setConfirmClose(false)} />
    </Screen>
  )
}
