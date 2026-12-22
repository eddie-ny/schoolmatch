import { useContext, useEffect, useMemo, useState } from 'react'
import { ActivityIndicator, Pressable, Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { useAuth } from './AuthContext'
import EligibilityScreen from './EligibilityScreen'
import { useSaved } from './SavedContext'
import { forLevel, useScholarships } from './ScholarshipContext'
import { matchScholarship } from './lib/scholarshipMatch'
import * as api from './lib/api'
import { getAccess } from './lib/access'
import { DEGREE_CLASSES, GRADES, colors } from './lib/constants'
import { fundingRank } from './lib/scholarshipSections'
import { Monogram, useDebounced } from './SchoolParts'
import { Button, Card, Chips, ErrorText, Field, Gate, Input, ScopeSwitch, Screen, SelectField, ShellActions, Title, styles, useScope } from './ui'

// Check My Eligibility: Local or International (the app-wide choice). Local is EligibilityScreen; International is below.
export default function EligibilityTab({ initialProgram = '', initialSat = '', onOpenProgram }) {
  const { scope } = useScope()
  const sw = <View style={{ marginBottom: 16 }}><ScopeSwitch /></View>
  return scope === 'local'
    ? <EligibilityScreen initialProgram={initialProgram} onOpenProgram={onOpenProgram} scopeSwitch={sw} />
    : <IntlEligibility initialSat={initialSat} onOpenProgram={onOpenProgram} scopeSwitch={sw} />
}

// ---------- International. Same rules as the website's src/pages/InternationalEligibility.jsx ----------
// Bachelors: WASSCE grades, SAT and English proof, checked against each program's published rules. Masters: first degree class and GPA.
// A rule we do not have is left out (Rosan, 22 Dec), with the school's own words where we have them, never guessed.
const rank = (c) => DEGREE_CLASSES.indexOf(c)
const gradeOk = (have, need) => GRADES.indexOf(have) !== -1 && GRADES.indexOf(need) !== -1 && GRADES.indexOf(have) <= GRADES.indexOf(need)
const SUBJECTS = ['English Language', 'Mathematics', 'Integrated Science or Social Studies', 'Best elective', 'Second elective', 'Third elective']
const TESTS = [
  { value: 'none', label: 'No English test yet' },
  { value: 'ielts', label: 'IELTS (0 to 9)' },
  { value: 'toefl', label: 'TOEFL iBT (0 to 120)' },
  { value: 'duolingo', label: 'Duolingo (10 to 160)' },
]
const MAX_COUNTRIES = 5
const H3 = { fontSize: 16, fontWeight: '700', color: colors.ink }

function bachelorsChecks(p, me) {
  const checks = []
  const counts = p.wassceCounts || []
  const needs = [p.minWassceGrade && `${p.minWassceGrade} or better in all six`, ...counts.map(([g, n]) => `at least ${n} at ${g}${g === 'A1' ? '' : ' or better'}`)].filter(Boolean).join(', and ')
  if (p.wassceAlone === false) checks.push({ k: 'WASSCE', state: 'fail', more: true, ask: true, text: 'Not enough on its own. You need a foundation year or another qualification first.' })
  else if (!needs) checks.push({ k: 'WASSCE', state: 'unknown', missing: true })
  // UK: a grade without a confirmed "WASSCE alone is enough" may be only for English or a foundation year, so it is never shown as met (also in step332).
  else if (p.schoolCountry === 'United Kingdom' && p.wassceAlone == null) checks.push({ k: 'WASSCE', state: 'unknown', ask: true, text: `${p.minWassceGrade} or better is listed. The school may ask for more.` })
  else if (me.grades.some((g) => !g)) checks.push({ k: 'WASSCE', state: 'unknown', text: `Needs ${needs}. Enter all six grades.` })
  else if ((!p.minWassceGrade || me.grades.every((g) => gradeOk(g, p.minWassceGrade))) && counts.every(([need, n]) => me.grades.filter((g) => gradeOk(g, need)).length >= n)) checks.push({ k: 'WASSCE', state: 'pass', proved: true, text: `You have ${needs}` })
  else checks.push({ k: 'WASSCE', state: 'fail', text: `Needs ${needs}. Some of your grades are lower.` })

  // Outside the US and Canada the SAT is normally not part of entry, so having no rule is not a gap.
  if (!p.satPolicy && !['United States', 'Canada'].includes(p.schoolCountry)) { /* no line */ }
  else if (!p.satPolicy) checks.push({ k: 'SAT', state: 'unknown', missing: true })
  else if (p.satPolicy === 'required') {
    if (!me.sat) checks.push({ k: 'SAT', state: 'fail', todo: true, label: 'SAT still needed', text: 'Required here' })
    else if (p.satLow != null && me.sat < p.satLow) checks.push({ k: 'SAT', state: 'fail', text: `Yours is below the usual ${p.satLow} to ${p.satHigh ?? p.satLow}. There is no official minimum.` })
    else checks.push({ k: 'SAT', state: 'pass', proved: true, text: p.satLow != null ? `Yours is in or above the usual ${p.satLow} to ${p.satHigh ?? p.satLow}` : 'Required, and you have a score' })
  } else if (p.satPolicy === 'optional') checks.push({ k: 'SAT', state: 'pass', text: 'Optional here' })
  else checks.push({ k: 'SAT', state: 'pass', text: 'Not used here' })

  if (p.englishTestWaiver) checks.push({ k: 'English', state: 'pass', text: 'No test needed for Ghanaian citizens' })
  else if (p.minWassceEnglish && gradeOk(me.grades[0], p.minWassceEnglish)) checks.push({ k: 'English', state: 'pass', proved: true, text: 'Your WASSCE grade is accepted, so no test is needed' })
  else {
    const need = { ielts: p.minIelts, toefl: p.minToefl, duolingo: p.minDuolingo }
    const any = Object.values(need).some((v) => v != null)
    const orGrade = p.minWassceEnglish ? `${p.minWassceEnglish} or better in WASSCE English, or ` : ''
    if (!any && orGrade && (!me.grades[0] || me.test !== 'none')) checks.push({ k: 'English', state: 'unknown', text: `Needs ${orGrade}an English test.${me.grades[0] ? '' : ' Enter your English grade.'}` })
    else if (!any && orGrade) checks.push({ k: 'English', state: 'fail', todo: true, label: 'English test still needed', text: `${orGrade}an English test` })
    else if (!any) checks.push({ k: 'English', state: 'unknown', missing: true })
    else if (me.test === 'none' || !me.score) checks.push({ k: 'English', state: 'fail', todo: true, label: 'English test still needed', text: `${orGrade}${[p.minIelts != null && `IELTS ${p.minIelts.toFixed(1)}`, p.minToefl != null && `TOEFL ${p.minToefl}`, p.minDuolingo != null && `Duolingo ${p.minDuolingo}`].filter(Boolean).join(', ').replace(/, ([^,]*)$/, ' or $1')}` })
    else if (need[me.test] == null) checks.push({ k: 'English', state: 'unknown', text: 'This school does not list a minimum for that test' })
    else if (Number(me.score) >= need[me.test]) checks.push({ k: 'English', state: 'pass', proved: true, text: `Your ${TESTS.find((t) => t.value === me.test).label.split(' ')[0]} score meets the minimum of ${need[me.test]}` })
    else checks.push({ k: 'English', state: 'fail', text: `Your score is below the minimum of ${need[me.test]}` })
  }
  return checks
}

// Best chance first: no rule failed and at least one met, then only a test still to take, then what we cannot check, then a rule not met.
// A test the student has not taken yet (todo) is not a failed rule.
// The database picks the list with the same rules (intl_eligibility, step332). Change both together.
// kind picks the colour and icon: good, todo (a test to take), or info.
function summarise(checks, p) {
  const fails = checks.filter((c) => c.state === 'fail')
  const passes = checks.filter((c) => c.state === 'pass')
  const met = { met: passes.length, proved: passes.filter((c) => c.proved).length, todo: Number(fails.length > 0) }
  const hard = fails.find((c) => !c.todo)
  if (hard) return { text: fails.some((c) => c.more) ? 'Needs more than WASSCE' : { WASSCE: 'Needs higher grades', SAT: 'SAT below the usual', English: 'Needs a higher English score' }[hard.k], kind: 'info', order: 5, ...met }
  if (fails.length) return { text: fails.length > 1 ? 'Needs SAT and English tests' : fails[0].k === 'SAT' ? 'Needs the SAT' : 'Needs an English test', kind: 'todo', order: passes.length ? 0 : 1, ...met }
  if (checks.every((c) => c.missing)) return p.schoolUg || p.schoolEnglish ? { text: 'See what the school says', kind: 'info', order: 3, ...met } : { text: 'Check with the school', kind: 'info', order: 4, ...met }
  if (!passes.length) return { text: p.schoolUg && checks.some((c) => c.ask) ? 'See what the school says' : 'Not checked yet', kind: 'info', order: 2, ...met }
  if (checks.some((c) => c.state === 'unknown')) return { text: 'Meets the rules we have', kind: 'good', order: 0, ...met }
  return { text: 'You meet the rules', kind: 'good', order: 0, ...met }
}

// The school's own entry rules in words, opened with a tap.
function schoolSays(p, masters) {
  return (masters ? [['Masters entry', p.schoolPg]] : [['Entry', p.schoolUg], ['English', p.schoolEnglish]]).filter(([, text]) => text)
}

function mastersChecks(p, cls, gpa) {
  const g = parseFloat(gpa)
  const checks = []
  if (p.minDegreeClass) checks.push({ k: 'Degree class', state: rank(cls) !== -1 && rank(cls) <= rank(p.minDegreeClass) ? 'pass' : 'fail', text: `Needs ${p.minDegreeClass}` })
  if (p.minGpa != null) checks.push({ k: 'GPA', state: !Number.isFinite(g) ? 'unknown' : g < p.minGpa ? 'fail' : 'pass', text: `Needs ${p.minGpa.toFixed(2)}${Number.isFinite(g) ? '' : '. Enter yours to check.'}` })
  return checks
}

function mastersLabel(p, cls, gpa) {
  const g = parseFloat(gpa)
  if (p.minGpa != null && Number.isFinite(g) && g < p.minGpa) return { text: `Needs a GPA of ${p.minGpa.toFixed(2)}`, kind: 'info', order: 5 }
  if (!p.minDegreeClass) {
    if (p.minGpa != null) return Number.isFinite(g) ? { text: 'You meet the GPA', kind: 'good', order: 0 } : { text: `Needs a GPA of ${p.minGpa.toFixed(2)}`, kind: 'info', order: 2 }
    return p.schoolPg ? { text: 'See what the school says', kind: 'info', order: 3 } : { text: 'Check with the school', kind: 'info', order: 4 }
  }
  return rank(cls) !== -1 && rank(cls) <= rank(p.minDegreeClass)
    ? { text: 'You meet the class', kind: 'good', order: 0 }
    : { text: 'Needs a higher class', kind: 'info', order: 5 }
}

// Grades saved in the local check fill the six boxes, so the student enters them once.
function gradesFromSaved(r) {
  const out = ['', '', '', '', '', '']
  if (!r?.grades) return out
  const g = r.grades
  out[0] = g['English Language'] || ''
  out[1] = g['Core Mathematics'] || ''
  out[2] = g['Integrated Science'] || g['Social Studies'] || ''
  const best = (r.electives || []).map((n) => g[n]).filter((x) => GRADES.includes(x)).sort((a, b) => GRADES.indexOf(a) - GRADES.indexOf(b)).slice(0, 3)
  best.forEach((x, i) => { out[3 + i] = x })
  return out
}

// ---------- The cards. Short on purpose (Rosan, 22 Dec): one answer and one tag each, everything else behind a tap ----------
const PAGE = 10
const LOOK = {
  good: { color: '#4a6600', soft: colors.greenSoft, icon: 'checkmark' },
  todo: { color: '#8f4a00', soft: colors.orangeSoft, icon: 'time-outline' },
  info: { color: colors.muted, soft: '#f1efe2', icon: 'information' },
  fail: { color: colors.error, soft: '#fdecec', icon: 'close' },
}
const box = { backgroundColor: '#fff', borderRadius: 18, padding: 16, gap: 14, shadowColor: '#3c320a', shadowOpacity: 0.1, shadowRadius: 3, shadowOffset: { width: 0, height: 1 }, elevation: 1 }
const cardFoot = { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 }
const H2 = { fontSize: 18, fontWeight: '700', color: colors.ink }

function Answer({ kind, text }) {
  const l = LOOK[kind]
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 }}>
      <Ionicons name={kind === 'info' ? 'information-circle-outline' : l.icon} size={18} color={l.color} />
      <Text style={{ fontSize: 14, fontWeight: '600', color: l.color, flexShrink: 1 }}>{text}</Text>
    </View>
  )
}

