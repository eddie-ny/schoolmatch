import ScholarshipsForYou from '../components/ScholarshipsForYou'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { useCatalog } from '../hooks/useCatalog'
import { useSaved } from '../hooks/useSaved'
import { Link, useSearchParams } from 'react-router-dom'
import { PageTitle, Segmented, Spinner, RequireAuth } from '../components/ui'
import { HeartButton, Monogram } from '../components/Cards'
import { Answer, Icon, MatchCard, MatchGrid, PAGE, SOFT, ShowMore, TEXT, Tag, place } from '../components/MatchCard'
import { DEGREE_CLASSES, GRADES, ELECTIVE_SUBJECTS } from '../lib/constants'
import { useDebounced, useCountries } from '../components/Browse'
import { eligiblePrograms } from '../lib/api'
import { forLevel, useSchoolScholarships } from '../hooks/useSchoolScholarships'
import { fundingRank } from '../lib/scholarshipSections'
import { matchScholarship } from '../lib/scholarshipMatch'
import { subjectCheck } from '../lib/subjectNeeds'
import { averageMet, averageText } from '../lib/wassceAverage'

// Eligibility for the International path.
// Bachelors: WASSCE grades, SAT score and English proof, checked against each school's published rules.
// Masters: first degree class.
// Only things that can be checked from results are asked. A rule we do not have is left out (Rosan, 22 Dec), with the school's own words where we have them, never guessed.
const rank = (c) => DEGREE_CLASSES.indexOf(c)
const gradeOk = (have, need) => GRADES.indexOf(have) !== -1 && GRADES.indexOf(need) !== -1 && GRADES.indexOf(have) <= GRADES.indexOf(need)

const SUBJECTS = ['English Language', 'Mathematics', 'Integrated Science or Social Studies', 'Best elective', 'Second elective', 'Third elective']
const TESTS = [
  { id: 'none', label: 'No English test yet' },
  { id: 'ielts', label: 'IELTS (0 to 9)' },
  { id: 'toefl', label: 'TOEFL iBT (0 to 120)' },
  { id: 'duolingo', label: 'Duolingo (10 to 160)' },
]

// One line per rule: pass, fail or unknown. Unknown means we do not have the rule (missing), or we need an answer from you.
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
    else if (Number(me.score) >= need[me.test]) checks.push({ k: 'English', state: 'pass', proved: true, text: `Your ${TESTS.find((t) => t.id === me.test).label.split(' ')[0]} score meets the minimum of ${need[me.test]}` })
    else checks.push({ k: 'English', state: 'fail', text: `Your score is below the minimum of ${need[me.test]}` })
  }
  // Outside this list a missing rule is left out, but a course can still need set electives, so this line always shows (Rosan, 22 Dec).
  checks.push(subjectCheck(p.subjectNeeds, me.subjects))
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

