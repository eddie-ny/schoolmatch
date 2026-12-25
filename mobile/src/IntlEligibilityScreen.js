import { useContext, useEffect, useMemo, useState } from 'react'
import { Pressable, Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { useAuth } from './AuthContext'
import EligibilityScreen from './EligibilityScreen'
import { Answer, Check, Empty, Funding, Gate, Head, Heart, ListCard, Tag, place } from './cards'
import { ElectiveSheet, GradeRow } from './grades'
import { forLevel, useScholarships } from './ScholarshipContext'
import { matchScholarship } from './lib/scholarshipMatch'
import * as api from './lib/api'
import { getAccess } from './lib/access'
import { DEGREE_CLASSES, GRADES, colors } from './lib/constants'
import { fundingRank } from './lib/scholarshipSections'
import { subjectCheck, subjectList } from './lib/subjectNeeds'
import { averageMet, averageText } from './lib/wassceAverage'
import { useDebounced } from './SchoolParts'
import { BackLink, Button, Card, Chip, ErrorText, Field, Fold, H2, Input, Item, Rows, Screen, Seg, SelectField, Sheet, ShellActions, Spinner, Steps, Title, styles, useScope, useTabBack } from './ui'

// Your chances, in Ghana or abroad (the switch in the header). Ghana is EligibilityScreen; abroad is below.
export default function EligibilityTab({ initialProgram = '', initialSat = '' }) {
  const { scope } = useScope()
  return scope === 'local' ? <EligibilityScreen initialProgram={initialProgram} /> : <IntlEligibility initialSat={initialSat} initialStudy={initialProgram} />
}

// ---------- International. Same rules as the website's src/pages/InternationalEligibility.jsx ----------
// Bachelors: WASSCE grades, SAT and English proof, checked against each program's published rules. Masters: first degree class and GPA.
// A rule we do not have is left out (Rosan, 22 Dec), with the school's own words where we have them, never guessed.
const rank = (c) => DEGREE_CLASSES.indexOf(c)
const gradeOk = (have, need) => GRADES.indexOf(have) !== -1 && GRADES.indexOf(need) !== -1 && GRADES.indexOf(have) <= GRADES.indexOf(need)
const CORE = ['English Language', 'Mathematics', 'Integrated Science or Social Studies'] // the first three of the six grades; the last three are electives
const TESTS = [
  { value: 'none', label: 'No English test yet' },
  { value: 'ielts', label: 'IELTS (0 to 9)' },
  { value: 'toefl', label: 'TOEFL iBT (0 to 120)' },
  { value: 'duolingo', label: 'Duolingo (10 to 160)' },
]
const MAX_COUNTRIES = 5

function bachelorsChecks(p, me) {
  const checks = []
  const counts = p.wassceCounts || []
  const needs = [p.minWassceGrade && `${p.minWassceGrade} or better in all six`, ...counts.map(([g, n]) => `at least ${n} at ${g}${g === 'A1' ? '' : ' or better'}`), p.wassceAverage && averageText(p.wassceAverage)].filter(Boolean).join(', and ')
  if (p.wassceAlone === false) checks.push({ k: 'WASSCE', state: 'fail', more: true, ask: true, text: 'Not enough on its own. You need a foundation year or another qualification first.' })
  else if (!needs) checks.push({ k: 'WASSCE', state: 'unknown', missing: true })
  // UK: a grade without a confirmed "WASSCE alone is enough" may be only for English or a foundation year, so it is never shown as met (also in step332).
  else if (p.schoolCountry === 'United Kingdom' && p.wassceAlone == null) checks.push({ k: 'WASSCE', state: 'unknown', ask: true, text: `${p.minWassceGrade} or better is listed. The school may ask for more.` })
  else if (me.grades.some((g) => !g)) checks.push({ k: 'WASSCE', state: 'unknown', text: `Needs ${needs}. Enter all six grades.` })
  else if ((!p.minWassceGrade || me.grades.every((g) => gradeOk(g, p.minWassceGrade))) && counts.every(([need, n]) => me.grades.filter((g) => gradeOk(g, need)).length >= n) && (!p.wassceAverage || averageMet(p.wassceAverage, me.grades))) checks.push({ k: 'WASSCE', state: 'pass', proved: true, text: `You have ${needs}` })
  else checks.push({ k: 'WASSCE', state: 'fail', text: `Needs ${needs}. ${p.wassceAverage ? 'Your grades are lower.' : 'Some of your grades are lower.'}` })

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
  checks.push({ ...subjectCheck(p.subjectNeeds, me.subjects), list: subjectList(p.subjectNeeds, me.subjects) })
  return checks
}

// Best chance first: no rule failed and at least one met, then only a test still to take, then what we cannot check, then a rule not met.
// A test the student has not taken yet (todo) is not a failed rule.
// The database picks the list with the same rules (intl_eligibility, step334). Change both together.
// kind picks the colour and icon: good, todo (a test to take), or info.
function summarise(checks, p) {
  const fails = checks.filter((c) => c.state === 'fail')
  const passes = checks.filter((c) => c.state === 'pass')
  const met = { met: passes.length, proved: passes.filter((c) => c.proved).length, todo: Number(fails.length > 0) }
  const hard = fails.find((c) => !c.todo)
  if (hard) return { text: fails.some((c) => c.more) ? 'Needs more than WASSCE' : { WASSCE: 'Needs higher grades', SAT: 'SAT below the usual', English: 'Needs a higher English score', Subjects: hard.short }[hard.k], kind: 'info', order: 5, ...met }
  if (fails.length) return { text: fails.length > 1 ? 'Needs SAT and English tests' : fails[0].k === 'SAT' ? 'Needs the SAT' : 'Needs an English test', kind: 'todo', order: passes.length ? 0 : 1, ...met }
  if (checks.every((c) => c.missing)) return p.schoolUg || p.schoolEnglish ? { text: 'See what the school says', kind: 'info', order: 3, ...met } : { text: 'Check with the school', kind: 'info', order: 4, ...met }
  if (!passes.length) return { text: p.schoolUg && checks.some((c) => c.ask) ? 'See what the school says' : 'Not checked yet', kind: 'info', order: 2, ...met }
  if (checks.some((c) => c.state === 'unknown' && !c.ok)) return { text: 'Meets the rules we have', kind: 'good', order: 0, ...met }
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

// Results saved in the Ghana check fill the six boxes, so the student enters them once. The best three electives are used.
function fromSaved(r) {
  const out = ['', '', '', '', '', '']
  const names = ['', '', '']
  if (!r?.grades) return { grades: out, names, more: [] }
  const g = r.grades
  out[0] = g['English Language'] || ''
  out[1] = g['Core Mathematics'] || ''
  out[2] = g['Integrated Science'] || g['Social Studies'] || ''
  const best = (r.electives || []).filter((n) => GRADES.includes(g[n])).sort((a, b) => GRADES.indexOf(g[a]) - GRADES.indexOf(g[b]))
  best.slice(0, 3).forEach((n, i) => { out[3 + i] = g[n]; names[i] = n })
  // A fourth elective can still be the subject a course needs.
  return { grades: out, names, more: best.slice(3) }
}

const PAGE = 10
const where = (p) => place(p.schoolName, p.schoolCountry)

const ProgramCard = ({ row: { p, lab, aid }, onPress }) => (
  <ListCard name={p.name} sub={where(p)} logoName={p.schoolName} logo={p.schoolLogo} left={<Answer kind={lab.kind} text={lab.text} />}
    right={aid.length > 0 && <Tag text={aid[0].fundingType === 'Full' ? 'Full scholarship' : 'Scholarship'} />} heart={<Heart id={p.id} name={p.name} />} onPress={onPress} />
)

// The Subjects line says yes or no. A tap on it, or on its i, shows the subjects.
const SUBJECT_TEXT = { pass: 'You have the subjects', fail: 'Tap to see what it needs', unknown: 'Tap to see them' }
function SubjectLine({ check: c }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Pressable onPress={() => setOpen(true)} accessibilityRole="button" accessibilityLabel="Subjects this course needs" hitSlop={8} style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', gap: 10 }, pressed && styles.pressed]}>
        <View style={{ flex: 1 }}><Check kind={KIND(c)} title={c.label || c.k} text={SUBJECT_TEXT[c.state]} /></View>
        <Ionicons name="information-circle-outline" size={26} color={colors.greenInk} />
      </Pressable>
      <Sheet open={open} title="Subjects for this course" onClose={() => setOpen(false)}>
        <Card style={{ gap: 16 }}>{c.list.map((g) => <Check key={g.text} kind={g.have ? 'good' : g.have === false ? 'fail' : 'info'} title={g.text} />)}</Card>
        {c.state === 'unknown' && <Text style={styles.small}>Add your electives to see which ones you have.</Text>}
      </Sheet>
    </>
  )
}
const KIND = (c) => (c.state === 'pass' ? 'good' : c.todo ? 'todo' : c.state === 'fail' ? 'fail' : c.ok ? 'good' : 'info')

// One programme, opened from the list: the student's check, the scholarships there, and the school's own words behind a tap.
export function EligibilityDetail({ row, masters, onBack, onOpenProgram }) {
  const { openScholarship } = useContext(ShellActions)
  const { p, checks, lab, aid } = row
  const says = schoolSays(p, masters)
  const known = checks.filter((c) => !c.missing)
  const lines = checks.filter((c) => !c.missing || c.note)
  const [all, setAll] = useState(false)
  return (
    <Screen footer={<><Heart big id={p.id} name={p.name} /><Button label="View programme" onPress={() => onOpenProgram({ id: p.id })} style={{ flex: 1 }} /></>}>
      <BackLink label="Your matches" onPress={onBack} />
      <Head name={p.name} sub={where(p)} logoName={p.schoolName} logo={p.schoolLogo} />
      <Card style={{ paddingVertical: 18, gap: 16 }}>
        <H2>Your check</H2>
        {known.length === 0 && <Answer kind={lab.kind} text={lab.text} />}
        {lines.map((c) => (c.list?.length ? <SubjectLine key={c.k} check={c} /> : <Check key={c.k} kind={KIND(c)} title={c.label || c.k} text={c.text} />))}
      </Card>
      {aid.length > 0 && (
        <>
          <H2>Scholarships here</H2>
          <Rows>{aid.slice(0, all ? undefined : 3).map((s) => <Item key={s.id} title={s.name} sub={s.fundingType === 'Full' ? 'Fully funded' : s.fundingType === 'Partial' ? 'Part funded' : ''} onPress={() => openScholarship({ id: s.id })} />)}</Rows>
          {!all && aid.length > 3 && <Button variant="plain" label={`Show all ${aid.length}`} onPress={() => setAll(true)} />}
        </>
      )}
      {says.length > 0 && (
        <Fold title="What the school says" open={known.length === 0}>
          <Card>{says.map(([k, text]) => <View key={k} style={{ gap: 2 }}><Text style={styles.label}>{k}</Text><Text style={styles.body}>{text}</Text></View>)}</Card>
        </Fold>
      )}
    </Screen>
  )
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const closes = (d) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(d || ''); return m ? `Closes ${Number(m[3])} ${MONTHS[m[2] - 1]} ${m[1]}` : '' }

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
  if (!rows.length) return <Empty icon="school-outline" title="No scholarships found" text="None that are open match your answers yet." />
  return (
    <>
      {rows.slice(0, shown).map(({ s, m }) => (
        <ListCard key={s.id} name={s.name} sub={[place(s.funder, s.country), closes(s.deadline)].filter(Boolean).join('. ')} logoName={s.funder || s.name} logo={logos[s.id]}
          left={<Answer kind={m.state === 'meets' ? 'good' : 'info'} text={m.state === 'meets' ? 'You fit' : 'Check the details'} />} right={<Funding type={s.fundingType} />} onPress={() => openScholarship({ id: s.id })} />
      ))}
      {rows.length > shown && <Button variant="outline" label={`Show ${Math.min(PAGE, rows.length - shown)} more`} onPress={() => setShown((n) => n + PAGE)} />}
    </>
  )
}

