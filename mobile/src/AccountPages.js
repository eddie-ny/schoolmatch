import { useEffect, useMemo, useState } from 'react'
import { ActivityIndicator, Linking, Pressable, Text, View } from 'react-native'
import * as DocumentPicker from 'expo-document-picker'
import { useAuth } from './AuthContext'
import { ConfirmDialog } from './Chrome'
import { useSaved } from './SavedContext'
import { usePull } from './SchoolParts'
import * as api from './lib/api'
import { getAccess, timeLeft } from './lib/access'
import { PHONE_HINT, checkPhone } from './lib/phone'
import { FIELDS, SHS_PROGRAMS, colors } from './lib/constants'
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
      <Text style={[styles.hint, { marginTop: 12 }]}>Pull down to refresh. A plan you get on your Jamba account shows here as soon as you sign in.</Text>
    </Screen>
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
          <Text style={{ fontWeight: '700', color: colors.ink }}>Close account</Text>
          <Text style={styles.body}>Signs you out and blocks sign-in. We keep your records for legal and security reasons; they are not erased.</Text>
          <Button variant="outline" label="Close account" onPress={() => setConfirmClose(true)} />
          <ErrorText>{closeErr}</ErrorText>
        </Card>
      </View>
      <ConfirmDialog open={confirmClose} title="Close your account?" text="You will be signed out and will not be able to sign in again until support reopens the account. Your records are kept."
        confirmLabel="Close account" cancelLabel="Keep my account" onConfirm={close} onCancel={() => setConfirmClose(false)} />
    </Screen>
  )
}
