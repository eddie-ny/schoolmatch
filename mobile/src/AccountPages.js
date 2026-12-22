import { useContext, useEffect, useMemo, useRef, useState } from 'react'
import { Linking, Modal, Pressable, Text, View } from 'react-native'
import { WebView } from 'react-native-webview'
import * as DocumentPicker from 'expo-document-picker'
import { Ionicons } from '@expo/vector-icons'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useAuth } from './AuthContext'
import { ConfirmDialog, initialOf } from './Chrome'
import { useSaved } from './SavedContext'
import { Answer, Check, Empty, Heart, ListCard, SchoolTag, isGhana, schoolLine } from './cards'
import { useCutoffs } from './ProgramScreens'
import { usePull } from './SchoolParts'
import * as api from './lib/api'
import { getAccess, timeLeft } from './lib/access'
import { PHONE_HINT, checkPhone } from './lib/phone'
import { FIELDS, PAYMENTS, SHS_PROGRAMS, SITE, colors, levelName } from './lib/constants'
import { PASSWORD_RULE, passwordProblem } from './lib/validation'
import { groupPrograms } from './lib/variants'
import { UPDATED, VERSION } from './lib/version'
import { BackLink, Button, Card, Circle, CodeBoxes, ErrorText, Failed, Field, Fold, H2, Input, Item, Loader, Notice, PasswordInput, Rows, Screen, Seg, SelectField, ShellActions, Spinner, Tick, Title, Wide, styles } from './ui'

const opts = (list, any) => [{ value: '', label: any }, ...list.map((x) => ({ value: x, label: x }))]
const FUNDING = ['Self-funded', 'Partial funding', 'Fully funded']
const LEVELS = ['Bachelors', 'Masters', 'Diploma', 'Certificate', 'Graduate Certificate']

// ---------- My details (editable, same fields as the website) ----------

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
      <H2>Confirm your details</H2>
      <Text style={styles.small}>So we can always reach you, for example to reset your password.</Text>
      {rows.map((r) => (
        <View key={r.ch} style={{ gap: 8 }}>
          <Text style={{ fontSize: 15, color: colors.ink }}><Text style={{ fontWeight: '700' }}>{r.label}: </Text>{r.value || 'not added'}</Text>
          {r.ok ? <Answer kind="good" text="Confirmed" />
            : r.value ? <Button variant="outline" label={open === r.ch ? 'Send a new code' : `Confirm ${r.label.toLowerCase()}`} disabled={busy} onPress={() => send(r.ch)} />
            : <Text style={styles.small}>Add a number below first.</Text>}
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

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const niceDate = (iso) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || ''); return m ? `${Number(m[3])} ${MONTHS[m[2] - 1]} ${m[1]}` : iso || '' }

// ---------- You: everything about the account, one tap away ----------
export function YouPage({ onClose }) {
  const { user } = useAuth()
  const { openPage, signOut } = useContext(ShellActions)
  const [labels, setLabels] = useState({})
  useEffect(() => { api.planLabels().then(setLabels).catch(() => {}) }, [])
  const plan = planOf(user, labels)
  const go = (name) => () => openPage(name)
  return (
    <Screen gap={16}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: colors.orange, alignItems: 'center', justifyContent: 'center' }}><Text style={{ fontSize: 27, fontWeight: '700', color: colors.ink }}>{initialOf(user)}</Text></View>
        <View style={{ flex: 1 }}><Title title={user.fullName || 'You'} size={24} sub={user.email} /></View>
        <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" hitSlop={6} style={[styles.close, { alignSelf: 'flex-start' }]}><Ionicons name="close" size={22} color={colors.ink} /></Pressable>
      </View>
      <Wide icon="star-outline" tone={plan.full ? 'green' : 'orange'} title={plan.name} sub={plan.line} onPress={go('plan')} />
      <Rows>
        <Item left={<Circle icon="heart-outline" />} title="Saved programmes" onPress={go('saved')} />
        <Item left={<Circle icon="person-outline" />} title="My details" sub={complete(user) ? '' : 'Add your school and programme'} onPress={go('profile')} />
      </Rows>
      <Rows>
        <Item left={<Circle icon="gift-outline" />} title="Invite friends" onPress={go('invite')} />
        <Item left={<Circle icon="chatbubble-outline" />} title="Contact us" onPress={go('contact')} />
        <Item left={<Circle icon="settings-outline" />} title="Settings" onPress={go('settings')} />
      </Rows>
      <Rows><Item left={<Circle icon="log-out-outline" tone="red" />} title="Sign out" color="#b3261e" right={null} onPress={signOut} /></Rows>
      <Text style={[styles.small, { textAlign: 'center' }]}>{[VERSION, UPDATED].filter(Boolean).join('\n')}</Text>
    </Screen>
  )
}
const complete = (user) => !!(user.profile.shsAttended.trim() && user.profile.shsProgram)