function IntlEligibility({ initialSat = '', initialStudy = '' }) {
  const { openPage, openCheck } = useContext(ShellActions)
  const { user } = useAuth()
  const full = getAccess(user).level === 'full'
  const [level, setLevel] = useState('Undergraduate')
  const masters = level === 'Masters'
  const [study, setStudy] = useState(initialStudy)
  const dStudy = useDebounced(study)
  const [countries, setCountries] = useState([])
  const [picked, setPicked] = useState([])
  const [grades, setGrades] = useState(['', '', '', '', '', ''])
  const [electives, setElectives] = useState(['', '', '']) // names, checked against the subjects a course needs
  const [moreNames, setMoreNames] = useState([]) // a saved fourth elective, dropped once a name is changed here
  const subjects = useMemo(() => [...electives, ...moreNames].filter(Boolean), [electives, moreNames])
  const [picking, setPicking] = useState(-1) // which elective is being chosen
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
  const [step, setStep] = useState(1)
  const [shown, setShown] = useState(PAGE)
  const [aids, setAids] = useState(null) // scholarships with their rules; null while loading

  useEffect(() => { let live = true; api.listCountries('intl').then((r) => live && setCountries(r)); return () => { live = false } }, [])
  // Saved WASSCE results and SAT fill the form once.
  useEffect(() => {
    let live = true
    api.getMyResults(user.id).then((r) => {
      if (!live || !r) return
      const saved = fromSaved(r)
      setGrades(saved.grades)
      setElectives(saved.names)
      setMoreNames(saved.more)
      if (r.sat && !initialSat) setSat(String(r.sat))
    }).catch(() => {})
    return () => { live = false }
  }, [user.id])

  const satNum = sat === '' ? 0 : Number(sat)
  const satBad = sat !== '' && (!Number.isFinite(satNum) || satNum < 400 || satNum > 1600)
  const ready = full && !editing && go && (masters ? !!cls : !satBad)
  useTabBack('eligibility', ready ? () => { setEditing(true); setStep(2) } : step > 1 ? () => setStep(1) : null)
  const pickedKey = picked.join('|')
  // The database ranks every matching program against the answers and sends the best 120. A changed answer asks again after a short pause.
  const answers = useDebounced(JSON.stringify(masters ? { cls, gpa } : { grades, subjects, sat: satNum, test, score }))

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
    const me = { grades, subjects, sat: satNum, test, score }
    return pool.items
      .filter((p) => masters === (p.level === 'Masters'))
      .map((p) => (masters ? { p, lab: mastersLabel(p, cls, gpa), checks: mastersChecks(p, cls, gpa) } : (() => { const checks = bachelorsChecks(p, me); return { p, lab: summarise(checks, p), checks } })()))
      // Best chance first, then the most requirements met, then no test left to take, then schools with a scholarship. Ties keep the order the database gave.
      .map((r) => { const aid = aidFor(r.p); return { ...r, aid, aidRank: aid.length ? fundingRank(aid[0].fundingType) : 9 } })
      .sort((a, b) => a.lab.order - b.lab.order || (b.lab.met || 0) - (a.lab.met || 0) || (a.lab.todo || 0) - (b.lab.todo || 0) || (b.lab.proved || 0) - (a.lab.proved || 0) || a.aidRank - b.aidRank)
  }, [pool.items, masters, cls, gpa, grades, subjects, satNum, test, score, ready, aids, who])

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

  if (!full) return <Screen key="locked"><Title title="Your chances abroad" /><Gate text="Checking your chances abroad needs full access." /></Screen>
  if (!ready && step === 1) {
    return (
      <Screen key="one" gap={16}>
        <Steps at={1} />
        <Title title="Your results" sub={masters ? '' : 'Tap a grade to change it.'} />
        <Seg value={level} onChange={(v) => { setLevel(v); setGo(false) }} options={[['Undergraduate', "Bachelor's"], ['Masters', 'Masters']]} />
        {masters ? (
          <>
            <Field label="Your first degree class"><SelectField title="Degree class" placeholder="Choose one" value={cls} onChange={setCls} options={DEGREE_CLASSES.map((c) => ({ value: c, label: c }))} /></Field>
            <Field label="GPA out of 4.0 (optional)" hint="Some schools state a minimum."><Input keyboardType="decimal-pad" placeholder="For example 3.4" value={gpa} onChangeText={(v) => setGpa(v.replace(/[^0-9.]/g, '').slice(0, 4))} /></Field>
          </>
        ) : (
          <>
            <H2>Core subjects</H2>
            <Rows>{CORE.map((s, i) => <GradeRow key={s} subject={s} grade={grades[i]} onChange={setGrade(i)} />)}</Rows>
            <H2>Your best three electives</H2>
            <Rows>{electives.map((s, i) => <GradeRow key={i} subject={s} placeholder={`Elective ${i + 1}`} grade={grades[3 + i]} onChange={setGrade(3 + i)} onSubject={() => setPicking(i)} />)}</Rows>
            <ElectiveSheet at={picking} electives={electives} onPick={(at, name) => { setMoreNames([]); setElectives((cur) => cur.map((x, j) => (j === at ? name : x))) }} onClose={() => setPicking(-1)} />
            <H2>Tests, if you have taken them</H2>
            <Field label="SAT score"><Input keyboardType="number-pad" placeholder="400 to 1600" value={sat} onChangeText={(v) => setSat(v.replace(/[^0-9]/g, '').slice(0, 4))} /></Field>
            {satBad && <ErrorText>Enter a score from 400 to 1600, or leave it empty.</ErrorText>}
            {!sat && <Pressable onPress={() => openPage('sat')} accessibilityRole="button" hitSlop={10}><Text style={styles.link}>Try a short SAT practice test</Text></Pressable>}
            <Field label="English test"><SelectField title="English test" placeholder="No English test yet" value={test} onChange={setTest} options={TESTS} /></Field>
            {test !== 'none' && <Field label="Your score"><Input keyboardType="decimal-pad" value={score} onChangeText={(v) => setScore(v.replace(/[^0-9.]/g, '').slice(0, 5))} /></Field>}
          </>
        )}
        <Button label="Next" disabled={masters ? !cls : satBad} onPress={() => setStep(2)} />
      </Screen>
    )
  }
  if (!ready) {
    const toggle = (c) => setPicked((p) => (p.includes(c) ? p.filter((x) => x !== c) : p.length < MAX_COUNTRIES ? [...p, c] : p))
    return (
      <Screen key="two" gap={16} footer={<Button label="See my chances" onPress={check} style={{ flex: 1 }} />}>
        <BackLink label="Your results" onPress={() => setStep(1)} />
        <Steps at={2} />
        <Title title="What do you want to study?" />
        <Input placeholder="For example nursing or law" value={study} onChangeText={setStudy} autoCorrect={false} returnKeyType="done" accessibilityLabel="What do you want to study?" />
        <H2>Where?</H2>
        <Text style={styles.small}>{picked.length ? `${picked.length} of ${MAX_COUNTRIES} chosen` : `Any country, or pick up to ${MAX_COUNTRIES}.`}</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 9 }}>{[...countries].sort((a, b) => Number(b.n || 0) - Number(a.n || 0)).map((c) => <Chip key={c.country} label={c.country} on={picked.includes(c.country)} icon={picked.includes(c.country) ? 'close' : undefined} onPress={() => toggle(c.country)} />)}</View>
      </Screen>
    )
  }
  const busy = pool.busy || !aids
  return (
    <Screen key="matches" gap={16}>
      <Title title="Your matches" />
      <Pressable onPress={() => { setEditing(true); setStep(1) }} accessibilityRole="button" accessibilityLabel="Edit your answers" style={[styles.card, { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14 }]}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={{ fontSize: 17, lineHeight: 22, fontWeight: '700', color: colors.ink }} numberOfLines={1}>{study.trim().replace(/^./, (c) => c.toUpperCase()) || 'Any course'}</Text>
          <Text style={styles.small}>{masters ? 'Masters' : "Bachelor's"} in {picked.length ? picked.join(', ') : 'any country'}</Text>
        </View>
        <Text style={styles.link}>Edit</Text>
      </Pressable>
      <Seg value={view} onChange={setView} options={[['schools', 'Schools'], ['scholarships', 'Scholarships']]} />
      <ErrorText>{note}</ErrorText>
      <ErrorText>{pool.error}</ErrorText>
      <View style={{ gap: 12 }}>
        {busy ? <Spinner />
          : view === 'scholarships' ? <ScholarshipsForYou list={aids} me={who} fields={fields} countries={picked} masters={masters} />
          : pool.error ? null
          : rows.length === 0 ? <Empty icon="search-outline" title="No programmes found" text={study ? 'Try a broader word.' : ''} />
          : (
            <>
              {rows.slice(0, shown).map((row) => <ProgramCard key={row.p.id} row={row} onPress={() => openCheck({ row, masters })} />)}
              {rows.length > shown && <Button variant="outline" label={`Show ${Math.min(PAGE, rows.length - shown)} more`} onPress={() => setShown((n) => n + PAGE)} />}
            </>
          )}
      </View>
      <Text style={styles.small}>This is guidance, not a promise of admission. Check the subjects each course needs, and confirm with the school.</Text>
    </Screen>
  )
}
