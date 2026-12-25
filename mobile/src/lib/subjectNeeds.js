// Which elective subjects a programme abroad needs, checked against the student's electives.
// needs comes from programs.subject_needs (step334): null = we do not have the rule, [] = the school sets no subjects,
// otherwise a list of groups such as [{ any: ['Elective Mathematics'], need: 1 }, { any: ['Physics', 'Chemistry'], need: 1 }].
// The same file is on the website (src/lib/subjectNeeds.js) and the same rule is in intl_eligibility(). Change them together.

// Electives that go by another name in the school's rule. Lower case.
const SAME = {
  computing: 'information and communication technology',
  'computer science': 'information and communication technology',
  ict: 'information and communication technology',
  'basic electronics': 'electronics',
  'engineering science': 'engineering',
  literature: 'literature in english',
  art: 'general knowledge in art',
  'graphic design': 'general knowledge in art',
  'picture making': 'general knowledge in art',
  sculpture: 'general knowledge in art',
  ceramics: 'general knowledge in art',
  textiles: 'general knowledge in art',
  'christian religious studies': 'religious studies',
  'islamic religious studies': 'religious studies',
  'physical education and health': 'physical education',
}
const key = (s) => { const k = String(s || '').trim().toLowerCase(); return SAME[k] || k }
const LANGUAGES = ['french', 'arabic', 'spanish', 'german', 'italian', 'portuguese', 'chinese', 'russian', 'japanese']
const ANY_LANGUAGE = 'a foreign language'
// The electives in the words the rules use. Also sent to the database.
export const subjectKeys = (names) => {
  const keys = [...new Set((names || []).map(key).filter(Boolean))]
  return keys.some((k) => LANGUAGES.includes(k)) ? [...keys, ANY_LANGUAGE] : keys
}

const SHORT = { 'Elective Mathematics': 'Elective Maths', 'Further Mathematics': 'Further Maths', 'Information and Communication Technology': 'Computing', 'Literature in English': 'Literature', 'General Knowledge in Art': 'Art', 'A foreign language': 'a foreign language' }
const name = (s) => SHORT[s] || s
const list = (a, word) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} ${word} ${a[a.length - 1]}`)
const NUM = { 2: 'two', 3: 'three' }
const say = (g) => (g.need > 1 ? `${NUM[g.need] || g.need} of ${list(g.any.map(name), 'and')}` : list(g.any.map(name), 'or'))
// "Elective Maths, and Physics or Chemistry"
export const needsText = (needs) => (needs.every((g) => g.any.length === 1) ? list(needs.map(say), 'and') : needs.map(say).join(', and '))

// One line for "Your check". names are the student's electives; with fewer than three we cannot say a subject is missing.
// A course whose subjects we do not have shows no line (Rosan, 25 Dec).
export function subjectCheck(needs, names) {
  const k = 'Subjects'
  if (!needs) return { k, state: 'unknown', missing: true }
  if (!needs.length) return { k, state: 'unknown', missing: true, note: true, ok: true, text: 'No set electives here' }
  const have = subjectKeys(names)
  const lacks = needs.filter((g) => g.any.filter((s) => have.includes(key(s))).length < g.need)
  if (!lacks.length) return { k, state: 'pass', proved: true, text: `You have ${needsText(needs)}` }
  if (have.filter((s) => s !== ANY_LANGUAGE).length < 3) return { k, state: 'unknown', text: `Needs ${needsText(needs)}. Add your electives to check.` }
  return { k, state: 'fail', label: 'Subject missing', short: lacks.length === 1 && lacks[0].any.length === 1 ? `Needs ${name(lacks[0].any[0])}` : 'Needs other subjects', text: `Needs ${needsText(needs)}` }
}

// The same rule, one group for each line: what to have, and whether the student has it. have is null while we cannot say.
export function subjectList(needs, names) {
  const have = subjectKeys(names)
  const enough = have.filter((s) => s !== ANY_LANGUAGE).length >= 3
  return (needs || []).map((g) => {
    const met = g.any.filter((s) => have.includes(key(s))).length >= g.need
    const text = say(g)
    return { text: text.charAt(0).toUpperCase() + text.slice(1), have: met || (enough ? false : null) }
  })
}
