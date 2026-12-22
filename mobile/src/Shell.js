import { useCallback, useEffect, useRef, useState } from 'react'
import { BackHandler, Linking, Pressable, Text, View } from 'react-native'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { useAuth } from './AuthContext'
import { ConfirmDialog, Header, ScopeTip, TABS, TabBar, TrialBanner } from './Chrome'
import HomeScreen from './HomeScreen'
import * as Application from 'expo-application'
import { PAYMENTS, SITE, colors } from './lib/constants'
import EligibilityTab, { EligibilityDetail } from './IntlEligibilityScreen'
import { InterestedPage, MyPlanPage, ProfilePage, SettingsPage } from './AccountPages'
import { InvitePage } from './MorePages'
import { ComingSoon, ContactPage } from './Pages'
import { SavedProvider } from './SavedContext'
import { ScholarshipProvider } from './ScholarshipContext'
import { ProgramDetail, ProgramsList } from './ProgramScreens'
import { SatClassesPage, SatTestPage } from './SatScreens'
import { ScholarshipDetail, ScholarshipsList } from './ScholarshipScreens'
import { SchoolDetail, SchoolsList } from './SchoolScreens'
import SearchScreen from './SearchScreen'
import { InShell, ShellActions, ScopeContext } from './ui'

// Website APK only (PAYMENTS is on only there and in the preview). Store apps are updated by the store.
// Compares the installed APK's build number (Android versionCode) with "build" in SITE/app-version.json.
// Quick fixes (expo-updates) change only the code, not this number, so the banner means a new APK to download.
function NewVersionBanner() {
  const [show, setShow] = useState(false)
  useEffect(() => {
    if (!PAYMENTS) return
    fetch(SITE + '/app-version.json', { headers: { 'Cache-Control': 'no-cache' } })
      .then((r) => r.json()).then((v) => { const mine = Number(Application.nativeBuildVersion); if (mine) setShow(Number(v.build) > mine) }).catch(() => {})
  }, [])
  if (!show) return null
  return (
    <Pressable onPress={() => Linking.openURL(SITE + '/app')} accessibilityRole="link"
      style={{ backgroundColor: colors.green, paddingVertical: 10, paddingHorizontal: 16 }}>
      <Text style={{ fontSize: 15, fontWeight: '700', color: '#1f1f1f' }}>A new version of Jamba is ready. Tap to download it.</Text>
    </Pressable>
  )
}

const PAGES = { profile: 'Profile', plan: 'My plan', interested: 'Interested', invite: 'Invite friends', contact: 'Contact us', settings: 'Account Settings' }

// Five tabs along the bottom. Each tab keeps its own stack of screens, and every screen stays alive under the one on top,
// so going back finds the search, filters and page as they were left. The Android back button pops one screen,
// then goes to Home, then leaves the app.
const SCOPE_KEY = 'jamba-scope' // last Ghana / Abroad choice, kept between app launches
const TIP_KEY = 'jamba-scope-tip-seen' // the one-time tip about that switch

