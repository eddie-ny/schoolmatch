import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import ComboBox from '../components/ComboBox'
import { useAuth } from '../context/AuthContext'
import { useEffect } from 'react'
import { listSchoolScholarships, listEligibilityPrograms, checkEligibility, checkMastersEligibility, checkTopupEligibility } from '../lib/api'
import { CORE_SUBJECTS, ELECTIVE_SUBJECTS, GRADES, DISCLAIMER, FIELDS, SHOW_INTERNATIONAL, DEGREE_CLASSES } from '../lib/constants'
import { matchScholarship } from '../lib/scholarshipMatch'
import ScholarshipsForYou from '../components/ScholarshipsForYou'
import { Badge, Field, Gate, PagedGrid, PageTitle, RequireAuth, Segmented, Spinner } from '../components/ui'

const labelTone = {
  'Strong match': 'green',
  'Good chance': 'green',
  'Worth a try': 'orange',
  'Requirements met': 'gray',
  'Long shot': 'orange',
  'No data yet': 'gray',
  'Not yet eligible': 'gray',
  'Meets stated class': 'green',
  'Class not published': 'gray',
  'Below stated class': 'orange',
  'Meets stated CGPA': 'green',
  'Below stated CGPA': 'orange',
  'Asks for CGPA': 'gray',
  'Qualification matches': 'green',
  'Different qualification needed': 'orange',
}

// Masters results: schools you meet first, then schools that state no class, then schools asking for a higher class.
const classRank = (r) => (/^Meets/.test(r.label) ? 0 : /^Below/.test(r.label) ? 2 : 1)
const outOfReach = (r) => /^(Below|Not yet)/.test(r.label)
const byClass = (list) => [...list].sort((a, b) => classRank(a) - classRank(b))

function GradeSelect({ value, onChange, id, label }) {
  return (
    <select className="input" id={id} name={id} aria-label={label} value={value || ''} onChange={(e) => onChange(e.target.value)}>
      <option value="">Grade</option>
      {GRADES.map((g) => <option key={g}>{g}</option>)}
    </select>
  )
}

const schState = { meets: ['You fit', 'green'], below: ['Not a fit', 'orange'], unknown: ['Check details', 'gray'], closed: ['Closed', 'gray'] }

// Scholarships at this school, each checked against what the student entered.
function SchoolScholarships({ list, me }) {
  if (!list?.length) return null
  const rows = list.map((s) => ({ s, m: matchScholarship(s, me) })).sort((a, b) => ['meets', 'unknown', 'below', 'closed'].indexOf(a.m.state) - ['meets', 'unknown', 'below', 'closed'].indexOf(b.m.state))
  return (
    <div className="rounded-xl bg-neutral-50 border border-neutral-200 p-3 space-y-2">
      <p className="text-sm font-semibold">Scholarships at this school ({rows.length})</p>
      <ul className="space-y-2">
        {rows.map(({ s, m }) => (
          <li key={s.id} className="text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <Link to={`/local/scholarships/${s.id}`} target="_blank" rel="noreferrer" className="font-semibold hover:underline">{s.name}</Link>
              <Badge tone={schState[m.state][1]}>{schState[m.state][0]}</Badge>
              <Badge>{s.fundingType === 'Not stated' ? 'Funding not stated' : `${s.fundingType} funding`}</Badge>
            </div>
            <ul className="list-disc ml-5 text-neutral-700">{m.reasons.slice(0, 3).map((r) => <li key={r}>{r}</li>)}</ul>
          </li>
        ))}
      </ul>
    </div>
  )
}

