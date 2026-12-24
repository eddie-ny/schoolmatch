import { thumbUrl } from '../lib/thumb'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useScope } from '../hooks/useScope'
import { useSaved } from '../hooks/useSaved'
import { BackLink, Badge, Gate, PageTitle, Spinner } from '../components/ui'
import { HeartButton, Monogram, ScholarshipCard } from '../components/Cards'
import { forLevel, useSchoolScholarships } from '../hooks/useSchoolScholarships'
import { getProgramGroup } from '../lib/api'
import { variantLabel } from '../lib/variants'
import { needsText } from '../lib/subjectNeeds'
import { averageText } from '../lib/wassceAverage'
import { fullDegreeName } from '../lib/degreeNames'

const SAT = { required: 'Required', optional: 'Optional', not_considered: 'Not considered' }
const money = (n, cur) => `${cur} ${Number(n).toLocaleString()}`

function Fact({ label, children }) {
  if (children == null || children === '') return null
  return (
    <div className="min-w-[7.5rem]">
      <p className="text-xs uppercase tracking-wide text-neutral-500">{label}</p>
      <p className="font-semibold break-words">{children}</p>
    </div>
  )
}

function Row({ label, children }) {
  if (children == null || children === '' || children === false) return null
  return (<><dt className="text-neutral-500">{label}</dt><dd className="break-words">{children}</dd></>)
}

function Block({ title, children }) {
  return (
    <div className="py-4">
      <h3 className="font-semibold">{title}</h3>
      <div className="text-neutral-700 break-words">{children}</div>
    </div>
  )
}

// Plain-language facts for a programme. Only what we hold; each is one short line a student can understand.
function keyFacts(v, masters) {
  const out = []
  if (v.entryQualification) out.push(['What you need', v.entryQualification])
  if (!masters && v.cutoffAggregate != null) out.push(['Last year\'s cut-off', `Aggregate ${v.cutoffAggregate}${v.cutoffYear ? ` (${v.cutoffYear})` : ''}. A lower number is better, so your aggregate must be equal or lower.`])
  else if (!masters && v.cutoffFrom) out.push(['Last year\'s cut-off', `Aggregate ${v.cutoffFrom.cutoffAggregate}${v.cutoffFrom.cutoffYear ? ` (${v.cutoffFrom.cutoffYear})` : ''} for the ${v.cutoffFrom.mode || 'regular'} entry. The school publishes one cut-off for this programme, so use it as a guide.`])
  else if (!masters && (v.level === 'Undergraduate' || v.level === 'Bachelors')) out.push(['Last year\'s cut-off', 'Not available yet. We add it when the school publishes it.'])
  if (!masters && v.requirements?.length) {
    const CORE = ['English Language', 'Core Mathematics', 'Integrated Science', 'Social Studies']
    const g = (r) => (r.minGrade ? ` (${r.minGrade} or better)` : '')
    const core = []
    for (const subj of ['English Language', 'Core Mathematics']) { const r = v.requirements.find((x) => x.subject === subj); if (r) core.push(`${subj}${g(r)}`) }
    const sci = v.requirements.find((x) => x.subject === 'Integrated Science' || x.subject === 'Social Studies')
    if (sci) core.push(`Integrated Science or Social Studies${g(sci)}`)
    const elect = v.requirements.filter((x) => !CORE.includes(x.subject))
    if (core.length) out.push(['Core subjects', core.join(', ')])
    out.push(['Elective subjects', elect.length >= 3 ? elect.map((r) => `${r.subject}${g(r)}`).join(', ')
      : elect.length ? `${elect.map((r) => `${r.subject}${g(r)}`).join(', ')}, and your best other elective${elect.length === 2 ? '' : 's'} to make three`
      : 'Your 3 best electives, any subjects'])
  }
  if (v.minWassceGrade && !v.requirements?.length) out.push(['WASSCE results', `${v.minWassceGrade} or better in your main subjects`])
  if (v.wassceAverage) out.push(['WASSCE results', `You need ${averageText(v.wassceAverage)}`])
  if (!masters && v.subjectNeeds) out.push(['Subjects', v.subjectNeeds.length ? `${needsText(v.subjectNeeds)}, at the level the school asks for` : 'The school sets no subjects'])
  if (masters && v.mastersFormat) out.push(['How you study', v.mastersFormat])
  if (v.minDegreeClass) out.push(['Your first degree', `${v.minDegreeClass} or better`])
  if (v.minGpa != null) out.push(['Minimum GPA', `${v.minGpa.toFixed(2)} out of 4.0`])
  if (masters && v.grePolicy) out.push(['GRE test', v.grePolicy === 'required' ? `You must send a score.${v.minGre ? ` Minimum total ${v.minGre}.` : ''}` : v.grePolicy === 'optional' ? `You can choose to send a score.${v.minGre ? ` Minimum total ${v.minGre} if you do.` : ''}` : 'The school does not use GRE scores.'])
  if (masters && v.credentialEval) out.push(['Degree evaluation (WES)', v.credentialEval === 'required' ? 'The school asks for your degree to be evaluated, for example by WES, before you apply.' : v.credentialEval === 'accepted' ? 'The school accepts an evaluation such as WES but does not require one.' : 'No evaluation needed.'])
  if (v.satPolicy) out.push(['SAT test', v.satPolicy === 'required' ? `You must send a score.${v.satLow != null ? ` Most admitted students score ${v.satLow} to ${v.satHigh ?? v.satLow}.` : ''}` : v.satPolicy === 'optional' ? `You can choose to send a score.${v.satLow != null ? ` Most admitted students who do score ${v.satLow} to ${v.satHigh ?? v.satLow}.` : ''}` : 'The school does not use SAT scores.'])
  const eng = [v.minIelts != null && `IELTS ${v.minIelts}`, v.minToefl != null && `TOEFL ${v.minToefl}`, v.minDuolingo != null && `Duolingo ${v.minDuolingo}`].filter(Boolean)
  if (v.englishTestWaiver || eng.length) out.push(['English test', [v.englishTestWaiver && 'Not needed if you are a Ghanaian citizen.', eng.length && `Otherwise, one of: ${eng.join(' or ')}.`].filter(Boolean).join(' ')])
  if (v.foundationAvailable) out.push(['Foundation year', 'Available if you do not meet the entry grades yet.'])
  if (!out.length) out.push(['Entry requirements', 'Not added yet. Check with the school.'])
  return out
}