export function ProfilePage({ onBack }) {
  const { user, refresh } = useAuth()
  const { openPage } = useContext(ShellActions)
  const [p, setP] = useState({ ...user.profile, phone: user.phone || '' })
  const [msg, setMsg] = useState({ ok: '', err: '' })
  const [busy, setBusy] = useState(false)
  const set = (k) => (v) => { setMsg({ ok: '', err: '' }); setP((c) => ({ ...c, [k]: v })) }
  const parentPending = user.isMinor && !user.parent?.confirmedAt

  const save = async () => {
    setMsg({ ok: '', err: '' })
    if (!p.shsAttended.trim() || !p.shsProgram) return setMsg({ ok: '', err: 'Add your senior high school and the programme you studied.' })
    setBusy(true)
    try {
      if (p.phone.trim() !== (user.phone || '')) {
        const ph = checkPhone(p.phone)
        if (ph.error) return setMsg({ ok: '', err: ph.error })
        await api.saveAccount(user.id, { fullName: user.fullName, phone: ph.value })
      }
      await api.saveProfile(user.id, { ...p, shsAttended: p.shsAttended.trim() })
      await refresh()
      setMsg({ ok: 'Saved.', err: '' })
    } catch (e) { setMsg({ ok: '', err: e.message }) } finally { setBusy(false) }
    return undefined
  }
  const lock = <Ionicons name="lock-closed-outline" size={18} color="#77746a" />

  return (
    <Screen footer={<View style={{ flex: 1, gap: 10 }}><ErrorText>{msg.err}</ErrorText><Notice>{msg.ok}</Notice><Button label="Save" busy={busy} onPress={save} /></View>}>
      <BackLink onPress={onBack} />
      <Title title="My details" />
      {parentPending && <Notice tone="orange">Waiting for your parent or guardian. The Jamba team confirms with them directly. Your account stays limited until then.</Notice>}
      <ConfirmContact user={user} refresh={refresh} />
      <Field label="Phone" hint={PHONE_HINT}><Input value={p.phone} onChangeText={set('phone')} keyboardType="phone-pad" /></Field>
      <Field label="Senior high school"><Input placeholder="Your school" value={p.shsAttended} onChangeText={set('shsAttended')} /></Field>
      <Field label="Programme at SHS"><SelectField title="Programme at SHS" placeholder="Choose one" value={p.shsProgram} onChange={set('shsProgram')} options={opts(SHS_PROGRAMS, 'None')} /></Field>
      <Field label="What do you want to study?"><SelectField searchable title="Field of study" placeholder="Choose a field" value={p.studyField} onChange={set('studyField')} options={opts(FIELDS, 'Not sure yet')} /></Field>
      <Fold title="More about you (optional)">
        <Field label="Gender" hint="Some scholarships are for women or men only.">
          <Seg value={p.gender || ''} onChange={set('gender')} options={[['female', 'Female'], ['male', 'Male'], ['', 'Skip']]} />
        </Field>
        <Field label="Level"><SelectField title="Level" placeholder="Choose one" value={p.studyLevel} onChange={set('studyLevel')} options={opts(LEVELS, 'Not sure yet')} /></Field>
        <Field label="Programmes you like"><Input placeholder="For example Computer Science" value={p.desiredPrograms} onChangeText={set('desiredPrograms')} /></Field>
        <Field label="How will you pay?" hint={user.isMinor ? 'Under 18: funding goes through your sponsor.' : ''}><SelectField title="How will you pay?" placeholder="Choose one" value={p.fundingType} onChange={set('fundingType')} options={opts(FUNDING, 'Not sure yet')} /></Field>
      </Fold>
      <H2>Fixed details</H2>
      <Rows>
        <Item title={user.fullName || ''} sub="Full name" right={lock} />
        <Item title={user.email || ''} sub="Email" right={lock} />
        {!!user.dateOfBirth && <Item title={niceDate(user.dateOfBirth)} sub="Date of birth" right={lock} />}
        {user.isMinor && !parentPending && <Item title="Confirmed" sub="Parent or guardian" right={<Ionicons name="checkmark" size={20} color={colors.greenInk} />} />}
      </Rows>
      <Text style={styles.small}>Something wrong here? <Text style={styles.link} onPress={() => openPage('contact')}>Contact us</Text>.</Text>
      <Rows><Item left={<Circle icon="document-text-outline" />} title="My documents" sub="Results slip, passport" onPress={() => openPage('documents')} /></Rows>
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
const FULL = [['Every school and programme', 'Entry rules and fees'], ['Your chances', 'In Ghana and abroad'], ['Scholarships', 'With official links']]
const premiumChat = () => Linking.openURL(`https://wa.me/233205658716?text=${encodeURIComponent('Hello Jamba, I am a Premium member and would like counselling.')}`)

// The plan in words: its name, whether it gives full access, when it ends, and one line for the You page.
function planOf(user, labels) {
  const a = getAccess(user)
  const sub = user.subscription
  const left = (iso) => `${timeLeft(iso)} left`
  if (a.staff) return { full: true, name: 'Staff account', big: 'Full access', line: 'Full access' }
  if (sub && sub.status === 'active' && new Date(sub.expiresAt).getTime() > Date.now()) return { full: a.level === 'full', active: true, name: labels[sub.plan] || 'Paid plan', big: left(sub.expiresAt), line: left(sub.expiresAt), end: sub.expiresAt }
  if (a.trial) return { full: true, name: 'Free trial', big: left(user.trialEndsAt), line: left(user.trialEndsAt), end: user.trialEndsAt }
  if (a.needsParent) return { name: 'Waiting for your parent or guardian', big: 'Summaries only', line: 'Summaries only until they confirm' }
  if (sub && new Date(sub.expiresAt).getTime() <= Date.now()) return { name: labels[sub.plan] || 'Paid plan', big: 'Ended', line: 'Ended', end: sub.expiresAt }
  if (a.noTrial) return { name: 'No plan', big: 'Summaries only', line: 'Summaries only' }
  return { name: 'Free trial', big: 'Ended', line: 'Ended', end: user.trialEndsAt }
}
export function MyPlanPage({ onBack }) {
  const { user, refresh } = useAuth()
  const [labels, setLabels] = useState({})
  const [, tick] = useState(0)
  useEffect(() => { api.planLabels().then(setLabels).catch(() => {}) }, [])
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 60000); return () => clearInterval(t) }, [])
  const pull = usePull(refresh)
  const plan = planOf(user, labels)
  const endText = (iso) => new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })

  return (
    <Screen {...pull}>
      <BackLink onPress={onBack} />
      <Title title="My plan" />
      <View style={{ borderRadius: 24, backgroundColor: plan.full ? colors.green : colors.orangeSoft, paddingVertical: 24, paddingHorizontal: 20, gap: 4 }}>
        <Text style={{ fontSize: 16, fontWeight: '600', color: colors.ink }}>{plan.name}</Text>
        <Text style={{ fontSize: 34, lineHeight: 41, fontWeight: '700', color: colors.ink }}>{plan.big}</Text>
        {!!plan.end && <Text style={{ fontSize: 15, color: colors.ink }}>{plan.full ? 'Ends' : 'Ended'} {endText(plan.end)}</Text>}
      </View>
      <Card style={{ paddingVertical: 18, gap: 16 }}>
        <H2>{plan.full ? 'What you have' : 'With full access'}</H2>
        {FULL.map(([title, text]) => <Check key={title} kind={plan.full ? 'good' : 'info'} title={title} text={text} />)}
      </Card>
      {plan.active && user.subscription.plan === PREMIUM && <Wide icon="logo-whatsapp" tone="green" title="Chat with your counsellor" sub="Help with your 5 scholarship applications" onPress={premiumChat} />}
      {PAYMENTS && !user.staffRole && <PayCard subActive={!!plan.active} refresh={refresh} />}
      <Text style={styles.small}>A plan on your Jamba account shows here when you sign in. Pull down to refresh.</Text>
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
      {hasUsd && p.price_minor > 0 && <Text style={styles.small}>{money(p.price_minor, p.currency)} at checkout</Text>}
      {main > 0 && p.months > 1 && <Text style={styles.small}>{hasUsd ? usd(Math.round(perMonth)) : money(Math.round(perMonth), p.currency)} a month</Text>}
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
  const insets = useSafeAreaInsets()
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

  if (!plans) return <Spinner />
  return (
    <View>
      <Card>
        <H2>{subActive ? 'Add more time' : 'Get full access'}</H2>
        <Text style={styles.small}>Pick a plan. Pay by card or Mobile Money.</Text>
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
            {premium.price_usd_cents > 0 && premium.price_minor > 0 && <Text style={styles.small}>{money(premium.price_minor, premium.currency)} at checkout</Text>}
            <Text style={[styles.body, { marginTop: 8 }]}>Personal help from the Jamba team, for 5 months.</Text>
            {PERKS.map((t) => <Text key={t} style={styles.body}><Text style={{ color: colors.orangeInk, fontWeight: '700' }}>{'\u2713'}  </Text>{t}</Text>)}
            <Text style={[styles.small, { marginTop: 6 }]}>We help with your applications, but no one can promise that a scholarship will be awarded: the funder decides.</Text>
          </Pressable>
        )}
        <Tick on={agreed} onPress={() => setAgreed(!agreed)} label="I agree">I have read the Terms of use and the Refund policy. I agree that my plan starts as soon as Paystack confirms my payment, and I understand this may end my 7-day right to cancel.</Tick>
        <View style={{ flexDirection: 'row', gap: 16 }}>
          <Text style={styles.link} onPress={() => Linking.openURL(SITE + '/terms')}>Terms of use</Text>
          <Text style={styles.link} onPress={() => Linking.openURL(SITE + '/refunds')}>Refund policy</Text>
        </View>
        <ErrorText>{err}</ErrorText>
        <Notice>{msg}</Notice>
        <Button busy={busy} disabled={!agreed || !chosen?.price_minor}
          label={chosen?.price_minor ? `Pay ${money(chosen.price_minor, chosen.currency)} with Paystack` : 'This plan has no price yet'} onPress={pay} />
        <Text style={styles.small}>You pay on Paystack's secure page by card or Mobile Money. Never share your PIN or OTP with anyone, including us. If you pay again before your plan ends, the new time is added to the end of it.</Text>
      </Card>
      <Modal visible={!!checkout} animationType="slide" onRequestClose={() => finish(checkout.reference)}>
        <View style={{ flex: 1, backgroundColor: '#fff', paddingTop: insets.top }}>
          <Pressable onPress={() => finish(checkout.reference)} accessibilityRole="button" style={{ padding: 14, borderBottomWidth: 1, borderColor: colors.line }}>
            <Text style={{ fontSize: 16, fontWeight: '700', color: colors.ink }}>{'\u2715'}  Close payment</Text>
          </Pressable>
          {!!checkout && (
            <WebView source={{ uri: checkout.url }} onShouldStartLoadWithRequest={onNav} startInLoadingState
              renderLoading={() => <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center', backgroundColor: '#fff' }}><Loader /></View>}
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
export function DocumentsPage({ onBack }) {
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
  const nameOf = (d) => d.name.replace(/^\d+-/, '')
  return (
    <Screen>
      <BackLink onPress={onBack} />
      <Title title="My documents" sub="Only you can see these files." />
      {docs === null ? <Spinner /> : docs.length === 0 ? <Empty icon="document-text-outline" title="No documents yet" text={`PDF, JPG or PNG, up to ${MAX_MB} MB each.`} /> : (
        <Rows>
          {docs.map((d) => (
            <Item key={d.id} left={<Circle icon="document-text-outline" />} title={nameOf(d)}
              right={<Pressable onPress={() => remove(d)} accessibilityRole="button" accessibilityLabel={`Remove ${nameOf(d)}`} hitSlop={12}><Ionicons name="trash-outline" size={21} color="#b3261e" /></Pressable>} />
          ))}
        </Rows>
      )}
      <ErrorText>{err}</ErrorText>
      <Button label="Add a document" icon="add" busy={busy} onPress={pick} />
    </Screen>
  )
}

// ---------- Saved: programmes marked with a heart ----------
export function SavedPage({ onBack, onOpenProgram }) {
  const { user } = useAuth()
  const { ids, error, reload } = useSaved()
  const [loadErr, setLoadErr] = useState('')
  const { goTab } = useContext(ShellActions)
  const [programs, setPrograms] = useState([])
  const [busy, setBusy] = useState(true)
  const [tries, setTries] = useState(0)
  const again = () => { reload(); setTries((n) => n + 1) }
  const pull = usePull(again, busy)
  const key = [...ids].sort().join(',')
  useEffect(() => {
    let live = true
    if (!ids.size) { setPrograms([]); setBusy(false); return undefined }
    setBusy(true)
    setLoadErr('')
    api.getProgramsFull([...ids]).then((x) => live && setPrograms(x)).catch((e) => { if (live) { setPrograms([]); setLoadErr(e.message) } }).finally(() => live && setBusy(false))
    return () => { live = false }
  }, [key, tries]) // eslint-disable-line react-hooks/exhaustive-deps

  const list = useMemo(() => groupPrograms(programs.filter((p) => ids.has(p.id))), [programs, ids])
  const cut = useCutoffs(list.filter((p) => isGhana(p.schoolCountry)).map((p) => p.id), getAccess(user).level === 'full')

  return (
    <Screen onRefresh={pull.onRefresh} refreshing={pull.refreshing} gap={16}>
      <BackLink onPress={onBack} />
      <Title title="Saved" />
      <Failed text={error || loadErr} onRetry={again} />
      {busy && !list.length ? <Spinner /> : list.length === 0 ? (error || loadErr ? null : <Empty icon="heart-outline" title="Nothing saved yet" text="Tap the heart on any programme to keep it here." action="Find a programme" onPress={() => goTab('programs')} />) : (
        <>
          <View style={{ gap: 12 }}>
            {list.map((p) => (
              <ListCard key={p.id} name={p.name} sub={schoolLine(p.schoolName, p.schoolCity, p.schoolCountry)} logoName={p.schoolName} logo={p.schoolLogo}
                left={cut[p.id] != null ? `Last cut-off ${cut[p.id]}` : levelName(p.level)} right={<SchoolTag schoolId={p.schoolId} />}
                heart={<Heart id={p.id} name={p.name} ids={() => p.variants.map((v) => v.id)} />} onPress={() => onOpenProgram({ id: p.id })} />
            ))}
          </View>
          <Wide icon="search-outline" tone="green" title="Find more" sub="Tap the heart to save one" onPress={() => goTab('programs')} />
        </>
      )}
    </Screen>
  )
}

// ---------- Account settings: password, two-step verification, close account ----------
export function TwoStepPage({ onBack }) {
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
    <Screen>
      <BackLink onPress={onBack} />
      <Title title="Two-step sign in" sub="A code from your phone, on top of your password." />
      {isStaff && <Text style={[styles.body, { fontWeight: '700' }]}>Staff accounts need this to use the Admin page.</Text>}
      {factor === undefined && <Spinner />}
      {factor && !setup && (
        <>
          <Card><Check title="On" text="You need your authenticator app each time you sign in." /></Card>
          <Button variant="outline" label="Turn off" onPress={() => setConfirmOff(true)} />
        </>
      )}
      {factor === null && !setup && (
        <>
          <Card><Check kind="info" title="Off" text="You need an authenticator app, for example Google Authenticator." /></Card>
          <Button label={busy ? 'Starting...' : 'Turn on'} busy={busy} onPress={start} />
        </>
      )}
      {!!setup && (
        <>
          <Text style={styles.body}>1. Open your authenticator app on this phone and add the key below. The button tries to open it for you.</Text>
          <Button label="Open in authenticator app" onPress={openApp} />
          <Text style={styles.small}>Or type this setup key into the app yourself:</Text>
          <Text selectable style={{ fontSize: 16, fontWeight: '700', color: colors.ink, letterSpacing: 1 }}>{setup.secret}</Text>
          <Text style={styles.body}>2. Type the 6-digit code the app shows.</Text>
          <CodeBoxes value={code} onChange={setCode} />
          <Button label={busy ? 'Checking...' : 'Turn on'} busy={busy} disabled={code.length < 6} onPress={confirm} />
          <Button variant="outline" label="Cancel" onPress={() => { setSetup(null); load() }} />
        </>
      )}
      <ErrorText>{msg.err}</ErrorText>
      {!!msg.ok && <Notice>{msg.ok}</Notice>}
      <Text style={styles.small}>If you lose your phone you will need support to reset this. Staff must verify who you are first.</Text>
      <ConfirmDialog open={confirmOff} title="Turn off two-step verification?" text="Your account will be protected by your password only."
        confirmLabel="Turn off" cancelLabel="Keep it on" onConfirm={turnOff} onCancel={() => setConfirmOff(false)} />
    </Screen>
  )
}

export function SettingsPage({ onBack }) {
  const { signOut } = useAuth()
  const { openPage } = useContext(ShellActions)
  const [two, setTwo] = useState('')
  const [confirmClose, setConfirmClose] = useState(false)
  const [closeErr, setCloseErr] = useState('')
  useEffect(() => { let live = true; api.mfaFactor().then((f) => live && setTwo(f ? 'On' : 'Off')).catch(() => {}); return () => { live = false } }, [])
  const close = async () => {
    setCloseErr('')
    try { await api.closeMyAccount(); setConfirmClose(false); await signOut() } catch (e) { setConfirmClose(false); setCloseErr(e.message) }
  }
  return (
    <Screen>
      <BackLink onPress={onBack} />
      <Title title="Settings" />
      <Rows>
        <Item left={<Circle icon="lock-closed-outline" tone="green" />} title="Change password" onPress={() => openPage('password')} />
        <Item left={<Circle icon="shield-checkmark-outline" tone="green" />} title="Two-step sign in" sub={two} onPress={() => openPage('twostep')} />
      </Rows>
      <Rows><Item left={<Circle icon="trash-outline" tone="red" />} title="Delete account" sub="You have 7 days to change your mind" color="#b3261e" onPress={() => setConfirmClose(true)} /></Rows>
      <ErrorText>{closeErr}</ErrorText>
      <ConfirmDialog open={confirmClose} title="Delete your account?" text="You will be signed out at once. After 7 days your account, details, results and documents are erased for good. Payment records are kept. Changed your mind? Contact us within the 7 days."
        confirmLabel="Delete account" cancelLabel="Keep my account" onConfirm={close} onCancel={() => setConfirmClose(false)} />
    </Screen>
  )
}

export function PasswordPage({ onBack }) {
  const [pw, setPw] = useState('')
  const [pw2, setPw2] = useState('')
  const [msg, setMsg] = useState({ ok: '', err: '' })
  const [busy, setBusy] = useState(false)
  const save = async () => {
    setMsg({ ok: '', err: '' })
    if (passwordProblem(pw)) return setMsg({ ok: '', err: PASSWORD_RULE })
    if (pw !== pw2) return setMsg({ ok: '', err: 'The two passwords do not match.' })
    setBusy(true)
    try { await api.setNewPassword(pw); setPw(''); setPw2(''); setMsg({ ok: 'Password changed.', err: '' }) } catch (e) { setMsg({ ok: '', err: e.message }) } finally { setBusy(false) }
    return undefined
  }
  return (
    <Screen>
      <BackLink onPress={onBack} />
      <Title title="Change password" />
      <Field label="New password" hint="At least 8 characters, with capital and small letters and a number."><PasswordInput value={pw} onChangeText={setPw} autoComplete="new-password" /></Field>
      <Field label="New password again"><PasswordInput value={pw2} onChangeText={setPw2} autoComplete="new-password" /></Field>
      <ErrorText>{msg.err}</ErrorText>
      <Notice>{msg.ok}</Notice>
      <Button label="Change password" busy={busy} disabled={!pw || !pw2} onPress={save} />
    </Screen>
  )
}