function ResultCard({ item, highlight, scholarships, me }) {
  const [more, setMore] = useState(false)
  const classLabel = ['Meets stated class', 'Below stated class', 'Class not published', 'Meets stated CGPA', 'Below stated CGPA', 'Asks for CGPA'].includes(item.label)
  // One short line that says what the school wants. The long text sits behind Details.
  const need = classLabel
    ? [item.requiredClass ? `Needs ${item.requiredClass} or better` : (item.requiredCgpa ? '' : 'No minimum class stated'), item.requiredCgpa ? `CGPA of at least ${item.requiredCgpa}` : ''].filter(Boolean).join(' and ')
    : item.requiredQualification ? `Needs ${item.requiredQualification}` : ''
  const shortLabel = item.label === 'Class not published' ? 'No minimum class stated' : item.label === 'Requirements met' && item.cutoff == null ? 'Requirements met, no cut-off added' : item.label === 'Long shot' ? 'Long shot: well above the cut-off' : item.label
  const long = [item.entryNote, ...(item.notes || [])].filter(Boolean)
  return (
    <div className={`card space-y-2 ${highlight ? 'border-2 border-brand-orange' : ''}`}>
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={labelTone[item.label]}>{shortLabel}</Badge>
        {item.projection && <Badge tone="orange">Projection</Badge>}
        {item.demo && <Badge tone="orange">Sample data</Badge>}
      </div>
      <h3 className="font-bold leading-snug">
        {item.programId ? <Link to={`/${item.international ? 'international' : 'local'}/programs/${item.programId}`} className="hover:underline">{item.programName}</Link> : item.programName}
      </h3>
      <p className="text-sm text-neutral-600">{item.schoolName}</p>
      {item.programId && <Link to={`/${item.international ? 'international' : 'local'}/programs/${item.programId}`} className="btn btn-orange inline-flex text-sm">View program page</Link>}
      {need && <p className="text-sm font-semibold">{need}</p>}
      {item.aggregate != null && (
        <p className="text-sm">Your aggregate: <b>{item.aggregate}</b>{item.cutoff != null ? ` · Cut-off: ${item.cutoff}` : ''}</p>
      )}
      {item.failures && item.failures.length > 0 && (
        <ul className="list-disc ml-5 text-sm text-neutral-700">{item.failures.slice(0, 3).map((f) => <li key={f}>{f}</li>)}</ul>
      )}
      {scholarships && !outOfReach(item) && <SchoolScholarships list={scholarships} me={{ ...me, aggregate: item.aggregate ?? null }} />}
      {long.length > 0 && (
        <div>
          <button type="button" className="text-sm underline" onClick={() => setMore(!more)} aria-expanded={more}>{more ? 'Hide details' : 'Details'}</button>
          {more && <div className="mt-2 space-y-1 text-sm text-neutral-600">{long.map((n) => <p key={n}>{n}</p>)}</div>}
        </div>
      )}
    </div>
  )
}


// Type to search the programs, then pick one from the matches.
function ProgramPicker({ options, value, onChange, disabled, id }) {
  const [text, setText] = useState(value || '')
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  useEffect(() => { setText(value || '') }, [value])

  const words = text.trim().toLowerCase().split(/\s+/).filter(Boolean)
  const matches = useMemo(
    () => (words.length ? options.filter((n) => words.every((w) => n.toLowerCase().includes(w))) : options),
    [options, text] // eslint-disable-line react-hooks/exhaustive-deps
  )
  const shown = matches.slice(0, 10)

  const pick = (name) => { onChange(name); setText(name); setOpen(false) }
  const onKey = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); setActive((a) => Math.min(a + 1, shown.length - 1)) }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)) }
    else if (e.key === 'Enter' && open && shown[active]) { e.preventDefault(); pick(shown[active]) }
    else if (e.key === 'Escape') setOpen(false)
  }

  return (
    <div className="relative">
      <input
        id={id} name={id} className="input" type="text" role="combobox" aria-expanded={open} aria-controls="program-list" aria-autocomplete="list"
        placeholder="Start typing, for example nursing or law" autoComplete="off" disabled={disabled}
        value={text}
        onChange={(e) => { setText(e.target.value); setActive(0); setOpen(true); if (value) onChange('') }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={onKey}
      />
      {open && !disabled && (
        <ul id="program-list" role="listbox" className="absolute z-10 left-0 right-0 mt-1 max-h-72 overflow-auto rounded-xl border border-neutral-300 bg-white shadow-lg">
          {shown.map((n, i) => (
            <li key={n} role="option" aria-selected={i === active}
              className={`px-4 py-3 cursor-pointer text-sm ${i === active ? 'bg-brand-green-soft' : ''}`}
              onMouseDown={(e) => { e.preventDefault(); pick(n) }}>
              {n}
            </li>
          ))}
          {shown.length === 0 && <li className="px-4 py-3 text-sm text-neutral-500">No program matches. Try fewer letters.</li>}
          {matches.length > shown.length && <li className="px-4 py-2 text-xs text-neutral-500">{matches.length - shown.length} more. Keep typing to narrow it down.</li>}
        </ul>
      )}
    </div>
  )
}

