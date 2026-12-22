import { useContext, useEffect, useMemo, useState } from 'react'
import { Pressable, Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { useAuth } from './AuthContext'
import { Answer, Check, Empty, Gate, Head, Heart, ListCard, SchoolTag, shortSchool } from './cards'
import { GradeRow } from './grades'
import * as api from './lib/api'
import { CORE_SUBJECTS, DEGREE_CLASSES, DISCLAIMER, ELECTIVE_SUBJECTS, FIELDS, FIELD_ICONS, colors } from './lib/constants'
import { useScholarships } from './ScholarshipContext'
import { BackLink, Button, Card, Circle, ErrorText, Failed, Field, Fold, H2, Input, Item, PickSheet, Rows, Screen, SearchBox, Seg, SelectField, ShellActions, Spinner, Steps, Title, styles, useTabBack } from './ui'

// What can you get into, in Ghana: 1 your results, 2 what to study, 3 your chances.
// The labels come from the database (check_eligibility), so the app and the website give the same answer for the same grades.
// Masters (first-degree class, optional CGPA) and top-up (diploma or HND held) use the website's checks too.

const FEW = 3 // cards shown in a group before "Show more"
const STEP = 10

// Short answer on the card. The database decides the label; this only picks the words and the colour.
function answer(r) {
  if (r.cutoff != null && /^(Strong match|Good chance)$/.test(r.label)) return { kind: 'good', text: `Cut-off was ${r.cutoff}` }
  if (r.cutoff != null && r.label === 'Worth a try') return { kind: 'todo', text: `Cut-off was ${r.cutoff}` }
  if (r.cutoff != null && r.label === 'Long shot') return { kind: 'info', text: `Cut-off was ${r.cutoff}` }
  if (r.label === 'Requirements met') return { kind: 'good', text: 'You meet the grades' }
  if (r.label === 'Not yet eligible') {
    const f = r.failures || []
    return { kind: 'info', text: f.length && f.every((x) => /no grade entered/.test(x)) ? 'Needs another subject' : 'Needs higher grades' }
  }
  if (/^Meets|^Qualification matches/.test(r.label)) return { kind: 'good', text: r.label === 'Meets stated CGPA' ? 'You meet the CGPA' : r.label === 'Qualification matches' ? 'Your qualification fits' : 'You meet the class' }
  if (/^Below/.test(r.label)) return { kind: 'info', text: r.label === 'Below stated CGPA' ? 'Needs a higher CGPA' : 'Needs a higher class' }
  if (/^Different/.test(r.label)) return { kind: 'info', text: 'Needs another qualification' }
  return { kind: 'info', text: 'Check with the school' }
}

const GROUPS = [['Strong match', 'Strong match', 'strong matches'], ['Good chance', 'Good chance', 'good chances'], ['Requirements met', 'You meet the grades', ''], ['Worth a try', 'Worth a try', 'to try'], ['No data yet', 'Check with the school', '']]

function ResultCard({ r, school }) {
  const { openCheck } = useContext(ShellActions)
  return (
    <ListCard name={r.programName} sub={shortSchool(r.schoolName)} logoName={r.schoolName} logo={school?.logo_url} left={<Answer {...answer(r)} />} right={<SchoolTag schoolId={school?.id} />}
      heart={<Heart id={r.programId} name={r.programName} />} onPress={() => openCheck({ row: r, local: true })} />
  )
}

function List({ items, more = '', first = STEP }) {
  const { schoolNamed } = useScholarships()
  const [n, setN] = useState(first)
  return (
    <View style={{ gap: 12 }}>
      {items.slice(0, n).map((r) => <ResultCard key={r.programId} r={r} school={schoolNamed[(r.schoolName || '').toLowerCase()]} />)}
      {items.length > n && <Button variant="outline" label={`Show more${more ? ` ${more}` : ''}`} onPress={() => setN(n + STEP)} />}
    </View>
  )
}

const Sections = ({ items }) => GROUPS.map(([label, title, more]) => {
  const list = items.filter((r) => r.label === label)
  return list.length ? <View key={label} style={{ gap: 12 }}><H2>{title}</H2><List items={list} more={more} first={FEW} /></View> : null
})

// Type part of a programme's name, then tap one of the matches.
function ProgramPicker({ options, value, onChange, placeholder }) {
  const [text, setText] = useState('')
  const words = text.trim().toLowerCase().split(/\s+/).filter(Boolean)
  const matches = useMemo(() => (words.length ? options.filter((n) => words.every((w) => n.toLowerCase().includes(w))) : []), [options, text]) // eslint-disable-line react-hooks/exhaustive-deps
  if (value) return <Rows><Item left={<Circle icon="book-outline" tone="green" />} title={value} right={<Pressable onPress={() => { onChange(''); setText('') }} hitSlop={14} accessibilityRole="button" accessibilityLabel={`Remove ${value}`}><Ionicons name="close" size={22} color={colors.muted} /></Pressable>} /></Rows>
  return (
    <View style={{ gap: 12 }}>
      <SearchBox value={text} onChange={setText} placeholder={placeholder} />
      {matches.length > 0 && <Rows>{matches.slice(0, 8).map((n) => <Item key={n} title={n} onPress={() => onChange(n)} />)}</Rows>}
      {words.length > 0 && !matches.length && <Text style={styles.small}>No programme matches. Try fewer letters.</Text>}
      {matches.length > 8 && <Text style={styles.small}>{matches.length - 8} more. Keep typing.</Text>}
    </View>
  )
}

export default function EligibilityScreen({ initialProgram = '' }) {
  const { user } = useAuth()
  const { bySchool, schoolNamed } = useScholarships()
  const [programs, setPrograms] = useState([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [step, setStep] = useState(1)
  const [mode, setMode] = useState('final')
  const [grades, setGrades] = useState({})
  const [electives, setElectives] = useState(['', '', ''])
  const [field, setField] = useState('')
  const [programName, setProgramName] = useState('')
  const [output, setOutput] = useState(null)
  const [tries, setTries] = useState(0)
  const [level, setLevel] = useState('undergraduate')
  const [degreeClass, setDegreeClass] = useState('')
  const [cgpa, setCgpa] = useState('')
  const [qualification, setQualification] = useState('')
  const [picking, setPicking] = useState(-1) // which elective is being chosen
  useTabBack('eligibility', step > 1 ? () => setStep(step - 1) : null)
  const masters = level === 'masters'
  const topup = level === 'topup'

  useEffect(() => {
    let live = true
    setLoading(true)
    setError('')
    api.listEligibilityPrograms().then((p) => live && setPrograms(p)).catch((e) => live && setError(e.message)).finally(() => live && setLoading(false))
    return () => { live = false }
  }, [tries])

  // Grades saved before (on the website or here) fill the form, the same as the website.
  useEffect(() => {
    let live = true
    api.getMyResults(user.id).then((r) => {
      if (!live || !r) return
      setMode(r.mode || 'final')
      setGrades(r.grades || {})
      const e = [...(r.electives || [])]
      while (e.length < 3) e.push('')
      setElectives(e.slice(0, 5))
    }).catch(() => {})
    return () => { live = false }
  }, [user.id])

  // Programmes for the chosen level: masters, top-up (they list an entry qualification), or bachelor's (everything else except diplomas and certificates).
  const scoped = useMemo(() => programs.filter((p) => (masters ? p.level === 'Masters' : topup ? !!p.entryQualification : p.level !== 'Masters' && p.level !== 'Diploma' && p.level !== 'Certificate' && !p.entryQualification)), [programs, masters, topup])
  const qualifications = useMemo(() => [...new Set(programs.map((p) => p.entryQualification).filter(Boolean))].sort(), [programs])
  const programNames = useMemo(() => [...new Set(scoped.filter((p) => !field || p.field === field).map((p) => p.group))].sort((a, b) => a.localeCompare(b)), [scoped, field])

  // Arriving from a programme page: fill in that programme by its common name once the list is loaded.
  useEffect(() => {
    if (!initialProgram || !programs.length) return
    const low = initialProgram.toLowerCase()
    const hit = programs.find((p) => p.name.toLowerCase() === low) || programs.find((p) => p.group.toLowerCase() === low)
    if (!hit) return
    if (hit.level === 'Masters') setLevel('masters')
    else if (hit.entryQualification) setLevel('topup')
    setProgramName(hit.group)
    setField('')
  }, [programs, initialProgram])

  const setGrade = (s) => (g) => setGrades((cur) => ({ ...cur, [s]: g }))
  const pickElective = (i, name) => setElectives((cur) => cur.map((x, j) => (j === i ? name : x)))

  // Step 1 is done when the answers are enough to work with.
  const next = () => {
    setError('')
    if (topup) { if (!qualification) return setError('Choose the qualification you hold.'); return setStep(2) }
    if (masters) {
      if (!degreeClass) return setError('Choose your first degree class.')
      if (cgpa !== '' && !(Number(cgpa) >= 0 && Number(cgpa) <= 5)) return setError('Your CGPA must be a number from 0 to 5, for example 3.2.')
      return setStep(2)
    }
    const chosen = electives.filter(Boolean)
    if (new Set(chosen).size !== chosen.length) return setError('Each elective can only be picked once.')
    const missing = []
    if (!grades['English Language']) missing.push('English Language')
    if (!grades['Core Mathematics']) missing.push('Core Mathematics')
    if (!grades['Integrated Science'] && !grades['Social Studies']) missing.push('Integrated Science or Social Studies')
    const graded = chosen.filter((x) => grades[x]).length
    if (graded < 3) missing.push(`${3 - graded} more elective${graded === 2 ? '' : 's'} with a grade`)
    if (missing.length) return setError(`Please add: ${missing.join(', ')}.`)
    return setStep(2)
  }

  const run = async () => {
    setError('')
    if (!programName && (masters || topup)) return setError(`Type the ${masters ? 'masters' : 'top-up'} programme you want and choose it.`)
    if (!programName && !field) return setError('Tap a field or type a programme.')
    setBusy(true)
    try {
      if (topup) setOutput(await api.checkTopupEligibility({ programName, qualification }))
      else if (masters) setOutput(await api.checkMastersEligibility({ programName, degreeClass, cgpa, scope: 'local' }))
      else {
        const chosen = electives.filter(Boolean)
        const clean = {}
        ;[...CORE_SUBJECTS, ...chosen].forEach((s) => { if (grades[s]) clean[s] = grades[s] })
        const res = await api.checkEligibility({ programName, scope: 'local', mode, grades: clean, electives: chosen, sat: '' })
        setOutput(programName ? res : { ...res, programName: '', fieldOnly: field })
        // Saved results are reused on the website too. A failed save must not be silent.
        api.saveResults(user.id, { mode, grades: clean, electives: chosen, sat: '' }).catch((e) => setError(`Your results were checked but could not be saved: ${e.message}`))
      }
      setStep(3)
    } catch (e) { setError(e.message) }
    return setBusy(false)
  }

  // The programmes the student asked for, then everything else. Equal chances: the school with a scholarship comes first (Rosan, 22 Dec).
  const fieldIds = useMemo(() => (output?.fieldOnly ? new Set(programs.filter((p) => p.field === output.fieldOnly).map((p) => p.id)) : null), [programs, output])
  const [asked, rest] = useMemo(() => {
    const aid = (r) => (bySchool[schoolNamed[(r.schoolName || '').toLowerCase()]?.id]?.length ? 0 : 1)
    const sort = (list) => list.map((r, i) => [r, i]).sort(([a, i], [b, j]) => (a.ord ?? 0) - (b.ord ?? 0) || (a.diff ?? 99) - (b.diff ?? 99) || aid(a) - aid(b) || i - j).map(([r]) => r)
    const others = output?.others || []
    return fieldIds ? [sort(others.filter((r) => fieldIds.has(r.programId))), sort(others.filter((r) => !fieldIds.has(r.programId)))] : [sort(output?.targets || []), sort(others)]
  }, [output, fieldIds, bySchool, schoolNamed])

  if (loading) return <Screen><Spinner /></Screen>
  if (!programs.length) return <Screen><Title title="Your results" /><Failed text={error || 'The programmes did not load.'} onRetry={() => setTries((n) => n + 1)} /></Screen>

  if (step === 1) {
    return (
      <Screen key="one" gap={16}>
        <Steps at={1} />
        <Title title="Your results" sub={masters || topup ? '' : 'Tap a grade to change it.'} />
        <Seg value={level} onChange={(v) => { setLevel(v); setProgramName(''); setField(''); setError('') }} options={[['undergraduate', "Bachelor's"], ...(qualifications.length ? [['topup', 'Top-up']] : []), ['masters', 'Masters']]} />
        {topup ? (
          <Field label="What do you hold now?" hint="Top-up is for people with a diploma or HND."><SelectField title="Your qualification" placeholder="Choose one" value={qualification} onChange={setQualification} options={qualifications.map((c) => ({ value: c, label: c }))} searchable={qualifications.length > 8} /></Field>
        ) : masters ? (
          <>
            <Field label="Your first degree class"><SelectField title="Degree class" placeholder="Choose one" value={degreeClass} onChange={setDegreeClass} options={DEGREE_CLASSES.map((c) => ({ value: c, label: c }))} /></Field>
            <Field label="CGPA (optional)" hint="Only a few schools ask for it."><Input keyboardType="decimal-pad" placeholder="For example 3.2" value={cgpa} onChangeText={(v) => setCgpa(v.replace(/[^0-9.]/g, '').slice(0, 4))} /></Field>
          </>
        ) : (
          <>
            <H2>Core subjects</H2>
            <Rows>{CORE_SUBJECTS.map((s) => <GradeRow key={s} subject={s} grade={grades[s] || ''} onChange={setGrade(s)} />)}</Rows>
            <H2>Your electives</H2>
            <Rows>{electives.map((s, i) => <GradeRow key={i} subject={s} placeholder={`Elective ${i + 1}`} grade={s ? grades[s] || '' : ''} onChange={(g) => s && setGrade(s)(g)} onSubject={() => setPicking(i)} />)}</Rows>
            {electives.length < 5 && (
              <Pressable onPress={() => setElectives([...electives, ''])} accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 44 }}>
                <Ionicons name="add" size={22} color={colors.orangeInk} /><Text style={{ fontSize: 16, fontWeight: '600', color: colors.orangeInk }}>Add a subject</Text>
              </Pressable>
            )}
            <H2>These results are</H2>
            <Seg value={mode} onChange={setMode} options={[['final', 'Final WASSCE'], ['terminal', 'Mock or terminal']]} />
            <PickSheet open={picking >= 0} title="Elective subject" searchable value={electives[picking]} onClose={() => setPicking(-1)} onChange={(v) => pickElective(picking, v)}
              options={ELECTIVE_SUBJECTS.filter((s) => s === electives[picking] || !electives.includes(s)).map((s) => ({ value: s, label: s }))} />
          </>
        )}
        <ErrorText>{error}</ErrorText>
        <Button label="Next" onPress={next} />
      </Screen>
    )
  }

  if (step === 2) {
    const typed = masters || topup
    return (
      <Screen key="two" gap={16} footer={<Button label="See my chances" busy={busy} onPress={run} style={{ flex: 1 }} />}>
        <BackLink label="Your results" onPress={() => { setStep(1); setError('') }} />
        <Steps at={2} />
        <Title title="What do you want to study?" />
        <ErrorText>{error}</ErrorText>
        {typed || programName ? null : (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
            {FIELDS.map((f) => (
              <Pressable key={f} onPress={() => setField(field === f ? '' : f)} accessibilityRole="button" accessibilityState={{ selected: field === f }}
                style={({ pressed }) => [styles.shadow, { flexBasis: '46%', flexGrow: 1, height: 100, borderRadius: 18, alignItems: 'center', justifyContent: 'center', gap: 9, backgroundColor: field === f ? colors.green : '#fff' }, pressed && styles.pressed]}>
                <Ionicons name={FIELD_ICONS[f]} size={30} color={colors.ink} />
                <Text style={{ fontSize: 15, fontWeight: '600', color: colors.ink }}>{f}</Text>
              </Pressable>
            ))}
          </View>
        )}
        {programNames.length === 0 ? <Text style={styles.body}>No {masters ? 'masters' : topup ? 'top-up' : ''} programmes here yet.</Text>
          : <ProgramPicker key={`${level}${field}`} options={programNames} value={programName} onChange={setProgramName} placeholder={typed ? 'Type a programme' : field ? `Or type a ${field} programme` : 'Or type a programme'} />}
      </Screen>
    )
  }

  const edit = <Pressable onPress={() => setStep(1)} accessibilityRole="button" accessibilityLabel="Edit your answers" hitSlop={14}><Text style={styles.link}>Edit</Text></Pressable>
  const chosen = output.fieldOnly || output.programName
  if (output.locked) {
    const n = output.fieldOnly ? fieldIds.size : output.targetCount
    return <Screen key="locked"><Title title="Your chances" /><Gate text={`We found ${n} programme${n === 1 ? '' : 's'} for ${chosen}. Your chances at each one need full access.`} /><Button variant="outline" label="Edit my answers" onPress={() => setStep(1)} /></Screen>
  }
  const degree = !!(output.yourClass || output.yourQualification)
  const no = (r) => /^(Below|Not yet|Different)/.test(r.label)
  const fits = (r) => /^Meets|^Qualification matches/.test(r.label)
  const aggregate = asked.find((r) => r.aggregate != null)?.aggregate ?? output.aggregate
  const good = asked.filter((r) => !no(r) && r.label !== 'Long shot')
  const long = asked.filter((r) => r.label === 'Long shot')
  const not = asked.filter(no)
  const other = rest.filter((r) => (degree ? fits(r) : !no(r) && r.label !== 'Long shot' && r.label !== 'No data yet'))
  return (
    <Screen key="three" gap={16}>
      <Title title="Your chances" sub={chosen} />
      <Card style={{ flexDirection: 'row', alignItems: 'center' }}>
        {degree || aggregate == null ? <Circle icon="school-outline" tone="green" size={52} /> : (
          <View style={{ width: 60, height: 60, borderRadius: 30, backgroundColor: colors.green, alignItems: 'center', justifyContent: 'center' }}><Text style={{ fontSize: 26, fontWeight: '700', color: colors.ink }}>{aggregate}</Text></View>
        )}
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={{ fontSize: 17, lineHeight: 22, fontWeight: '700', color: colors.ink }}>{output.yourClass || output.yourQualification || (output.mode === 'terminal' ? 'Your mock aggregate' : 'Your aggregate')}</Text>
          <Text style={styles.small}>{output.yourClass ? 'Your first degree' : output.yourQualification ? 'What you hold now' : aggregate == null ? output.reason : '6 is the best. Lower is better.'}</Text>
        </View>
        {edit}
      </Card>
      <ErrorText>{error}</ErrorText>
      {good.length === 0 && <Empty icon="compass-outline" title="Nothing fits yet" text={long.length || not.length ? 'Look below at what is missing, or try another field.' : 'Try another field or programme.'} action="Try another" onPress={() => setStep(2)} />}
      {degree ? (
        <>
          {good.some(fits) && <><H2>You meet the rules</H2><List items={good.filter(fits)} first={5} /></>}
          {good.some((r) => !fits(r)) && <><H2>Check with the school</H2><List items={good.filter((r) => !fits(r))} first={5} /></>}
        </>
      ) : <Sections items={good} />}
      {long.length > 0 && <Fold title={`Long shots, well above the cut-off (${long.length})`}><List items={long} /></Fold>}
      {not.length > 0 && <Fold title={`Not yet, something is missing (${not.length})`}><List items={not} /></Fold>}
      {other.length > 0 && <Fold title={`Other programmes you can get into (${other.length})`}><List items={other} /></Fold>}
      <Text style={styles.small}>{DISCLAIMER}</Text>
    </Screen>
  )
}

// Where the student stands next to the last cut-off. 6 is the best aggregate, so the line runs from 6 on the left.
function Scale({ you, cut }) {
  const [w, setW] = useState(0)
  const end = Math.max(24, you, cut)
  const at = (v) => ((v - 6) / (end - 6)) * w
  const side = (v, width) => Math.max(0, Math.min(w - width, at(v) - width / 2))
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ height: 76, marginHorizontal: 6 }} accessible accessibilityLabel={`You have ${you}. The last cut-off was ${cut}. Lower is better.`}>
      {w > 0 && (
        <>
          <View style={{ position: 'absolute', top: 34, left: 0, right: 0, height: 8, borderRadius: 4, backgroundColor: '#e6e3d4' }} />
          <View style={{ position: 'absolute', top: 34, left: 0, width: Math.max(8, at(cut)), height: 8, borderRadius: 4, backgroundColor: colors.green }} />
          <View style={{ position: 'absolute', top: 27, left: at(you) - 11, width: 22, height: 22, borderRadius: 11, borderWidth: 4, borderColor: '#fff', backgroundColor: colors.ink, elevation: 3, shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 3, shadowOffset: { width: 0, height: 1 } }} />
          <Text style={{ position: 'absolute', top: 0, left: side(you, 70), width: 70, textAlign: 'center', fontSize: 14, fontWeight: '700', color: colors.ink }}>You {you}</Text>
          <Text style={{ position: 'absolute', top: 54, left: side(cut, 120), width: 120, textAlign: 'center', fontSize: 14, color: colors.muted }}>Last cut-off {cut}</Text>
        </>
      )}
    </View>
  )
}