// One programme on its own page: facts up top, then entry requirements, fees and the school.
export default function ProgramDetail() {
  const { id } = useParams()
  const { user, access } = useAuth()
  const { to, international } = useScope()
  const saved = useSaved()
  const sch = useSchoolScholarships()
  const [state, setState] = useState({ loading: true, data: null, error: '' })
  const [imgBad, setImgBad] = useState(false)

  // Visitors who are not signed in only see the sign-in prompt, so the programme is not loaded for them (it made 4 database calls, 2 always refused).
  const signedIn = !!user
  useEffect(() => {
    if (!signedIn) return
    let live = true
    setState({ loading: true, data: null, error: '' })
    getProgramGroup(id).then((data) => live && setState({ loading: false, data, error: '' })).catch((e) => live && setState({ loading: false, data: null, error: e.message }))
    return () => { live = false }
  }, [id, signedIn])

  if (!user) return <Gate />
  if (state.loading) return <Spinner />
  const { data } = state
  if (!data || !data.variants.length) return <div className="space-y-3"><BackLink to={to('/programs')}>Back to programs</BackLink><p>{state.error || 'This program could not be found.'}</p></div>

  const { school, variants } = data
  const alt = variants.find((v) => v.cutoffAggregate != null)
  const p = variants[0].cutoffAggregate == null && alt ? { ...variants[0], cutoffFrom: alt } : variants[0]
  const full = access.level === 'full'
  const masters = p.level === 'Masters'
  const atSchool = forLevel(sch.bySchool[p.schoolId], masters)
  const external = atSchool.length ? [] : forLevel(sch.external.filter((x) => !school?.country || !x.country || x.country === school.country), masters).slice(0, 6)
  const feeUsd = variants.find((v) => v.feesUsd != null)?.feesUsd
  // US master's hold the school's average graduate fee (step323), not the price of the programme.
  const feeAvg = !!variants.find((v) => v.feesUsd != null)?.entryNote?.includes("school's average")
  const feeGhs = variants.find((v) => v.feesGhs != null)?.feesGhs
  const feeOther = variants.find((v) => v.feeAmount != null)
  const duration = variants.find((v) => v.durationYears != null)?.durationYears
  const satPolicy = variants.find((v) => v.satPolicy)?.satPolicy
  const where = [school?.city, school?.country].filter(Boolean).join(', ')
  // A plain summary built only from facts we hold, so every programme page has key information.
  const modes = [...new Set(variants.map((v) => v.mode).filter((m) => m && m !== 'Regular'))]
  const summary = [
    `${fullDegreeName(p.name)} is ${/^[aeiou]/i.test(p.level || 'u') ? 'an' : 'a'} ${(p.level || 'undergraduate').toLowerCase()} programme${p.field ? ` in ${p.field}` : ''} at ${school?.name}${where ? ` (${where})` : ''}.`,
    duration != null ? `It takes ${duration} ${duration === 1 ? 'year' : 'years'}.` : '',
    modes.length ? `It can also be studied by ${modes.map((m) => m.toLowerCase()).join(', ')}.` : '',
  ].filter(Boolean).join(' ')

  const abroad = !!school?.country && school.country.toLowerCase() !== 'ghana'
  const crumbs = [[to('/programs'), 'All programmes'], p.field && [`${to('/programs')}?field=${encodeURIComponent(p.field)}`, p.field], school?.country && [null, school.country], school && [to(`/schools/${p.schoolId}`), school.name]].filter(Boolean)

  return (
    <div className="space-y-6">
      <PageTitle title={p.name} />
      <div>
        {/* Hero picture with the programme card floating over it, then the key facts strip over its bottom edge. */}
        <div className="relative rounded-3xl overflow-hidden border border-neutral-200 bg-white">
          {school?.imageUrl && !imgBad
            ? <img src={thumbUrl(school.imageUrl, 960)} alt="" decoding="async" onError={() => setImgBad(true)} className="absolute inset-0 h-full w-full object-cover" />
            : <div className="absolute inset-0 bg-gradient-to-br from-brand-green via-brand-green-soft to-brand-orange-soft" aria-hidden="true" />}
          <div className="relative p-4 md:p-6 pt-40 md:pt-6 pb-8 md:pb-14 md:min-h-[20rem]">
            <div className="bg-white rounded-2xl shadow-lg p-4 md:p-5 space-y-3 md:max-w-[22rem]">
            <div className="flex items-start gap-3">
              <div className="flex flex-wrap gap-2 flex-1">
                {p.level && <Badge>{p.level}</Badge>}
                {p.field && <Badge>{p.field}</Badge>}
              </div>
              <HeartButton active={saved.isSaved({ ...p, variants })} onClick={() => saved.toggleProgram({ ...p, variants })} label={p.name} />
            </div>
            <Link to={to(`/schools/${p.schoolId}`)} className="flex items-center gap-3 hover:underline">
              <Monogram name={school?.name} logo={school?.logoUrl} />
              <span className="min-w-0"><span className="block font-semibold text-sm break-words">{school?.name}</span><span className="block text-xs text-neutral-600">{where}</span></span>
            </Link>
            <h2 className="text-xl md:text-2xl font-extrabold leading-tight break-words">{p.name}</h2>
            {school?.website && <a href={school.website} target="_blank" rel="noreferrer" className="btn btn-orange w-full">Visit school website</a>}
            </div>
          </div>
        </div>
        <div className="relative mx-3 md:mx-6 -mt-3 rounded-2xl border border-neutral-200 bg-white shadow-sm p-4 md:p-5 grid grid-cols-2 md:grid-cols-5 gap-x-6 gap-y-4">
          <Fact label={feeAvg ? 'Average fee per year' : 'Tuition per year'}>{feeUsd != null ? money(feeUsd, 'USD') : feeOther ? money(feeOther.feeAmount, feeOther.feeCurrency) : feeGhs != null ? money(feeGhs, 'GHS') : 'Not added yet'}</Fact>
          <Fact label="Duration">{duration != null ? `${duration} ${duration === 1 ? 'year' : 'years'}` : 'Not added yet'}</Fact>
          <Fact label="Level">{p.level || 'Undergraduate'}</Fact>
          <Fact label="Campus location">{where}</Fact>
          <Fact label="SAT">{satPolicy ? SAT[satPolicy] : abroad ? 'Check the school' : 'Not needed'}</Fact>
        </div>
      </div>

      <nav aria-label="Breadcrumb" className="text-xs text-neutral-500 flex flex-wrap gap-x-1.5 gap-y-1">
        {crumbs.map(([href, label], i) => (
          <span key={label} className="flex items-center gap-1.5">
            {i > 0 && <span aria-hidden="true">&rsaquo;</span>}
            {href ? <Link to={href} className="hover:underline">{label}</Link> : <span>{label}</span>}
          </span>
        ))}
        <span className="flex items-center gap-1.5"><span aria-hidden="true">&rsaquo;</span><span className="text-neutral-700">{p.name}</span></span>
      </nav>

      <div className="grid md:grid-cols-[1fr_20rem] gap-6 items-start">
        <section className="space-y-2 min-w-0">
          <h2 className="text-xl font-bold">About</h2>
          <p className="text-neutral-800 break-words">{summary}</p>
          {school?.description && <p className="text-neutral-700 break-words">{school.description}</p>}
        </section>
        <aside className="rounded-2xl border border-neutral-200 bg-white p-4 space-y-3 shadow-sm">
          <Link to={to(`/schools/${p.schoolId}`)} className="flex items-center gap-3 hover:underline">
            <Monogram name={school?.name} logo={school?.logoUrl} />
            <span className="min-w-0"><span className="block font-semibold text-sm break-words">{school?.name}</span><span className="block text-xs text-neutral-600">{where}</span></span>
          </Link>
          {school?.programCount > 0 && <p className="text-sm text-neutral-600">{school.programCount.toLocaleString()} programmes at this school</p>}
          <Link to={to(`/schools/${p.schoolId}`)} className="btn btn-outline w-full">See the school</Link>
          {(school?.descriptionCredit || school?.imageCredit) && <p className="text-xs text-neutral-500">{[school.descriptionCredit, school.imageCredit].filter(Boolean).join(' | ')}</p>}
        </aside>
      </div>

      {!full ? <Gate text="Subscribe to see entry requirements, fees and chances for this program." /> : (
        <div className="grid md:grid-cols-[12rem_1fr] gap-6 items-start">
          <nav className="hidden md:block sticky top-4 space-y-1 text-sm" aria-label="On this page">
            {[['key', 'Key information'], ['fees', 'Fees and funding']].map(([a, t]) => (
              <a key={a} href={`#${a}`} className="block rounded-lg px-3 py-2 hover:bg-neutral-100">{t}</a>
            ))}
          </nav>
          <div className="space-y-8 min-w-0">
            <section id="key">
              <h2 className="text-xl font-bold mb-2">Key information</h2>
              <div className="divide-y divide-neutral-200">
                {keyFacts(p, masters).map(([h, t]) => <Block key={h} title={h}>{t}</Block>)}
                {variants.length > 1 && (
                  <Block title="Ways to study">
                    <ul className="space-y-1">
                      {variants.map((v) => (
                        <li key={v.id}>{variantLabel(v)}{!masters && v.cutoffAggregate != null ? `: last cut-off ${v.cutoffAggregate}` : ''}</li>
                      ))}
                    </ul>
                  </Block>
                )}
              </div>
              {p.entryNote && (
                <details className="mt-3 rounded-xl border border-neutral-200 p-4">
                  <summary className="cursor-pointer font-semibold">More about this programme</summary>
                  <p className="mt-2 text-neutral-700 whitespace-pre-line break-words">{p.entryNote}</p>
                </details>
              )}
              <Link to={`${to('/eligibility')}?${new URLSearchParams({ program: p.name, level: p.level || '' })}`} className="btn btn-green mt-4">Check if I qualify</Link>
            </section>

            <section id="fees" className="space-y-2">
              <h2 className="text-xl font-bold">Fees and funding</h2>
              <p className="text-neutral-800">{feeAvg ? `About ${money(feeUsd, 'USD')} per year. This is the average for graduate students at ${school?.name}, not the price of this programme. Check with the school.` : feeUsd != null ? `${money(feeUsd, 'USD')} per year.${abroad ? ' This is the price international students usually pay.' : ''}` : feeOther ? `${money(feeOther.feeAmount, feeOther.feeCurrency)} per year${['EUR', 'GBP'].includes(feeOther.feeCurrency) ? '. This is the price international students usually pay.' : ', worked out from the full course fee and the course length.'}` : feeGhs != null ? `${money(feeGhs, 'GHS')} per year.` : 'The fee has not been added yet. Check with the school.'}</p>
              {atSchool.length || external.length
                ? <a href="#scholarships" className="underline text-sm">{atSchool.length ? `See the ${atSchool.length === 1 ? 'scholarship' : `${atSchool.length} scholarships`} at ${school?.name}` : 'See scholarships you can apply for'}</a>
                : <Link to={to('/scholarships')} className="underline text-sm">Look for scholarships</Link>}
            </section>

            {(atSchool.length > 0 || external.length > 0) && (
              <section id="scholarships" className="space-y-3 scroll-mt-24">
                <h2 className="text-xl font-bold">{atSchool.length ? `Scholarships at ${school?.name}` : 'Scholarships you can apply for'}</h2>
                {!atSchool.length && <p className="text-sm text-neutral-600">{school?.name} has none listed yet. These are open to students applying to schools in {school?.country || 'this country'}.</p>}
                <div className="grid sm:grid-cols-2 gap-4">{[...atSchool, ...external].map((x) => <ScholarshipCard key={x.id} s={x} />)}</div>
                <Link to={to('/scholarships')} className="underline text-sm">See all scholarships</Link>
              </section>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