export default function Shell() {
  const [scope, setScopeState] = useState('local')
  const [tip, setTip] = useState(false)
  // Remember the choice so people who look abroad do not have to switch every time they open the app.
  const setScope = useCallback((v) => {
    setScopeState((cur) => {
      const next = typeof v === 'function' ? v(cur) : v
      if (next === 'local' || next === 'intl') AsyncStorage.setItem(SCOPE_KEY, next).catch(() => {})
      return next === 'local' || next === 'intl' ? next : cur
    })
  }, [])
  useEffect(() => {
    AsyncStorage.multiGet([SCOPE_KEY, TIP_KEY]).then(([[, saved], [, seenTip]]) => {
      if (saved === 'local' || saved === 'intl') setScopeState(saved)
      if (!seenTip) setTip(true)
    }).catch(() => {})
  }, [])
  const tipDone = () => { setTip(false); AsyncStorage.setItem(TIP_KEY, '1').catch(() => {}) }
  const { user, signOut } = useAuth()
  const counter = useRef(1)
  const mk = (s) => ({ key: counter.current++, ...s })
  const [tab, setTab] = useState('home')
  const [seen, setSeen] = useState({ home: true })
  const [stacks, setStacks] = useState(() => Object.fromEntries(TABS.map((t) => [t.key, [{ key: `root-${t.key}`, name: 'root' }]])))
  const [confirmOut, setConfirmOut] = useState(false)

  const show = (k) => { setSeen((s) => (s[k] ? s : { ...s, [k]: true })); setTab(k) }
  const push = (s) => setStacks((cur) => ({ ...cur, [tab]: [...cur[tab], mk(s)] }))
  const pop = useCallback((k) => setStacks((cur) => (cur[k].length > 1 ? { ...cur, [k]: cur[k].slice(0, -1) } : cur)), [])
  const toRoot = (k) => setStacks((cur) => ({ ...cur, [k]: cur[k].slice(0, 1) }))
  // Go to a tab. With params the tab starts fresh with them (for example Schools with a kind already chosen).
  const goTab = (k, params) => {
    if (params) setStacks((cur) => ({ ...cur, [k]: [mk({ name: 'root', ...params })] }))
    show(k)
  }
  const openPage = (name) => push({ name })

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (confirmOut) { setConfirmOut(false); return true }
      if (stacks[tab].length > 1) { pop(tab); return true }
      if (tab !== 'home') { setTab('home'); return true }
      return false
    })
    return () => sub.remove()
  }, [tab, stacks, confirmOut, pop])

  const openSchool = (p) => push({ name: 'school', ...p })
  const openProgram = (p) => push({ name: 'program', ...p })
  const openScholarship = (p) => push({ name: 'scholarship', ...p })
  const openCheck = (p) => push({ name: 'check', ...p })
  const back = () => pop(tab)

  const render = (t, s) => {
    if (s.name === 'school') return <SchoolDetail id={s.id} q={s.q} field={s.field} onBack={back} onOpenProgram={openProgram} />
    if (s.name === 'program') return <ProgramDetail id={s.id} onBack={back} onOpenSchool={openSchool} onCheck={(p) => goTab('eligibility', { program: p?.name || '' })} />
    if (s.name === 'check') return <EligibilityDetail row={s.row} masters={s.masters} onBack={back} onOpenProgram={openProgram} />
    if (s.name === 'search') return <SearchScreen onBack={back} onOpenSchool={openSchool} onOpenProgram={openProgram} onOpenScholarship={openScholarship} onOpenField={(field, sc) => { if (sc) setScope(sc); goTab('programs', { field }) }} />
    if (s.name === 'sat') return <SatTestPage onBack={back} />
    if (s.name === 'satclasses') return <SatClassesPage onBack={back} />
    if (s.name === 'scholarship') return <ScholarshipDetail id={s.id} onBack={back} onOpenSchool={openSchool} />
    if (PAGES[s.name]) {
      if (s.name === 'profile') return <ProfilePage onBack={back} />
      if (s.name === 'plan') return <MyPlanPage onBack={back} />
      if (s.name === 'interested') return <InterestedPage onBack={back} onOpenProgram={openProgram} onOpenSchool={openSchool} />
      if (s.name === 'settings') return <SettingsPage onBack={back} />
      if (s.name === 'invite') return <InvitePage onBack={back} />
      if (s.name === 'contact') return <ContactPage onBack={back} />
      return <ComingSoon title={PAGES[s.name]} onBack={back} />
    }
    if (t === 'home') return <HomeScreen goTab={goTab} onOpenSchool={openSchool} />
    if (t === 'schools') return <SchoolsList initialKind={s.kind} onOpen={openSchool} />
    if (t === 'eligibility') return <EligibilityTab key={s.sat || 'e'} initialProgram={s.program} initialSat={s.sat || ''} onOpenProgram={openProgram} />
    if (t === 'programs') return <ProgramsList initialQ={s.q} initialField={s.field} onOpen={openProgram} />
    if (t === 'scholarships') return <ScholarshipsList initialFunding={s.funding} onOpen={openScholarship} />
    return null
  }

  return (
    <SavedProvider>
    <ScholarshipProvider>
    <ScopeContext.Provider value={{ scope, setScope }}>
    <InShell.Provider value>
      <ShellActions.Provider value={{ openPage, goTab, openSchool, openScholarship, openCheck }}>
      <View style={{ flex: 1, backgroundColor: colors.page }}>
        <Header user={user} scope={scope} onScope={(v) => { setScope(v); if (tip) tipDone() }} onHome={() => { toRoot('home'); show('home') }} onPage={openPage} onSignOut={() => setConfirmOut(true)} onSearch={() => { if (stacks[tab][stacks[tab].length - 1].name !== 'search') push({ name: 'search' }) }} />
        {tip && <ScopeTip onDone={tipDone} />}
        <NewVersionBanner />
        <TrialBanner user={user} />
        <View style={{ flex: 1 }}>
          {TABS.filter((t) => seen[t.key]).map((t) => (
            <View key={t.key} style={t.key === tab ? { flex: 1 } : { display: 'none' }}>
              {stacks[t.key].map((s, i) => (
                <View key={s.key} style={i === stacks[t.key].length - 1 ? { flex: 1 } : { display: 'none' }}>{render(t.key, s)}</View>
              ))}
            </View>
          ))}
        </View>
        <TabBar active={tab} onPress={(k) => (k === tab ? toRoot(k) : show(k))} />
        <ConfirmDialog
          open={confirmOut} title="Sign out?" text="You will need to sign in again to see your results."
          confirmLabel="Sign out" cancelLabel="Stay signed in"
          onConfirm={() => { setConfirmOut(false); signOut() }} onCancel={() => setConfirmOut(false)}
        />
      </View>
      </ShellActions.Provider>
    </InShell.Provider>
    </ScopeContext.Provider>
    </ScholarshipProvider>
    </SavedProvider>
  )
}