function Tag({ text }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: colors.orange, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }}>
      <Ionicons name="school-outline" size={15} color="#1f1f1f" />
      <Text style={{ fontSize: 13, fontWeight: '600', color: '#1f1f1f' }}>{text}</Text>
    </View>
  )
}

function CardHead({ name, sub, logoName, logo, right }) {
  return (
    <View style={{ flexDirection: 'row', gap: 12 }}>
      <Monogram name={logoName} logo={logo} size={44} />
      <View style={{ flex: 1, gap: 3 }}>
        <Text style={{ fontSize: 17, lineHeight: 22, fontWeight: '700', color: colors.ink }} numberOfLines={3}>{name}</Text>
        {!!sub && <Text style={{ fontSize: 14, lineHeight: 19, color: colors.muted }}>{sub}</Text>}
      </View>
      {right}
    </View>
  )
}

function Heart({ id, name, size = 24, style }) {
  const saved = useSaved()
  const on = saved.ids.has(id)
  return (
    <Pressable onPress={() => saved.toggle([id], !on)} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={on ? `Remove ${name} from Interested` : `Add ${name} to Interested`} hitSlop={12} style={style}>
      <Ionicons name={on ? 'heart' : 'heart-outline'} size={size} color={on ? colors.orangeInk : colors.muted} />
    </Pressable>
  )
}

