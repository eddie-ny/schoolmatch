// Schools that ask for an average WASSCE grade (programs.wassce_average, step337), for example
// { grade: 'C4', of: 5, core: [1], floor: 'E8' }: the best 5 subjects average C4 or better, English (1) always counts, none below E8.
// core: 1 English, 2 Mathematics. The six grades are English, Mathematics, Science or Social Studies, then three electives.
// The same file is in the app (mobile/src/lib/wassceAverage.js) and the same rule is in intl_eligibility(). Change them together.
const SCALE = ['A1', 'B2', 'B3', 'C4', 'C5', 'C6', 'D7', 'E8', 'F9']
const place = (g) => SCALE.indexOf(g) + 1

export function averageMet(rule, grades) {
  const core = rule.core || []
  const used = grades.map((g, i) => ({ mark: place(g), core: core.includes(i + 1) }))
    .sort((a, b) => b.core - a.core || a.mark - b.mark).slice(0, rule.of).map((x) => x.mark)
  return used.reduce((a, b) => a + b, 0) <= place(rule.grade) * rule.of && Math.max(...used) <= (rule.floor ? place(rule.floor) : 9)
}

// "an average of C4 in 5 subjects, with English, none below C6"
export function averageText(rule) {
  const core = (rule.core || []).map((n) => ({ 1: 'English', 2: 'Mathematics' })[n])
  return [`an average of ${rule.grade} in ${rule.of === 6 ? 'your six' : rule.of} subjects`, core.length && `with ${core.join(' and ')}`, rule.floor && (rule.floor === 'E8' ? 'no F9' : `none below ${rule.floor}`)].filter(Boolean).join(', ')
}
