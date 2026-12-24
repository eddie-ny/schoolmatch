// Plain-language facts for a programme. Only what we hold: a rule we do not have is left out (Rosan, 22 Dec).
import { needsText } from './subjectNeeds'
import { averageText } from './wassceAverage'
export const SAT = { required: 'Required', optional: 'Optional', not_considered: 'Not used' }
export const money = (n, cur) => `${cur} ${Number(n).toLocaleString()}`

const CORE = ['English Language', 'Core Mathematics', 'Integrated Science', 'Social Studies']
const NUM = ['', 'One', 'Two', 'Three', 'Four']
const and = (list) => list.join(', ').replace(/, ([^,]*)$/, ' and $1')
const or = (list) => list.join(', ').replace(/, ([^,]*)$/, ' or $1')

// [title, text] for each grade a school asks for: "C6 or better", "English Language and Core Mathematics".
function gradeLines(rules) {
  const byGrade = (list) => {
    const m = new Map()
    for (const [name, grade] of list) m.set(grade || '', [...(m.get(grade || '') || []), name])
    return [...m].map(([grade, names]) => [grade ? `${grade} or better` : 'You need', and(names)])
  }
  const each = rules.filter((r) => r.group == null)
  const core = each.filter((r) => CORE.includes(r.subject)).sort((a, b) => CORE.indexOf(a.subject) - CORE.indexOf(b.subject)).map((r) => [r.subject, r.minGrade])
  const electives = each.filter((r) => !CORE.includes(r.subject)).map((r) => [r.subject, r.minGrade])
  const out = [...byGrade(core), ...byGrade(electives)]
  // "Any of" rules: enough of the listed subjects, not all of them.
  const groups = new Map()
  for (const r of rules) if (r.group != null) groups.set(r.group, [...(groups.get(r.group) || []), r])
  let counted = electives.length
  for (const list of groups.values()) {
    const need = Math.max(...list.map((r) => r.need))
    const grades = [...new Set(list.map((r) => r.minGrade).filter(Boolean))]
    counted += need
    out.push([`${NUM[need] || need} of these${grades.length === 1 ? `, ${grades[0]} or better` : ''}`, or(list.map((r) => (grades.length > 1 && r.minGrade ? `${r.subject} (${r.minGrade})` : r.subject)))])
  }
  if (counted < 3) out.push([counted ? `${NUM[3 - counted]} more elective${counted === 2 ? '' : 's'}` : 'Three electives', 'Your best ones, any subject'])
  return out
}

// What a student needs to get in, as [title, text] lines.
export function needs(v, masters) {
  const out = []
  if (v.entryQualification) out.push([v.entryQualification, 'What you must hold already'])
  if (!masters && v.requirements?.length) out.push(...gradeLines(v.requirements))
  if (!masters && v.wassceAlone === false) out.push(['More than WASSCE', 'A foundation year or another qualification first'])
  else if (!masters && !v.requirements?.length) {
    if (v.minWassceGrade) out.push([`${v.minWassceGrade} or better`, 'WASSCE, main subjects'])
    for (const [g, n] of v.wassceCounts || []) out.push([`At least ${n} at ${g}${g === 'A1' ? '' : ' or better'}`, 'WASSCE subjects'])
    if (v.wassceAverage) out.push([`Average of ${v.wassceAverage.grade}`, `WASSCE: ${averageText(v.wassceAverage)}`])
  }
  if (!masters && v.subjectNeeds) out.push(v.subjectNeeds.length ? [needsText(v.subjectNeeds), 'Subjects you need, at the level the school asks for'] : ['No set subjects', 'The school does not ask for certain electives'])
  if (v.minDegreeClass) out.push([v.minDegreeClass, 'First degree, this class or better'])
  if (v.minGpa != null) out.push([`GPA of ${v.minGpa.toFixed(2)}`, 'Out of 4.0, at least'])
  if (masters && v.grePolicy) out.push(['GRE test', v.grePolicy === 'required' ? `You must send a score.${v.minGre ? ` Minimum total ${v.minGre}.` : ''}` : v.grePolicy === 'optional' ? `You can choose to send a score.${v.minGre ? ` Minimum total ${v.minGre} if you do.` : ''}` : 'Not used here'])
  if (masters && v.credentialEval) out.push(['Degree evaluation (WES)', v.credentialEval === 'required' ? 'The school asks for your degree to be evaluated, for example by WES, before you apply.' : v.credentialEval === 'accepted' ? 'Accepted, but not required' : 'Not needed'])
  if (v.satPolicy) out.push([`SAT: ${SAT[v.satPolicy].toLowerCase()}`, v.satPolicy !== 'not_considered' && v.satLow != null ? `Most admitted students score ${v.satLow} to ${v.satHigh ?? v.satLow}` : ''])
  const eng = [v.minIelts != null && `IELTS ${v.minIelts.toFixed(1)}`, v.minToefl != null && `TOEFL ${v.minToefl}`, v.minDuolingo != null && `Duolingo ${v.minDuolingo}`].filter(Boolean)
  if (v.englishTestWaiver) out.push(['No English test', `Not needed if you are a Ghanaian citizen${eng.length ? `. Otherwise ${or(eng)}` : ''}`])
  else if (eng.length) out.push(['One English test', `${or(eng)}${v.minWassceEnglish ? `, or ${v.minWassceEnglish} or better in WASSCE English` : ''}`])
  else if (v.minWassceEnglish) out.push([`${v.minWassceEnglish} or better in English`, 'WASSCE English Language'])
  if (masters && v.mastersFormat) out.push(['How you study', v.mastersFormat])
  if (v.foundationAvailable) out.push(['Foundation year', 'Offered if you do not meet the grades yet'])
  return out
}