const SHORT = { 'United Kingdom': 'UK', 'United States': 'US' }
const place = (name, country) => [name, SHORT[country] || country].filter(Boolean).join(', ')
const where = (p) => place(p.schoolName, p.schoolCountry)
const fundingTag = (s) => (s.fundingType === 'Full' ? 'Full scholarship' : 'Scholarship')

function ProgramCard({ row, onPress }) {
  const { p, lab, aid } = row
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={box}>
      <CardHead name={p.name} sub={where(p)} logoName={p.schoolName} logo={p.schoolLogo} right={<Heart id={p.id} name={p.name} />} />
      <View style={cardFoot}>
        <Answer kind={lab.kind} text={lab.text} />
        {aid.length > 0 && <Tag text={fundingTag(aid[0])} />}
      </View>
    </Pressable>
  )
}

// One programme, opened from the list: the student's check, the scholarships there, and the school's own words behind a tap.
export function EligibilityDetail({ row, masters, onBack, onOpenProgram }) {
  const { openScholarship } = useContext(ShellActions)
  const { p, checks, lab, aid } = row
  const says = schoolSays(p, masters)
  const lines = checks.filter((c) => !c.missing)
  const [open, setOpen] = useState(lines.length === 0)
  const [all, setAll] = useState(false)
  return (
    <Screen>
      <Pressable onPress={onBack} accessibilityRole="button" style={styles.backLink}>
        <Ionicons name="chevron-back" size={20} color={colors.orangeInk} />
        <Text style={{ fontSize: 15, fontWeight: '600', color: colors.orangeInk }}>Your matches</Text>
      </Pressable>
      <View style={{ gap: 18 }}>
        <View style={{ flexDirection: 'row', gap: 14 }}>
          <Monogram name={p.schoolName} logo={p.schoolLogo} size={56} />
          <View style={{ flex: 1, gap: 4 }}>
            <Text accessibilityRole="header" style={{ fontSize: 24, lineHeight: 29, fontWeight: '700', color: colors.ink }}>{p.name}</Text>
            <Text style={{ fontSize: 15, color: colors.muted }}>{where(p)}</Text>
          </View>
        </View>
        <View style={[box, { gap: 16 }]}>
          <Text style={H2}>Your check</Text>
          {lines.length === 0 && <Answer kind={lab.kind} text={lab.text} />}
          {lines.map((c) => {
            const l = LOOK[c.state === 'pass' ? 'good' : c.todo ? 'todo' : c.state === 'fail' ? 'fail' : 'info']
            return (
              <View key={c.k} style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
                <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: l.soft, alignItems: 'center', justifyContent: 'center' }}><Ionicons name={l.icon} size={20} color={l.color} /></View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 16, lineHeight: 21, fontWeight: '600', color: colors.ink }}>{c.label || c.k}</Text>
                  <Text style={{ fontSize: 14, lineHeight: 19, color: colors.muted }}>{c.text}</Text>
                </View>
              </View>
            )
          })}
        </View>
        {aid.length > 0 && (
          <View style={[box, { gap: 4 }]}>
            <Text style={H2}>Scholarships here</Text>
            {aid.slice(0, all ? undefined : 3).map((s, i) => (
              <Pressable key={s.id} onPress={() => openScholarship({ id: s.id })} accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 52, paddingVertical: 8, borderTopWidth: i ? 1 : 0, borderColor: colors.line }}>
                <Text style={{ flex: 1, fontSize: 15, lineHeight: 20, color: colors.ink }}>{s.name}</Text>
                {s.fundingType !== 'Not stated' && <Text style={{ fontSize: 14, color: colors.muted }}>{s.fundingType}</Text>}
                <Ionicons name="chevron-forward" size={18} color={colors.muted} />
              </Pressable>
            ))}
            {!all && aid.length > 3 && <Pressable onPress={() => setAll(true)} accessibilityRole="button" style={{ paddingVertical: 10 }}><Text style={{ fontSize: 15, fontWeight: '600', color: colors.orangeInk }}>Show all {aid.length}</Text></Pressable>}
          </View>
        )}
        {says.length > 0 && (
          <View style={[box, { gap: 12 }]}>
            <Pressable onPress={() => setOpen(!open)} accessibilityRole="button" accessibilityState={{ expanded: open }} hitSlop={12} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Text style={{ fontSize: 16, fontWeight: '600', color: colors.ink }}>What the school says</Text>
              <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={20} color={colors.ink} />
            </Pressable>
            {open && says.map(([k, text]) => (
              <View key={k} style={{ gap: 2 }}>
                <Text style={{ fontSize: 14, fontWeight: '700', color: colors.ink }}>{k}</Text>
                <Text style={styles.body}>{text}</Text>
              </View>
            ))}
          </View>
        )}
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Heart id={p.id} name={p.name} size={26} style={{ width: 52, minHeight: 48, borderRadius: 12, borderWidth: 1, borderColor: colors.line, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' }} />
          <View style={{ flex: 1 }}><Button label="View programme" onPress={() => onOpenProgram({ id: p.id })} /></View>
        </View>
      </View>
    </Screen>
  )
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const closes = (d) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(d || ''); return m ? `Closes ${Number(m[3])} ${MONTHS[m[2] - 1]} ${m[1]}` : '' }
// "Engineering and 4 other fields", with the student's own field first.
function forFields(field, mine) {
  const list = String(field || '').split('|').map((x) => x.trim()).filter(Boolean)
  if (!list.length) return ''
  const first = list.find((x) => mine.includes(x)) || list[0]
  const n = list.length - 1
  return `For ${first}${n === 0 ? '' : n === 1 ? ` and ${list.find((x) => x !== first)}` : ` and ${n} other fields`}`
}