const INSIDE = {
  'Strong match': 'Your aggregate is well inside the last cut-off.',
  'Good chance': 'Your aggregate is inside the last cut-off.',
  'Worth a try': 'You are just above the last cut-off. It moves each year.',
  'Long shot': 'You are well above the last cut-off.',
}

// One result, opened from the list: where you stand, each rule ticked, scholarships at the school.
export function LocalMatch({ row: r, onBack, onOpenProgram, onOpenSchool }) {
  const { user } = useAuth()
  const { bySchool, schoolNamed } = useScholarships()
  const school = schoolNamed[(r.schoolName || '').toLowerCase()]
  const aid = bySchool[school?.id] || []
  const [mine, setMine] = useState(null) // the student's grades and this programme's rules
  const degree = r.failures == null
  useEffect(() => {
    if (degree) return undefined
    let live = true
    Promise.all([api.programRules(r.programId), api.getMyResults(user.id)]).then(([rules, res]) => live && setMine({ rules, grades: res?.grades || {} })).catch(() => {})
    return () => { live = false }
  }, [r.programId, user.id, degree])

  const failures = r.failures || []
  const failed = failures.map((f) => { const i = f.indexOf(': '); return [f.slice(0, i), f.slice(i + 2)] })
  const bad = new Set(failed.map(([s]) => s))
  // The core subjects are always checked by the database, so with no failure among them they are met.
  const lines = degree ? [] : [
    ...failed.map(([s, t]) => ({ kind: 'fail', title: s.startsWith('Needs') ? `${s.replace(/^Needs one of$/, 'One of these').replace(/^Needs (\d) of$/, '$1 of these')}` : s, text: t.replace(/^./, (c) => c.toUpperCase()) })),
    ...(CORE_SUBJECTS.some((s) => bad.has(s)) ? [] : [{ kind: 'good', title: 'Core subjects', text: 'You meet the grades' }]),
    ...(mine?.rules || []).filter((x) => x.group == null && !CORE_SUBJECTS.includes(x.subject) && !bad.has(x.subject) && mine.grades[x.subject]).map((x) => ({ kind: 'good', title: x.subject, text: `You have ${mine.grades[x.subject]}` })),
    ...((mine?.rules || []).some((x) => x.group != null) && !failed.some(([s]) => s.startsWith('Needs')) ? [{ kind: 'good', title: 'Electives', text: 'You have the subjects they ask for' }] : []),
  ]
  const says = [r.entryNote, ...(r.notes || []).filter((n) => !/no match label|^No requirements or cut-off/.test(n))].filter(Boolean)
  const head = answer(r)
  return (
    <Screen footer={<><Heart big id={r.programId} name={r.programName} /><Button label="View programme" onPress={() => onOpenProgram({ id: r.programId })} style={{ flex: 1 }} /></>}>
      <BackLink label="Your chances" onPress={onBack} />
      <Head name={r.programName} sub={r.schoolName} logoName={r.schoolName} logo={school?.logo_url} />
      {r.cutoff != null && r.aggregate != null && INSIDE[r.label] ? (
        <Card style={{ paddingVertical: 18 }}><H2>{r.label}</H2><Scale you={r.aggregate} cut={r.cutoff} /><Text style={{ fontSize: 15, lineHeight: 21, color: colors.muted }}>{INSIDE[r.label]}</Text></Card>
      ) : degree ? <Card><Check kind={head.kind} title={head.text} /></Card> : null}
      {lines.length > 0 && <Card style={{ paddingVertical: 18, gap: 16 }}><H2>Your check</H2>{lines.map((l, i) => <Check key={i} {...l} />)}</Card>}
      {aid.length > 0 && <><H2>Scholarships here</H2><Rows><Item left={<Circle icon="school-outline" />} title={aid.length === 1 ? aid[0].name : `${aid.length} scholarships at this school`} sub={shortSchool(r.schoolName)} onPress={() => onOpenSchool({ id: school.id, view: 'money' })} /></Rows></>}
      {says.length > 0 && <Fold title="Good to know"><Card>{says.map((t) => <Text key={t} style={styles.body}>{t}</Text>)}</Card></Fold>}
    </Screen>
  )
}
