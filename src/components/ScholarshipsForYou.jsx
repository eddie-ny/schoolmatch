import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useSchoolScholarships, forLevel } from '../hooks/useSchoolScholarships'
import { isLocal } from '../hooks/useCatalog'
import { matchScholarship } from '../lib/scholarshipMatch'
import { Answer, MatchCard, MatchGrid, PAGE, ShowMore, Tag, place } from './MatchCard'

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

// Scholarships the student may qualify for, checked against the same answers used for the school results.
// Only rules a scholarship states are used. Scholarships you do not fit or that have closed are left out.
// `me` is { gender, aggregate, sat }. `fields` is the course group(s) the student chose, for scholarships tied to a course.
// `countries` narrows the list to the countries the student picked (none means all).
export default function ScholarshipsForYou({ me, fields, masters, countries = [], scope = 'local' }) {
  const { bySchool, external, schools, loading } = useSchoolScholarships()
  const [shown, setShown] = useState(PAGE)
  const mine = (fields || []).filter(Boolean)
  const rows = useMemo(() => {
    const all = [...Object.values(bySchool).flat(), ...external]
    const order = { meets: 0, unknown: 1 }
    return forLevel(all, masters)
      .filter((s) => (scope === 'local' ? isLocal(s.country) : !isLocal(s.country)) && (!countries.length || countries.includes(s.country)))
      .map((s) => ({ s, m: matchScholarship(s, { ...me, fields: mine }) }))
      .filter((r) => r.m.state === 'meets' || r.m.state === 'unknown')
      .sort((a, b) => order[a.m.state] - order[b.m.state] || Number(!!b.s.field) - Number(!!a.s.field))
  }, [bySchool, external, me, fields, countries, masters, scope])
  if (loading) return null
  const base = scope === 'local' ? '/local' : '/international'
  if (!rows.length) return <p className="text-neutral-600">No open scholarships match your answers yet.</p>
  return (
    <section>
      <h2 className="sr-only">Scholarships you may qualify for</h2>
      <MatchGrid>
        {rows.slice(0, shown).map(({ s, m }) => (
          <MatchCard key={s.id} logoName={s.funder || s.name} logo={schools[s.schoolId]?.logoUrl} sub={place(s.funder, s.country)}
            title={<Link to={`${base}/scholarships/${s.id}`} className="after:absolute after:inset-0">{s.name}</Link>}
            line={[forFields(s.field, mine), closes(s.deadline)].filter(Boolean).join('. ')}
            answer={<Answer kind={m.state === 'meets' ? 'good' : 'info'} text={m.state === 'meets' ? 'You fit' : 'Check the details'} />}
            tag={s.fundingType && s.fundingType !== 'Not stated' ? <Tag text={s.fundingType} /> : null} />
        ))}
      </MatchGrid>
      <ShowMore left={rows.length - shown} onClick={() => setShown((n) => n + PAGE)} />
    </section>
  )
}
