import { useCallback, useEffect, useRef, useState } from 'react'
import { BackHandler, Linking, Pressable, Text, View } from 'react-native'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { useAuth } from './AuthContext'
import { ConfirmDialog, Header, LimitedBanner, ScopeTip, TABS, TabBar } from './Chrome'
import HomeScreen from './HomeScreen'
import * as Application from 'expo-application'
import { PAYMENTS, SITE, colors } from './lib/constants'
import { LocalMatch } from './EligibilityScreen'
import EligibilityTab, { EligibilityDetail } from './IntlEligibilityScreen'
import { DocumentsPage, MyPlanPage, PasswordPage, ProfilePage, SavedPage, SettingsPage, TwoStepPage, YouPage } from './AccountPages'
import { InvitePage } from './MorePages'
import { ContactPage } from './Pages'
import { useKeyboard } from './keyboard'
import { SavedProvider } from './SavedContext'
import { ScholarshipProvider } from './ScholarshipContext'
import { ProgramDetail, ProgramsList } from './ProgramScreens'
import { SatClassesPage, SatTestPage } from './SatScreens'
import { ScholarshipDetail, ScholarshipsList } from './ScholarshipScreens'
import { SchoolDetail, SchoolsList } from './SchoolScreens'
import SearchScreen from './SearchScreen'
import { BackLabel, InShell, ScopeContext, ShellActions } from './ui'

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