function EligibilityInner() {
  const { user, saveResults } = useAuth()
  const [programs, setPrograms] = useState([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  useEffect(() => { listEligibilityPrograms().then(setPrograms).catch((e) => setError(e.message)).finally(() => setLoading(false)) }, [])
  const saved = user.results
  const [params] = useSearchParams()
  const fromName = params.get('program') || ''
  const fromLevel = params.get('level') || ''
  // What the student typed stays on this device, so a refresh does not wipe it. Nothing leaves the browser.
  const draftKey = `wemk.eligibility.draft.${user?.id || 'user'}`
  const [draft] = useState(() => { try { return JSON.parse(localStorage.getItem(draftKey) || 'null') || {} } catch { return {} } })
  const [level, setLevel] = useState(fromLevel ? (fromLevel === 'Masters' ? 'masters' : 'undergraduate') : (draft.level || 'undergraduate'))
  const [degreeClass, setDegreeClass] = useState(draft.degreeClass || '')
  const [cgpa, setCgpa] = useState(draft.cgpa || '')
  const masters = level === 'masters'
  const topup = level === 'topup'
  const [qualification, setQualification] = useState(draft.qualification || '')
  const [mode, setMode] = useState(draft.mode || saved?.mode || 'final')
  const [grades, setGrades] = useState(draft.grades || saved?.grades || {})
  const [electives, setElectives] = useState(draft.electives || saved?.electives || ['', '', ''])
  const [sat, setSat] = useState(draft.sat || saved?.sat || '')
  const [scope, setScope] = useState(SHOW_INTERNATIONAL ? (draft.scope || 'both') : 'local')
  const [field, setField] = useState(fromName ? '' : (draft.field || ''))
  const [programName, setProgramName] = useState(fromName ? '' : (draft.programName || ''))
  useEffect(() => {
    try { localStorage.setItem(draftKey, JSON.stringify({ level, degreeClass, cgpa, qualification, mode, grades, electives, sat, scope, field, programName })) } catch { /* storage blocked: the form still works */ }
  }, [draftKey, level, degreeClass, cgpa, qualification, mode, grades, electives, sat, scope, field, programName])
  const [output, setOutput] = useState(null)
  // Results show either schools or scholarships, one at a time.
  const [view, setView] = useState('schools')
  // Scholarships that belong to the schools in the results, fetched once per search.
  const [schol, setSchol] = useState({ bySchool: {}, schoolOf: {} })
  useEffect(() => {
    let live = true
    const all = [...(output?.targets || []), ...(output?.others || [])]
    if (!output || output.locked || !all.length) { setSchol({ bySchool: {}, schoolOf: {} }); return }
    listSchoolScholarships(all.map((r) => r.programId)).then((x) => live && setSchol(x)).catch(() => {})
    return () => { live = false }
  }, [output])
  const schFor = (r) => schol.bySchool[schol.schoolOf[r.programId]]
  const me = { gender: user?.profile?.gender || '', sat: sat || user?.results?.sat || '' }
  const [error, setError] = useState('')

  const scoped = useMemo(
    () => programs
      .filter((p) => (masters ? p.level === 'Masters' : topup ? !!p.entryQualification : p.level !== 'Masters' && p.level !== 'Diploma' && p.level !== 'Certificate' && !p.entryQualification))
      .filter((p) => scope === 'both' || (scope === 'local' ? !p.international : p.international)),
    [programs, scope, masters, topup]
  )
  // The course group(s) of the programme the student searched, used for scholarships tied to a course.
  const chosenFields = useMemo(
    () => (output?.fieldOnly ? [output.fieldOnly] : [...new Set(programs.filter((p) => output && p.group === output.programName).map((p) => p.field).filter(Boolean))]),
    [programs, output]
  )
  const qualifications = useMemo(() => [...new Set(programs.map((p) => p.entryQualification).filter(Boolean))].sort(), [programs])

  // Programs offered in the chosen field, each listed once by its common name (many schools can offer it).
  const programNames = useMemo(
    () => [...new Set(scoped.filter((p) => !field || p.field === field).map((p) => p.group))].sort((a, b) => a.localeCompare(b)),
    [scoped, field]
  )

  // A programme saved from another level (for example Bachelor of Arts while you are on Masters) is cleared once the list is known.
  useEffect(() => {
    if (!programs.length || !programName) return
    if (!scoped.some((p) => p.group === programName)) { setProgramName(''); setField('') }
  }, [programs, scoped, programName])

  // Arriving from a programme page: fill in that programme (by its common name) once the list is loaded.
  const [prefilled, setPrefilled] = useState(false)
  useEffect(() => {
    if (prefilled || !fromName || !programs.length) return
    const low = fromName.toLowerCase()
    const hit = programs.find((p) => p.name.toLowerCase() === low) || programs.find((p) => p.group.toLowerCase() === low)
    if (hit) { setProgramName(hit.group); if (hit.field) setField(hit.field) }
    setPrefilled(true)
  }, [programs, fromName, prefilled])

  const setGrade = (s) => (g) => setGrades({ ...grades, [s]: g })
  const pickElective = (i, name) => {
    const next = [...electives]
    next[i] = name
    setElectives(next)
  }

  const run = async (e) => {
    e.preventDefault()
    setError('')
    if (topup) {
      if (!qualification) return setError('Choose the qualification you hold.')
      if (!programName) return setError('Type the top-up program you want and choose it from the list.')
      setBusy(true)
      try { setOutput(await checkTopupEligibility({ programName, qualification })) } catch (err) { setError(err.message) }
      setBusy(false)
      return
    }
    if (masters) {
      if (!degreeClass) return setError('Choose your first-degree class.')
      if (!programName) return setError('Type the masters program you want and choose it from the list.')
      if (cgpa !== '' && !(Number(cgpa) >= 0 && Number(cgpa) <= 5)) return setError('Your CGPA must be a number from 0 to 5, for example 3.2.')
      setBusy(true)
      try { setOutput(await checkMastersEligibility({ programName, degreeClass, cgpa, scope })) } catch (err) { setError(err.message) }
      setBusy(false)
      return
    }
    const chosen = electives.filter(Boolean)
    if (new Set(chosen).size !== chosen.length) return setError('Each elective can only be picked once.')
    // The aggregate needs English, Mathematics, Science or Social Studies, and three electives with grades. Without them every result would be a guess.
    const missing = []
    if (!grades['English Language']) missing.push('English Language')
    if (!grades['Core Mathematics']) missing.push('Core Mathematics')
    if (!grades['Integrated Science'] && !grades['Social Studies']) missing.push('Integrated Science or Social Studies')
    const gradedElectives = chosen.filter((x) => grades[x])
    if (gradedElectives.length < 3) missing.push(`${3 - gradedElectives.length} more elective${3 - gradedElectives.length === 1 ? '' : 's'} with a grade`)
    if (missing.length) return setError(`We cannot work out your aggregate yet. Please add: ${missing.join(', ')}.`)
    // One of field or program is enough. A program gives a precise answer; a field alone shows your chances across every program in it.
    if (!programName && !field) return setError('Pick a field or type a program. One of them is enough.')

    const clean = {}
    ;[...CORE_SUBJECTS, ...chosen].forEach((s) => { if (grades[s]) clean[s] = grades[s] })

    setBusy(true)
    try {
      const res = await checkEligibility({ programName, scope, mode, grades: clean, electives: chosen, sat })
      setOutput(programName ? res : { ...res, programName: '', fieldOnly: field })
    } catch (err) {
      setBusy(false)
      return setError(err.message)
    }
    setBusy(false)

    // Saved results are reused everywhere. A failed save must not be silent.
    try {
      await saveResults({ mode, grades: clean, electives: chosen, sat })
    } catch (err) {
      setError(`Your results were checked but could not be saved: ${err.message}`)
    }
  }

  // Qualify: you meet the entry requirements and your aggregate is not far above the cut-off.
  // Long shot: you meet the requirements, but your aggregate is well above the cut-off, so it is unlikely.
  // Not yet: you do not meet the entry requirements.
  const bucket = (list, kind) => (list || []).filter((r) => (kind === 'not' ? r.label === 'Not yet eligible' : kind === 'long' ? r.label === 'Long shot' : r.label !== 'Not yet eligible' && r.label !== 'Long shot'))
  const qualified = bucket(output?.targets, 'yes')
  const longShots = bucket(output?.targets, 'long')
  const notYet = bucket(output?.targets, 'not')
  // Field only (no program chosen): the programs in that field are the main list, the rest of the programs come after.
  const fieldIds = useMemo(() => (output?.fieldOnly ? new Set(programs.filter((p) => p.field === output.fieldOnly).map((p) => p.id)) : null), [programs, output])
  const inField = (list) => (fieldIds ? (list || []).filter((r) => fieldIds.has(r.programId)) : [])
  const outField = (list) => (fieldIds ? (list || []).filter((r) => !fieldIds.has(r.programId)) : list)
  const fq = bucket(inField(output?.others), 'yes')
  const fl = bucket(inField(output?.others), 'long')
  const fn = bucket(inField(output?.others), 'not')
  const othersQualify = bucket(outField(output?.others), 'yes')
  const othersLong = bucket(outField(output?.others), 'long')
  const othersNot = bucket(outField(output?.others), 'not')

  if (loading) return <Spinner />

  return (
    <div className="space-y-8 max-w-3xl">
      <PageTitle title="Check My Eligibility" sub="Choose a field, a program, or both. A program gives a precise answer. A field alone shows your chances across every program in it." />

      <Segmented value={level} onChange={(v) => { setLevel(v); setProgramName(''); setField(''); setOutput(null); setError('') }}
        options={[{ value: 'undergraduate', label: 'Undergraduate' }, ...(qualifications.length ? [{ value: 'topup', label: 'Diploma or HND holder' }] : []), { value: 'masters', label: 'Masters' }]} />

      <form onSubmit={run} className="space-y-6">
        {topup ? (
        <div className="card space-y-4">
          <h2 className="font-bold text-lg">1. Your qualification</h2>
          <Field label="Qualification you hold" hint="Top-up programmes are for people who already have a diploma or HND. Schools may also ask for credit passes, a good pass or registration, which the result lists.">
            <select className="input" value={qualification} onChange={(e) => setQualification(e.target.value)}>
              <option value="">Choose qualification</option>
              {qualifications.map((c) => <option key={c}>{c}</option>)}
            </select>
          </Field>
        </div>
        ) : masters ? (
        <div className="card space-y-4">
          <h2 className="font-bold text-lg">1. Your first degree</h2>
          <Field label="Degree class" hint="Schools set their own minimum class. We compare yours with the class each school states, and we say so when a school does not publish one.">
            <select className="input" value={degreeClass} onChange={(e) => setDegreeClass(e.target.value)}>
              <option value="">Choose class</option>
              {DEGREE_CLASSES.map((c) => <option key={c}>{c}</option>)}
            </select>
          </Field>
          <Field label="CGPA (optional)" hint="Only a few schools ask for it, for example 2.5 out of 4.0. Leave it empty if you do not know it. Schools that do not ask will ignore it.">
            <input className="input" type="number" inputMode="decimal" min="0" max="5" step="0.01" placeholder="For example 3.2" value={cgpa} onChange={(e) => setCgpa(e.target.value)} />
          </Field>
        </div>
        ) : (
        <div className="card space-y-4">
          <h2 className="font-bold text-lg">1. Your results</h2>
          <Segmented value={mode} onChange={setMode} options={[{ value: 'final', label: 'Final WASSCE results' }, { value: 'terminal', label: 'Terminal or mock' }]} />
          {mode === 'terminal' && <p className="text-sm text-neutral-600">Results will be labelled as a projection.</p>}

          <h3 className="font-semibold">Core subjects</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {CORE_SUBJECTS.map((s) => (
              <Field key={s} label={s}><GradeSelect value={grades[s]} onChange={setGrade(s)} /></Field>
            ))}
          </div>

          <h3 className="font-semibold">Elective subjects (best 3 count)</h3>
          <div className="space-y-3">
            {electives.map((name, i) => (
              <div key={i} className="grid grid-cols-2 gap-3">
                <select className="input" name={`elective-${i + 1}`} aria-label={`Elective subject ${i + 1}`} value={name} onChange={(e) => pickElective(i, e.target.value)}>
                  <option value="">Choose subject</option>
                  {ELECTIVE_SUBJECTS.map((s) => <option key={s}>{s}</option>)}
                </select>
                <GradeSelect id={`elective-grade-${i + 1}`} label={`Grade for elective ${i + 1}`} value={name ? grades[name] : ''} onChange={(g) => name && setGrade(name)(g)} />
              </div>
            ))}
            {electives.length < 5 && (
              <button type="button" className="btn btn-outline" onClick={() => setElectives([...electives, ''])}>Add another elective</button>
            )}
          </div>

          {SHOW_INTERNATIONAL && (<Field label="SAT or ACT score (optional)" hint="Used for international schools that publish a score range.">
            <input className="input" type="number" inputMode="numeric" value={sat} onChange={(e) => setSat(e.target.value)} />
          </Field>)}
        </div>
        )}

        <div className="card space-y-4">
          <h2 className="font-bold text-lg">2. What do you want to study?</h2>
          {SHOW_INTERNATIONAL && <Segmented value={scope} onChange={(v) => { setScope(v); setProgramName('') }} options={[{ value: 'local', label: 'Local' }, { value: 'intl', label: 'International' }, { value: 'both', label: 'Both' }]} />}
          <Field label="Field" hint="Pick a field to see your chances across all its programs, or pick a program below for a precise answer. One is enough.">
            <ComboBox ariaLabel="Field" allLabel="All fields" value={field} onChange={(v) => { setField(v); setProgramName('') }}
              options={FIELDS.map((f) => ({ value: f.id, label: f.id, note: f.blurb }))} />
          </Field>
          <Field label="Program" hint={programNames.length === 0 ? (masters ? 'No masters programs added yet. We are adding them school by school.' : topup ? 'No top-up programs added yet.' : 'No programs added yet.') : 'Type part of the name, then choose from the list.'}>
            <ProgramPicker key={field + scope} options={programNames} value={programName} onChange={setProgramName} disabled={programNames.length === 0} />
          </Field>
        </div>

        {error && <p className="text-red-700 text-sm">{error}</p>}
        <button className="btn btn-orange w-full sm:w-auto" disabled={busy}>{busy ? 'Checking...' : 'Check eligibility'}</button>
      </form>

      {output && output.locked && (
        <section className="space-y-4">
          <h2 className="text-xl font-bold">Results</h2>
          {output.fieldOnly
            ? <p>We found {fieldIds ? fieldIds.size : 0} program{fieldIds && fieldIds.size === 1 ? '' : 's'} in {output.fieldOnly}.</p>
            : <p>We found {output.targetCount} school{output.targetCount === 1 ? '' : 's'} offering this program and {output.otherCount} other option{output.otherCount === 1 ? '' : 's'}.</p>}
          <Gate text="Subscribe to see your aggregate, your match labels and how you rank." />
        </section>
      )}

      {output && !output.locked && (
        <Segmented value={view} onChange={setView} options={[{ value: 'schools', label: 'Schools' }, { value: 'scholarships', label: 'Scholarships' }]} />
      )}

      {output && !output.locked && view === 'schools' && output.yourQualification && (
        <section className="space-y-4">
          <h2 className="text-xl font-bold">Results</h2>
          <p>Your qualification: <b>{output.yourQualification}</b>. Each school sets its own entry rules, so confirm with the school before you apply.</p>
          <h3 className="font-semibold">Schools offering {output.programName}</h3>
          {output.targets.length === 0 && <p className="text-neutral-600">No schools offer this top-up program yet.</p>}
          <PagedGrid items={output.targets} render={(r) => <ResultCard key={r.programId} item={r} highlight scholarships={schFor(r)} me={me} />} />
          <h3 className="font-semibold">All top-up programs you qualify for</h3>
          <p className="text-sm text-neutral-600">Every top-up program your qualification fits, including ones you did not choose. Tap a program name to open its page.</p>
          {output.others.filter((r) => !outOfReach(r)).length === 0 && <p className="text-neutral-600">No other top-up programs match your qualification yet.</p>}
          <PagedGrid items={output.others.filter((r) => !outOfReach(r))} render={(r) => <ResultCard key={r.programId} item={r} scholarships={schFor(r)} me={me} />} />
          {output.others.some(outOfReach) && (
            <details className="card">
              <summary className="font-semibold cursor-pointer">Top-up programs you do not qualify for yet ({output.others.filter(outOfReach).length})</summary>
              <PagedGrid items={output.others.filter(outOfReach)} render={(r) => <ResultCard key={r.programId} item={r} scholarships={schFor(r)} me={me} />} />
            </details>
          )}
        </section>
      )}

      {output && !output.locked && view === 'schools' && output.yourClass && (
        <section className="space-y-4">
          <h2 className="text-xl font-bold">Results</h2>
          <p>Your first-degree class: <b>{output.yourClass}</b>. Each school sets its own entry rules, so confirm with the school before you apply.</p>
          <h3 className="font-semibold">Schools offering {output.programName}</h3>
          {output.targets.length === 0 && <p className="text-neutral-600">No schools offer this masters program yet.</p>}
          <PagedGrid items={byClass(output.targets)} render={(r) => <ResultCard key={r.programId} item={r} highlight scholarships={schFor(r)} me={me} />} />
          <h3 className="font-semibold">All masters programs you qualify for</h3>
          <p className="text-sm text-neutral-600">Every masters program your degree class fits, including ones you did not choose. Programs that state no minimum class are included, so check with the school. Tap a program name to open its page.</p>
          {output.others.filter((r) => !outOfReach(r)).length === 0 && <p className="text-neutral-600">No other masters programs match your degree class yet.</p>}
          <PagedGrid items={byClass(output.others.filter((r) => !outOfReach(r)))} render={(r) => <ResultCard key={r.programId} item={r} scholarships={schFor(r)} me={me} />} />
          {output.others.some(outOfReach) && (
            <details className="card">
              <summary className="font-semibold cursor-pointer">Masters programs you do not qualify for yet ({output.others.filter(outOfReach).length})</summary>
              <PagedGrid items={output.others.filter(outOfReach)} render={(r) => <ResultCard key={r.programId} item={r} scholarships={schFor(r)} me={me} />} />
            </details>
          )}
        </section>
      )}

      {output && !output.locked && view === 'schools' && output.fieldOnly && (
        <section className="space-y-4">
          <h2 className="text-xl font-bold">Results</h2>
          {output.aggregate != null
            ? <p>Your aggregate: <b>{output.aggregate}</b> (lower is better, 6 is the best possible). Each program below shows your aggregate for that program.</p>
            : <p className="text-neutral-600">{output.reason}</p>}
          {output.mode === 'terminal' && <p className="text-sm font-semibold">These are projections based on terminal or mock grades.</p>}
          <h3 className="font-semibold">{output.fieldOnly} programs you qualify for, best first</h3>
          <p className="text-sm text-neutral-600">This shows your chances across the whole field. Pick a program above if you want a precise answer for one program.</p>
          {fq.length === 0 && <p className="text-neutral-600">{fl.length > 0 ? 'None of these programs is a realistic match for your aggregate yet. The ones where you meet the requirements but are well above the cut-off are listed below.' : 'You do not meet the entry requirements for any program in this field yet. What is missing is listed below.'}</p>}
          <PagedGrid items={fq} render={(r) => <ResultCard key={r.programId} item={r} highlight scholarships={schFor(r)} me={me} />} />
          {fl.length > 0 && (
            <details className="card" open={fq.length === 0 && fn.length === 0}>
              <summary className="font-semibold cursor-pointer">{output.fieldOnly} programs where your aggregate is well above the cut-off ({fl.length})</summary>
              <PagedGrid items={fl} render={(r) => <ResultCard key={r.programId} item={r} scholarships={schFor(r)} me={me} />} />
            </details>
          )}
          {fn.length > 0 && (
            <details className="card" open={fq.length === 0 && fl.length === 0}>
              <summary className="font-semibold cursor-pointer">{output.fieldOnly} programs you do not qualify for yet ({fn.length})</summary>
              <PagedGrid items={fn} render={(r) => <ResultCard key={r.programId} item={r} scholarships={schFor(r)} me={me} />} />
            </details>
          )}
          <h3 className="font-semibold">Programs in other fields you qualify for</h3>
          {othersQualify.length === 0 && <p className="text-neutral-600">No programs in other fields match your results yet.</p>}
          <PagedGrid items={othersQualify} render={(r) => <ResultCard key={r.programId} item={r} scholarships={schFor(r)} me={me} />} />
          <p className="text-xs text-neutral-500">{DISCLAIMER}</p>
        </section>
      )}

      {output && !output.locked && view === 'schools' && !output.fieldOnly && !output.yourClass && !output.yourQualification && (
        <section className="space-y-4">
          <h2 className="text-xl font-bold">Results</h2>
          {output.aggregate != null
            ? <>
                <p>Your aggregate: <b>{output.aggregate}</b> (lower is better, 6 is the best possible).</p>
                <p className="text-sm text-neutral-600">Counted from English, Mathematics, Integrated Science (science programs) or Social Studies (other programs), plus your 3 best electives. You need at least C6 in each of the three core subjects.</p>
              </>
            : <p className="text-neutral-600">{output.reason}</p>}
          {output.mode === 'terminal' && <p className="text-sm font-semibold">These are projections based on terminal or mock grades.</p>}

          <h3 className="font-semibold">Schools offering {output.programName} that you qualify for</h3>
          {output.targets.length === 0 && <p className="text-neutral-600">No schools offer this program yet.</p>}
          {output.targets.length > 0 && qualified.length === 0 && (
            <p className="text-neutral-600">{longShots.length > 0 ? 'None of these schools is a realistic match for your aggregate yet. The ones where you meet the entry requirements but are well above the cut-off are listed below.' : 'You do not meet the entry requirements for any school offering this program yet. What is missing for each school is listed below.'}</p>
          )}
          <PagedGrid items={qualified} render={(r) => <ResultCard key={r.programId} item={r} highlight scholarships={schFor(r)} me={me} />} />
          {longShots.length > 0 && (
            <details className="card" open={qualified.length === 0 && notYet.length === 0}>
              <summary className="font-semibold cursor-pointer">Schools offering {output.programName} where your aggregate is well above the cut-off ({longShots.length})</summary>
              <p className="text-sm text-neutral-600 mt-2">You meet the entry requirements, but admission is unlikely with your aggregate.</p>
              <PagedGrid items={longShots} render={(r) => <ResultCard key={r.programId} item={r} scholarships={schFor(r)} me={me} />} />
            </details>
          )}
          {notYet.length > 0 && (
            <details className="card" open={qualified.length === 0 && longShots.length === 0}>
              <summary className="font-semibold cursor-pointer">Schools offering {output.programName} that you do not qualify for yet ({notYet.length})</summary>
              <PagedGrid items={notYet} render={(r) => <ResultCard key={r.programId} item={r} scholarships={schFor(r)} me={me} />} />
            </details>
          )}

          <h3 className="font-semibold">All programs you qualify for, best first</h3>
          <p className="text-sm text-neutral-600">
            {qualified.length === 0
              ? `You do not meet the requirements for ${output.programName} yet. These are the programs you do qualify for.`
              : 'These are every program your results qualify for, including ones you did not choose. Tap a program name to open its page.'}
          </p>
          {othersQualify.length === 0 && <p className="text-neutral-600">No other programs match your results yet.</p>}
          <PagedGrid items={othersQualify} render={(r) => <ResultCard key={r.programId} item={r} scholarships={schFor(r)} me={me} />} />
          {othersLong.length > 0 && (
            <details className="card">
              <summary className="font-semibold cursor-pointer">Other programs where your aggregate is well above the cut-off ({othersLong.length})</summary>
              <PagedGrid items={othersLong} render={(r) => <ResultCard key={r.programId} item={r} scholarships={schFor(r)} me={me} />} />
            </details>
          )}
          {othersNot.length > 0 && (
            <details className="card">
              <summary className="font-semibold cursor-pointer">Programs you do not qualify for yet ({othersNot.length})</summary>
              <PagedGrid items={othersNot} render={(r) => <ResultCard key={r.programId} item={r} scholarships={schFor(r)} me={me} />} />
            </details>
          )}
          <p className="text-xs text-neutral-500">{DISCLAIMER}</p>
        </section>
      )}

      {output && !output.locked && view === 'scholarships' && (
        <ScholarshipsForYou me={{ ...me, aggregate: output.aggregate ?? null }} fields={chosenFields} masters={masters} scope="local" />
      )}
    </div>
  )
}

export default function Eligibility() {
  return (
    <RequireAuth needProfile>
      <EligibilityInner />
    </RequireAuth>
  )
}