// Grades saved from Local eligibility fill the six boxes, so the student enters them once.
// Science takes Integrated Science, or Social Studies if that is what they sat. Electives are the three best.
function gradesFromSaved(r) {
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

// One programme, opened from the list: the student's check, the scholarships there, and the school's own words behind a click.
function MatchDetail({ row, school, masters, saved, onClose }) {
  const ref = useRef(null)
  useEffect(() => { ref.current.showModal() }, [])
  const { p, checks, lab, aid } = row
  const says = schoolSays(p, masters)
  const known = checks.filter((c) => !c.missing)
  const lines = checks.filter((c) => !c.missing || c.note)
  const [all, setAll] = useState(false)
  const box = 'rounded-2xl bg-white p-4 shadow-[0_1px_3px_rgba(60,50,10,0.12)]'
  return (
    <dialog ref={ref} onClose={onClose} onClick={(e) => e.target === ref.current && ref.current.close()} aria-label={p.name}
      className="m-auto w-[min(32rem,calc(100%-2rem))] max-h-[90vh] overflow-y-auto rounded-3xl bg-page p-0 text-ink backdrop:bg-black/40">
      <div className="p-5 space-y-4">
        <div className="flex gap-3">
          <Monogram name={p.schoolName} logo={school?.logoUrl} />
          <div className="min-w-0 flex-1">
            <h2 className="text-xl font-bold leading-snug break-words">{p.name}</h2>
            <p className="text-sm text-neutral-600 mt-0.5">{place(p.schoolName, school?.country || p.schoolCountry)}</p>
          </div>
          <button type="button" onClick={() => ref.current.close()} aria-label="Close" className="shrink-0 w-11 h-11 -mr-2 -mt-2 inline-flex items-center justify-center rounded-full hover:bg-neutral-100"><Icon kind="fail" size={22} /></button>
        </div>
        <section className={`${box} space-y-4`}>
          <h3 className="font-bold">Your check</h3>
          {known.length === 0 && <Answer kind={lab.kind} text={lab.text} />}
          {lines.map((c) => {
            const kind = c.state === 'pass' ? 'good' : c.todo ? 'todo' : c.state === 'fail' ? 'fail' : c.ok ? 'good' : 'info'
            return (
              <div key={c.k} className="flex items-center gap-3">
                <span className={`shrink-0 w-9 h-9 rounded-full flex items-center justify-center ${SOFT[kind]} ${TEXT[kind]}`}><Icon kind={kind} size={20} /></span>
                <div><p className="font-semibold leading-snug">{c.label || c.k}</p><p className="text-sm text-neutral-600">{c.text}</p></div>
              </div>
            )
          })}
        </section>
        {aid.length > 0 && (
          <section className={box}>
            <h3 className="font-bold mb-1">Scholarships here</h3>
            <ul className="divide-y divide-neutral-200">
              {aid.slice(0, all ? undefined : 3).map((s) => (
                <li key={s.id}><Link to={`/international/scholarships/${s.id}`} target="_blank" rel="noreferrer" className="flex items-center gap-3 py-3 text-sm hover:underline"><span className="flex-1">{s.name}</span>{s.fundingType !== 'Not stated' && <span className="text-neutral-600">{s.fundingType}</span>}<span aria-hidden="true">&rsaquo;</span></Link></li>
              ))}
            </ul>
            {!all && aid.length > 3 && <button type="button" onClick={() => setAll(true)} className="min-h-11 text-sm font-semibold text-brand-orange-ink hover:underline">Show all {aid.length}</button>}
          </section>
        )}
        {says.length > 0 && (
          <details className={box} open={known.length === 0}>
            <summary className="cursor-pointer font-semibold">What the school says</summary>
            {says.map(([k, text]) => <p key={k} className="mt-3 text-sm break-words"><b className="block">{k}</b>{text}</p>)}
          </details>
        )}
        <div className="flex items-center gap-2 pl-2">
          <HeartButton active={saved.isSaved(p)} onClick={() => saved.toggleProgram(p)} label={p.name} />
          <Link to={`/international/programs/${p.id}`} target="_blank" rel="noreferrer" className="btn btn-orange flex-1">View programme</Link>
        </div>
      </div>
    </dialog>
  )
}

function InternationalEligibilityInner() {
  const [params] = useSearchParams()
  const { user, access, saveSat } = useAuth()
  const { intl, loading } = useCatalog()
  const saved = useSaved()
  const [level, setLevel] = useState(params.get('level') === 'Masters' ? 'Masters' : 'Undergraduate')
  const [sat, setSat] = useState(() => {
    let v = params.get('sat') || (user?.results?.sat ? String(user.results.sat) : '')
    if (!v) { try { v = sessionStorage.getItem('satScore') } catch { /* ignore */ } }
    return v && /^\d{3,4}$/.test(v) ? v : ''
  })
  const [cls, setCls] = useState('')
  const [gpa, setGpa] = useState('')
  const [savedResults] = useState(() => gradesFromSaved(user?.results))
  const [grades, setGrades] = useState(savedResults.grades)
  // The names are checked against the subjects a course needs. moreNames: a saved fourth elective, dropped once a name is changed here.
  const [electiveNames, setElectiveNames] = useState(savedResults.names)
  const [moreNames, setMoreNames] = useState(savedResults.more)
  const subjects = useMemo(() => [...electiveNames, ...moreNames].map((x) => x.trim()).filter(Boolean), [electiveNames, moreNames])
  const [note, setNote] = useState('')
  const [test, setTest] = useState('none')
  const [score, setScore] = useState('')
  const [go, setGo] = useState(false)
  const [view, setView] = useState('schools')
  const [editing, setEditing] = useState(false)
  const [shown, setShown] = useState(PAGE)
  const [openRow, setOpenRow] = useState(null)
  const [study, setStudy] = useState(params.get('program') || '')
  const dStudy = useDebounced(study)
  const [pool, setPool] = useState({ items: [], total: 0, busy: true })
  // The student can choose up to 5 countries. None chosen means every country.
  const MAX_COUNTRIES = 5
  const [picked, setPicked] = useState([])
  const countryList = useCountries('international')
  const pickedKey = picked.join('|')
  const full = access.level === 'full'
  const schoolById = useMemo(() => Object.fromEntries(intl.schools.map((s) => [s.id, s])), [intl.schools])
  const { bySchool } = useSchoolScholarships()
  const masters = level === 'Masters'
  const satNum = sat === '' ? 0 : Number(sat)
  const satBad = sat !== '' && (satNum < 400 || satNum > 1600)
  const ready = go && !editing && (masters ? !!cls : !satBad)

  // The database ranks every matching programme against the answers and sends the best 120. A changed answer asks again after a short pause.
  const answers = useDebounced(JSON.stringify(masters ? { cls, gpa } : { grades, subjects, sat: satNum, test, score }))
  useEffect(() => {
    if (!ready) { setPool({ items: [], total: 0, busy: true }); return }
    // Wait for the scholarship list (it comes with the catalogue). Starting earlier fetched everything twice.
    if (loading) return
    let live = true
    setPool((x) => ({ ...x, busy: true }))
    eligiblePrograms({ level: masters ? 'Masters' : 'Undergraduate', q: dStudy, countries: picked, ...JSON.parse(answers) })
      .then(({ items, total }) => { if (live) setPool({ items, total, busy: false }) })
      .catch(() => live && setPool({ items: [], total: 0, busy: false }))
    return () => { live = false }
  }, [ready, loading, masters, dStudy, pickedKey, answers])

  // The course groups of the programmes found for what the student typed. Used for scholarships tied to a course.
  const studyFields = useMemo(() => (study ? [...new Set(pool.items.map((p) => p.field).filter(Boolean))] : []), [study, pool.items])

  useEffect(() => { setShown(PAGE) }, [pool.items, view])
  const who = useMemo(() => ({ gender: user?.profile?.gender || '', sat: satNum || '' }), [user, satNum])

  const rows = useMemo(() => {
    if (!ready) return []
    // Open scholarships at the school that this student and this course can still get, best funding first.
    const aidFor = (p) => forLevel(bySchool[p.schoolId], masters).filter((s) => ['meets', 'unknown'].includes(matchScholarship(s, { ...who, fields: [p.field].filter(Boolean) }).state))
    const me = { grades, subjects, sat: satNum, test, score }
    return pool.items
      .filter((p) => masters === (p.level === 'Masters'))
      .map((p) => {
        if (masters) return { p, lab: mastersLabel(p, cls, gpa), checks: mastersChecks(p, cls, gpa) }
        const checks = bachelorsChecks(p, me)
        return { p, lab: summarise(checks, p), checks }
      })
      // Best chance first, then the most requirements met, then no test left to take, then schools with a scholarship. Ties keep the order the database gave.
      .map((r) => { const aid = aidFor(r.p); return { ...r, aid, aidRank: aid.length ? fundingRank(aid[0].fundingType) : 9 } })
      .sort((a, b) => a.lab.order - b.lab.order || (b.lab.met || 0) - (a.lab.met || 0) || (a.lab.todo || 0) - (b.lab.todo || 0) || (b.lab.proved || 0) - (a.lab.proved || 0) || a.aidRank - b.aidRank)
  }, [pool.items, masters, cls, gpa, grades, subjects, satNum, test, score, ready, bySchool, who])

  const setGrade = (i, v) => setGrades((g) => g.map((x, j) => (j === i ? v : x)))

  const showMatches = () => { setGo(true); setEditing(false); setView('schools'); window.scrollTo(0, 0) }
  if (!ready) return (
    <div>
      <PageTitle title="International eligibility" sub="Bachelors use your WASSCE grades, SAT score and English proof. Masters use your first degree class." />
      <div className="card space-y-4 mb-6">
        <Segmented value={level} onChange={(v) => { setLevel(v); setGo(false) }} options={[{ value: 'Undergraduate', label: 'Bachelors' }, { value: 'Masters', label: 'Masters' }]} />
        <label className="block">
          <span className="block text-sm font-semibold mb-1">What do you want to study?</span>
          <input className="input" placeholder="For example nursing, computer science, law" value={study} onChange={(e) => setStudy(e.target.value)} />
        </label>
        <div>
          <span className="block text-sm font-semibold mb-1">Countries you want (up to {MAX_COUNTRIES})</span>
          <div className="flex flex-wrap items-center gap-2">
            {picked.map((c) => (
              <button key={c} type="button" className="rounded-full border-2 border-brand-orange bg-brand-orange-soft px-3 py-1 text-sm font-semibold" onClick={() => setPicked((p) => p.filter((x) => x !== c))} aria-label={`Remove ${c}`}>{c} ✕</button>
            ))}
            {picked.length < MAX_COUNTRIES && (
              <select className="input !w-auto" value="" onChange={(e) => e.target.value && setPicked((p) => [...p, e.target.value])} aria-label="Add a country">
                <option value="">{picked.length ? 'Add another country' : 'Any country. Choose to narrow.'}</option>
                {countryList.filter((c) => !picked.includes(c.country)).map((c) => <option key={c.country} value={c.country}>{c.country}</option>)}
              </select>
            )}
          </div>
        </div>
        {masters ? (
          <div className="grid sm:grid-cols-2 gap-3">
            <label className="block">
              <span className="block text-sm font-semibold mb-1">Your first degree class</span>
              <select className="input" value={cls} onChange={(e) => setCls(e.target.value)}>
                <option value="">Choose one</option>
                {DEGREE_CLASSES.map((c) => <option key={c}>{c}</option>)}
              </select>
            </label>
            <label className="block">
              <span className="block text-sm font-semibold mb-1">Your GPA out of 4.0 (optional)</span>
              <input className="input" inputMode="decimal" placeholder="For example 3.4" value={gpa} onChange={(e) => setGpa(e.target.value.replace(/[^0-9.]/g, '').slice(0, 4))} />
              <span className="block text-xs text-neutral-600 mt-1">Some schools state a minimum GPA. Leave it blank if you do not know it.</span>
            </label>
            <div className="sm:col-span-2">
              <button type="button" className="btn btn-orange" disabled={!cls} onClick={showMatches}>Check my eligibility</button>
              {!cls && <p className="text-xs text-neutral-600 mt-1">Choose your degree class first.</p>}
            </div>
          </div>
        ) : (
          <>
            <div>
              <p className="text-sm font-semibold mb-2">Your WASSCE grades</p>
              <div className="grid sm:grid-cols-3 gap-3">
                {SUBJECTS.map((s, i) => (
                  <label key={s} className="block">
                    <span className="block text-xs text-neutral-600 mb-1">{s}</span>
                    <select className="input" value={grades[i]} onChange={(e) => setGrade(i, e.target.value)}>
                      <option value="">Grade</option>
                      {GRADES.map((g) => <option key={g}>{g}</option>)}
                    </select>
                    {i >= 3 && (
                      <input className="input mt-2" list="elective-names" maxLength={60} placeholder="Which subject?" aria-label={`${s} subject`} value={electiveNames[i - 3]} onChange={(e) => { setMoreNames([]); setElectiveNames((n) => n.map((x, j) => (j === i - 3 ? e.target.value : x))) }} />
                    )}
                  </label>
                ))}
              </div>
              <datalist id="elective-names">{[...ELECTIVE_SUBJECTS, 'Music', 'General Knowledge in Art', 'Christian Religious Studies', 'Islamic Religious Studies', 'Food and Nutrition'].map((x) => <option key={x} value={x} />)}</datalist>
              <p className="text-xs text-neutral-600 mt-1">Many courses need certain electives, so add the names of your 3 best.{user?.results?.grades && Object.keys(user.results.grades).length > 0 ? ' Filled in from the results you saved in Local eligibility. Change them here if needed.' : ''}</p>
            </div>
            <label className="block">
              <span className="block text-sm font-semibold mb-1">Your SAT score (400 to 1600), if you have one</span>
              <input className="input" type="number" inputMode="numeric" min="400" max="1600" step="10" placeholder="For example 1200" value={sat} onChange={(e) => setSat(e.target.value)} />
              {satBad && <span className="block text-xs text-red-700 mt-1">Enter a score from 400 to 1600, or leave it empty.</span>}
              <span className="block text-xs text-neutral-600 mt-1">No score yet? Take the short practice test first. It gives a practice score, not an official one.</span>
            </label>
            <div className="grid sm:grid-cols-2 gap-3">
              <label className="block">
                <span className="block text-sm font-semibold mb-1">English test you have taken</span>
                <select className="input" value={test} onChange={(e) => setTest(e.target.value)}>
                  {TESTS.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
                </select>
              </label>
              {test !== 'none' && (
                <label className="block">
                  <span className="block text-sm font-semibold mb-1">Your score</span>
                  <input className="input" type="number" step="0.5" inputMode="decimal" value={score} onChange={(e) => setScore(e.target.value)} />
                </label>
              )}
            </div>
            <button className="btn btn-orange" disabled={satBad} onClick={async () => {
              showMatches()
              setNote('')
              if (sat !== '' && !satBad && String(user?.results?.sat ?? '') !== sat) {
                try { await saveSat(sat) } catch (e) { setNote(`Your SAT score was used but could not be saved: ${e.message}`) }
              }
            }}>Check my eligibility</button>
          </>
        )}
      </div>
    </div>
  )

  const busy = loading || pool.busy
  return (
    <div>
      <h1 className="font-heading text-2xl md:text-3xl font-bold mb-4">Your matches</h1>
      <div className="flex flex-wrap items-center gap-3 mb-5">
        <button type="button" onClick={() => { setEditing(true); window.scrollTo(0, 0) }} aria-label="Edit your answers" className="flex-[1_1_18rem] flex items-center gap-3 rounded-2xl border border-neutral-200 bg-white px-4 py-3 text-left hover:border-brand-orange transition-colors">
          <span className="min-w-0 flex-1"><span className="block font-bold truncate">{study.trim() || 'Any course'}</span><span className="block text-sm text-neutral-600">{masters ? 'Masters' : 'Bachelors'} in {picked.length ? picked.join(', ') : 'any country'}</span></span>
          <span className="text-sm font-semibold text-brand-orange-ink">Edit</span>
        </button>
        {full && (
          <div className="flex-[1_1_18rem] sm:max-w-sm flex rounded-2xl bg-[#f1efe2] p-1">
            {[['schools', 'Schools'], ['scholarships', 'Scholarships']].map(([k, label]) => (
              <button key={k} type="button" aria-pressed={view === k} onClick={() => setView(k)} className={`flex-1 min-h-11 rounded-xl text-sm font-semibold text-neutral-900 ${view === k ? 'bg-brand-green' : ''}`}>{label}</button>
            ))}
          </div>
        )}
      </div>
      {note && <p role="alert" className="text-sm text-red-700 mb-3">{note}</p>}
      {busy ? <Spinner /> : view === 'scholarships' && full ? (
        <ScholarshipsForYou me={who} fields={studyFields} countries={picked} masters={masters} scope="international" />
      ) : rows.length === 0 ? (
        <p className="text-neutral-700">{study ? 'No programs match that search. Try a broader word.' : `We are adding international ${masters ? 'masters' : 'bachelors'} programs. Check back soon.`}</p>
      ) : (
        <>
          <MatchGrid>
            {rows.slice(0, shown).map((row) => {
              const { p, lab, aid } = row
              return (
                <MatchCard key={p.id} logoName={p.schoolName} logo={schoolById[p.schoolId]?.logoUrl} sub={place(p.schoolName, schoolById[p.schoolId]?.country || p.schoolCountry)}
                  title={<button type="button" onClick={() => setOpenRow(row)} className="text-left font-bold after:absolute after:inset-0">{p.name}</button>}
                  corner={<HeartButton active={saved.isSaved(p)} onClick={() => saved.toggleProgram(p)} label={p.name} />}
                  answer={<Answer kind={lab.kind} text={lab.text} />}
                  tag={aid.length > 0 && <Tag text={aid[0].fundingType === 'Full' ? 'Full scholarship' : 'Scholarship'} />} />
              )
            })}
          </MatchGrid>
          <ShowMore left={rows.length - shown} onClick={() => setShown((n) => n + PAGE)} />
        </>
      )}
      <p className="text-sm text-neutral-600 mt-6">This is guidance, not a promise of admission. Check the subjects each course needs, and confirm with the school.</p>
      {openRow && <MatchDetail key={openRow.p.id} row={openRow} school={schoolById[openRow.p.schoolId]} masters={masters} saved={saved} onClose={() => setOpenRow(null)} />}
    </div>
  )
}

export default function InternationalEligibility() {
  return (
    <RequireAuth>
      <InternationalEligibilityInner />
    </RequireAuth>
  )
}