// What the back link says when this screen is the one underneath.
const NAMES = { school: 'School', program: 'Programme', scholarship: 'Scholarship', check: 'Your chances', search: 'Search', you: 'You', profile: 'My details', settings: 'Settings', sat: 'SAT practice', satclasses: 'SAT classes', plan: 'My plan', saved: 'Saved' }
const nameOf = (t, s) => (s.name === 'root' ? TABS.find((x) => x.key === t).label : NAMES[s.name] || 'Back')
// These have the header and the tabs around them. Every other screen fills the phone and has its own back link.
const isRoot = (s) => s.name === 'root' || s.name === 'you'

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
  const typing = !!useKeyboard() // the tabs make room for the page while the keyboard is open
  const counter = useRef(1)
  const mk = (s) => ({ key: counter.current++, ...s })
  const [tab, setTab] = useState('home')
  const [seen, setSeen] = useState({ home: true })
  const [stacks, setStacks] = useState(() => Object.fromEntries(TABS.map((t) => [t.key, [{ key: `root-${t.key}`, name: 'root' }]])))
  const [confirmOut, setConfirmOut] = useState(false)
  const top = stacks[tab][stacks[tab].length - 1]

  const show = (k) => { setSeen((s) => (s[k] ? s : { ...s, [k]: true })); setTab(k) }
  const push = (s) => setStacks((cur) => ({ ...cur, [tab]: [...cur[tab], mk(s)] }))
  const pop = useCallback((k) => setStacks((cur) => (cur[k].length > 1 ? { ...cur, [k]: cur[k].slice(0, -1) } : cur)), [])
  const toRoot = (k) => setStacks((cur) => ({ ...cur, [k]: cur[k].slice(0, 1) }))
  // The You page closes, with anything opened from it, as soon as the person goes somewhere else.
  const closeYou = () => setStacks((cur) => Object.fromEntries(Object.entries(cur).map(([k, list]) => {
    const at = list.findIndex((s) => s.name === 'you')
    return [k, at > 0 ? list.slice(0, at) : list]
  })))
  // Go to a tab. With params the tab starts fresh with them (for example Schools with a kind already chosen).
  const goTab = (k, params) => {
    closeYou()
    if (params) setStacks((cur) => ({ ...cur, [k]: [mk({ name: 'root', ...params })] }))
    show(k)
  }
  const openPage = (name) => { if (top.name !== name) push({ name }) }
  const tabBack = useRef({}) // see useTabBack in ui.js

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (confirmOut) { setConfirmOut(false); return true }
      if (stacks[tab].length > 1) { pop(tab); return true }
      if (tabBack.current[tab]) { tabBack.current[tab](); return true }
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
    if (s.name === 'school') return <SchoolDetail id={s.id} q={s.q} field={s.field} view={s.view} onBack={back} onOpenProgram={openProgram} />
    if (s.name === 'program') return <ProgramDetail id={s.id} onBack={back} onOpenSchool={openSchool} onCheck={(p, abroad) => { setScope(abroad ? 'intl' : 'local'); goTab('eligibility', { program: p?.name || '' }) }} />
    if (s.name === 'check' && s.local) return <LocalMatch row={s.row} onBack={back} onOpenProgram={openProgram} onOpenSchool={openSchool} />
    if (s.name === 'check') return <EligibilityDetail row={s.row} masters={s.masters} onBack={back} onOpenProgram={openProgram} />
    if (s.name === 'search') return <SearchScreen onBack={back} onOpenSchool={openSchool} onOpenProgram={openProgram} onOpenScholarship={openScholarship} onOpenField={(field, sc) => { if (sc) setScope(sc); goTab('programs', { field }) }} />
    if (s.name === 'sat') return <SatTestPage onBack={back} />
    if (s.name === 'satclasses') return <SatClassesPage onBack={back} />
    if (s.name === 'scholarship') return <ScholarshipDetail id={s.id} onBack={back} onOpenSchool={openSchool} />
    if (s.name === 'you') return <YouPage onClose={back} />
    if (s.name === 'profile') return <ProfilePage onBack={back} />
    if (s.name === 'documents') return <DocumentsPage onBack={back} />
    if (s.name === 'plan') return <MyPlanPage onBack={back} />
    if (s.name === 'saved') return <SavedPage onBack={back} onOpenProgram={openProgram} />
    if (s.name === 'settings') return <SettingsPage onBack={back} />
    if (s.name === 'password') return <PasswordPage onBack={back} />
    if (s.name === 'twostep') return <TwoStepPage onBack={back} />
    if (s.name === 'invite') return <InvitePage onBack={back} />
    if (s.name === 'contact') return <ContactPage onBack={back} />
    if (t === 'home') return <HomeScreen goTab={goTab} onOpenSchool={openSchool} />
    if (t === 'schools') return <SchoolsList initialKind={s.kind} initialCountry={s.country} onOpen={openSchool} />
    if (t === 'eligibility') return <EligibilityTab key={s.sat || 'e'} initialProgram={s.program} initialSat={s.sat || ''} />
    if (t === 'programs') return <ProgramsList initialQ={s.q} initialField={s.field} onOpen={openProgram} />
    if (t === 'scholarships') return <ScholarshipsList initialFunding={s.funding} onOpen={openScholarship} />
    return null
  }

  return (
    <SavedProvider>
    <ScholarshipProvider>
    <ScopeContext.Provider value={{ scope, setScope }}>
      <ShellActions.Provider value={{ openPage, goTab, openSchool, openScholarship, openCheck, signOut: () => setConfirmOut(true), tabBack }}>
      <View style={{ flex: 1, backgroundColor: colors.page }}>
        {isRoot(top) && (
          <>
            <Header user={user} scope={scope} onScope={(v) => { setScope(v); closeYou(); if (tip) tipDone() }} onHome={() => { closeYou(); toRoot('home'); show('home') }} onAccount={() => (top.name === 'you' ? closeYou() : openPage('you'))} />
            {tip && <ScopeTip onDone={tipDone} />}
            <NewVersionBanner />
            <LimitedBanner user={user} />
          </>
        )}
        <View style={{ flex: 1 }}>
          {TABS.filter((t) => seen[t.key]).map((t) => (
            <View key={t.key} style={t.key === tab ? { flex: 1 } : { display: 'none' }}>
              {stacks[t.key].map((s, i) => (
                <View key={s.key} style={i === stacks[t.key].length - 1 ? { flex: 1 } : { display: 'none' }}>
                  <InShell.Provider value={isRoot(s) ? 'root' : 'sub'}>
                    <BackLabel.Provider value={i ? nameOf(t.key, stacks[t.key][i - 1]) : 'Back'}>{render(t.key, s)}</BackLabel.Provider>
                  </InShell.Provider>
                </View>
              ))}
            </View>
          ))}
        </View>
        {isRoot(top) && !typing && <TabBar active={top.name === 'you' ? '' : tab} onPress={(k) => { closeYou(); if (k === tab) toRoot(k); else show(k) }} />}
        <ConfirmDialog
          open={confirmOut} title="Sign out?" text="You will need to sign in again to see your results."
          confirmLabel="Sign out" cancelLabel="Stay signed in"
          onConfirm={() => { setConfirmOut(false); signOut() }} onCancel={() => setConfirmOut(false)}
        />
      </View>
      </ShellActions.Provider>
    </ScopeContext.Provider>
    </ScholarshipProvider>
    </SavedProvider>
  )
}