// Scholarships the student may qualify for, checked against the same answers. Same rules as the website's ScholarshipsForYou:
// only rules a scholarship states are used; ones the student does not fit, or that have closed, are left out.
function ScholarshipsForYou({ list, me, fields, countries, masters }) {
  const { openScholarship } = useContext(ShellActions)
  const { rows: summary } = useScholarships() // has the school logos
  const logos = useMemo(() => Object.fromEntries(summary.map((s) => [s.id, s.schoolLogo])), [summary])
  const [shown, setShown] = useState(PAGE)
  const rows = useMemo(() => {
    const mine = { ...me, fields }
    const order = { meets: 0, unknown: 1 }
    return forLevel(list, masters)
      .filter((s) => (countries.length ? countries.includes(s.country) : (s.country || '').toLowerCase() !== 'ghana'))
      .map((s) => ({ s, m: matchScholarship(s, mine) }))
      .filter((r) => r.m.state === 'meets' || r.m.state === 'unknown')
      .sort((a, b) => order[a.m.state] - order[b.m.state] || fundingRank(a.s.fundingType) - fundingRank(b.s.fundingType) || Number(!!b.s.field) - Number(!!a.s.field))
  }, [list, me, fields, countries, masters])
  if (!rows.length) return <Text style={styles.body}>No open scholarships match your answers yet.</Text>
  return (
    <>
      {rows.slice(0, shown).map(({ s, m }) => {
        const who = forFields(s.field, fields)
        const when = closes(s.deadline)
        return (
          <Pressable key={s.id} onPress={() => openScholarship({ id: s.id })} accessibilityRole="button" style={[box, { gap: 12 }]}>
            <CardHead name={s.name} sub={place(s.funder, s.country)} logoName={s.funder || s.name} logo={logos[s.id]} />
            {!!(who || when) && <Text style={{ fontSize: 14, lineHeight: 19, color: colors.ink }}>{[who, when].filter(Boolean).join('. ')}</Text>}
            <View style={cardFoot}>
              <Answer kind={m.state === 'meets' ? 'good' : 'info'} text={m.state === 'meets' ? 'You fit' : 'Check the details'} />
              {s.fundingType !== 'Not stated' && <Tag text={s.fundingType} />}
            </View>
          </Pressable>
        )
      })}
      {rows.length > shown && <Button variant="outline" label={`Show ${Math.min(PAGE, rows.length - shown)} more`} onPress={() => setShown((n) => n + PAGE)} />}
    </>
  )
}

function IntlEligibility({ initialSat = '', onOpenProgram, scopeSwitch }) {
  const { openPage, openCheck } = useContext(ShellActions)
  const { user } = useAuth()
  const full = getAccess(user).level === 'full'
  const [level, setLevel] = useState('Undergraduate')
  const masters = level === 'Masters'
  const [study, setStudy] = useState('')
  const dStudy = useDebounced(study)
  const [countries, setCountries] = useState([])
  const [picked, setPicked] = useState([])
  const [grades, setGrades] = useState(['', '', '', '', '', ''])
  const [sat, setSat] = useState(initialSat)
  const [test, setTest] = useState('none')
  const [score, setScore] = useState('')
  const [cls, setCls] = useState('')
  const [gpa, setGpa] = useState('')
  const [go, setGo] = useState(false)
  const [note, setNote] = useState('')
  const [pool, setPool] = useState({ items: [], total: 0, busy: true, error: '' })
  const [view, setView] = useState('schools')
  const [editing, setEditing] = useState(false)
  const [shown, setShown] = useState(PAGE)
  const [aids, setAids] = useState(null) // scholarships with their rules; null while loading

  useEffect(() => { let live = true; api.listCountries('intl').then((r) => live && setCountries(r)); return () => { live = false } }, [])
  // Saved WASSCE results and SAT fill the form once.
  useEffect(() => {
    let live = true
    api.getMyResults(user.id).then((r) => {
      if (!live || !r) return
      setGrades(gradesFromSaved(r))
      if (r.sat && !initialSat) setSat(String(r.sat))
    }).catch(() => {})
    return () => { live = false }
  }, [user.id])

  const satNum = sat === '' ? 0 : Number(sat)
  const satBad = sat !== '' && (!Number.isFinite(satNum) || satNum < 400 || satNum > 1600)
  const ready = full && !editing && go && (masters ? !!cls : !satBad)
  const pickedKey = picked.join('|')
  // The database ranks every matching program against the answers and sends the best 120. A changed answer asks again after a short pause.
  const answers = useDebounced(JSON.stringify(masters ? { cls, gpa } : { grades, sat: satNum, test, score }))

  useEffect(() => {
    if (!ready) { setPool({ items: [], total: 0, busy: true, error: '' }); return undefined }
    let live = true
    setPool((x) => ({ ...x, busy: true, error: '' }))
    api.eligiblePrograms({ level: masters ? 'Masters' : 'Undergraduate', q: dStudy, countries: picked, ...JSON.parse(answers) })
      .then(({ items, total }) => { if (live) setPool({ items, total, busy: false, error: '' }) })
      .catch((e) => live && setPool({ items: [], total: 0, busy: false, error: e.message }))
    return () => { live = false }
  }, [ready, masters, dStudy, pickedKey, answers]) // eslint-disable-line react-hooks/exhaustive-deps

  // The list waits for the scholarships, so cards do not jump when the tags arrive. Without them the list still shows.
  useEffect(() => {
    if (!ready || aids) return undefined
    let live = true
    api.listScholarshipsFull().then((x) => live && setAids(x)).catch(() => live && setAids([]))
    return () => { live = false }
  }, [ready, aids])
  useEffect(() => { setShown(PAGE) }, [pool.items, view])
  const who = useMemo(() => ({ gender: user?.profile?.gender || '', sat: satNum || '' }), [user, satNum])
  // The course groups of the programmes found for what the student typed, for scholarships tied to a course.
  const fields = useMemo(() => (study ? [...new Set(pool.items.map((p) => p.field).filter(Boolean))] : []), [study, pool.items])

  const rows = useMemo(() => {
    if (!ready || !aids) return []
    const atSchool = {}
    for (const s of forLevel(aids, masters)) if (s.schoolId) (atSchool[s.schoolId] ||= []).push(s)
    // Open scholarships at the school that this student and this course can still get, best funding first.
    const aidFor = (p) => (atSchool[p.schoolId] || []).filter((s) => ['meets', 'unknown'].includes(matchScholarship(s, { ...who, fields: [p.field].filter(Boolean) }).state)).sort((a, b) => fundingRank(a.fundingType) - fundingRank(b.fundingType))
    const me = { grades, sat: satNum, test, score }
    return pool.items
      .filter((p) => masters === (p.level === 'Masters'))
      .map((p) => (masters ? { p, lab: mastersLabel(p, cls, gpa), checks: mastersChecks(p, cls, gpa) } : (() => { const checks = bachelorsChecks(p, me); return { p, lab: summarise(checks, p), checks } })()))
      // Best chance first, then the most requirements met, then no test left to take, then schools with a scholarship. Ties keep the order the database gave.
      .map((r) => { const aid = aidFor(r.p); return { ...r, aid, aidRank: aid.length ? fundingRank(aid[0].fundingType) : 9 } })
      .sort((a, b) => a.lab.order - b.lab.order || (b.lab.met || 0) - (a.lab.met || 0) || (a.lab.todo || 0) - (b.lab.todo || 0) || (b.lab.proved || 0) - (a.lab.proved || 0) || a.aidRank - b.aidRank)
  }, [pool.items, masters, cls, gpa, grades, satNum, test, score, ready, aids, who])

  const check = async () => {
    setGo(true)
    setEditing(false)
    setView('schools')
    setNote('')
    if (!masters && sat !== '' && !satBad) {
      try { await api.saveSat(user.id, sat) } catch (e) { setNote(`Your SAT score was used but could not be saved: ${e.message}`) }
    }
  }
  const setGrade = (i) => (v) => setGrades((g) => g.map((x, j) => (j === i ? v : x)))
  const gradeOpts = [{ value: '', label: 'Grade' }, ...GRADES.map((g) => ({ value: g, label: g }))]

  if (!ready) {
    return (
      <Screen key="form">
        <Title title="Check My Eligibility" sub="International. Bachelors use your WASSCE grades, SAT score and English proof. Masters use your first degree class." />
        {scopeSwitch}
        {!full ? <Gate text="The international eligibility check is for accounts with full access." /> : (
          <Card>
            <Chips value={level} onChange={(v) => { setLevel(v); setGo(false) }} options={[{ value: 'Undergraduate', label: 'Bachelors' }, { value: 'Masters', label: 'Masters' }]} />
            <Field label="What do you want to study?"><Input placeholder="For example nursing, computer science, law" value={study} onChangeText={setStudy} autoCorrect={false} /></Field>
            <Field label={`Countries you want (up to ${MAX_COUNTRIES})`} hint="None chosen means every country.">
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: picked.length ? 8 : 0 }}>
                {picked.map((c) => (
                  <Pressable key={c} onPress={() => setPicked((p) => p.filter((x) => x !== c))} accessibilityRole="button" accessibilityLabel={`Remove ${c}`} style={{ borderRadius: 999, borderWidth: 2, borderColor: colors.orange, backgroundColor: colors.orangeSoft, paddingHorizontal: 12, paddingVertical: 6 }}>
                    <Text style={{ fontWeight: '600', color: colors.ink }}>{c} {'✕'}</Text>
                  </Pressable>
                ))}
              </View>
              {picked.length < MAX_COUNTRIES && (
                <SelectField title="Add a country" placeholder={picked.length ? 'Add another country' : 'Any country. Choose to narrow.'} value="" onChange={(v) => v && setPicked((p) => [...p, v])}
                  options={countries.filter((c) => !picked.includes(c.country)).map((c) => ({ value: c.country, label: c.country }))} />
              )}
            </Field>
            {masters ? (
              <>
                <Field label="Your first degree class"><SelectField title="Degree class" placeholder="Choose one" value={cls} onChange={setCls} options={DEGREE_CLASSES.map((c) => ({ value: c, label: c }))} /></Field>
                <Field label="Your GPA out of 4.0 (optional)" hint="Some schools state a minimum GPA. Leave it blank if you do not know it."><Input keyboardType="decimal-pad" placeholder="For example 3.4" value={gpa} onChangeText={(v) => setGpa(v.replace(/[^0-9.]/g, '').slice(0, 4))} /></Field>
                <Button label="Check my eligibility" disabled={!cls} onPress={check} />
              </>
            ) : (
              <>
                <Text style={H3}>Your WASSCE grades</Text>
                {SUBJECTS.map((s, i) => (
                  <Field key={s} label={s}><SelectField title={s} placeholder="Grade" value={grades[i]} onChange={setGrade(i)} options={gradeOpts} /></Field>
                ))}
                <Text style={styles.hint}>English, Mathematics, Integrated Science or Social Studies, and your 3 best electives. Saved results fill these in.</Text>
                <Field label="Your SAT score (400 to 1600), if you have one">
                  <Input keyboardType="number-pad" placeholder="For example 1200" value={sat} onChangeText={(v) => setSat(v.replace(/[^0-9]/g, '').slice(0, 4))} />
                </Field>
                {satBad && <ErrorText>Enter a score from 400 to 1600, or leave it empty.</ErrorText>}
                <Text style={styles.hint}>No score yet? <Text style={styles.link} onPress={() => openPage('sat')}>Take the short practice test</Text>. It gives a practice score, not an official one.</Text>
                <Field label="English test you have taken"><SelectField title="English test" placeholder="No English test yet" value={test} onChange={setTest} options={TESTS} /></Field>
                {test !== 'none' && <Field label="Your score"><Input keyboardType="decimal-pad" value={score} onChangeText={(v) => setScore(v.replace(/[^0-9.]/g, '').slice(0, 5))} /></Field>}
                <Button label="Check my eligibility" disabled={satBad} onPress={check} />
              </>
            )}
          </Card>
        )}
      </Screen>
    )
  }
  const busy = pool.busy || !aids
  return (
    <Screen key="matches">
      <View style={{ gap: 14 }}>
        <Text style={styles.title} accessibilityRole="header">Your matches</Text>
        <Pressable onPress={() => setEditing(true)} accessibilityRole="button" accessibilityLabel="Edit your answers" style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#fff', borderRadius: 16, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 16, paddingVertical: 12 }}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={H3} numberOfLines={1}>{study.trim() || 'Any course'}</Text>
            <Text style={{ fontSize: 14, color: colors.muted }}>{masters ? 'Masters' : 'Bachelors'} in {picked.length ? picked.join(', ') : 'any country'}</Text>
          </View>
          <Text style={{ fontSize: 15, fontWeight: '600', color: colors.orangeInk }}>Edit</Text>
        </Pressable>
        <View style={{ flexDirection: 'row', backgroundColor: '#f1efe2', borderRadius: 14, padding: 3 }}>
          {[['schools', 'Schools'], ['scholarships', 'Scholarships']].map(([k, label]) => (
            <Pressable key={k} onPress={() => setView(k)} accessibilityRole="button" accessibilityState={{ selected: view === k }} style={{ flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: view === k ? colors.green : 'transparent' }}>
              <Text style={{ fontSize: 15, fontWeight: '600', color: '#1f1f1f' }}>{label}</Text>
            </Pressable>
          ))}
        </View>
        <ErrorText>{note}</ErrorText>
        <ErrorText>{pool.error}</ErrorText>
        {busy ? <View style={{ paddingVertical: 32 }}><ActivityIndicator color={colors.orangeInk} /></View>
          : view === 'scholarships' ? <ScholarshipsForYou list={aids} me={who} fields={fields} countries={picked} masters={masters} />
          : pool.error ? null
          : rows.length === 0 ? <Text style={styles.body}>{study ? 'No programs match that search. Try a broader word.' : `No international ${masters ? 'masters' : 'bachelors'} programs found yet.`}</Text>
          : (
            <>
              {rows.slice(0, shown).map((row) => <ProgramCard key={row.p.id} row={row} onPress={() => openCheck({ row, masters })} />)}
              {rows.length > shown && <Button variant="outline" label={`Show ${Math.min(PAGE, rows.length - shown)} more`} onPress={() => setShown((n) => n + PAGE)} />}
            </>
          )}
        <Text style={styles.hint}>This is guidance, not a promise of admission. Always confirm with the school.</Text>
      </View>
    </Screen>
  )
}
