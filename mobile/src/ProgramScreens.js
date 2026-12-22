import { useEffect, useMemo, useState } from 'react'
import { Linking, Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { useAuth } from './AuthContext'
import { useSaved } from './SavedContext'
import { useScholarships } from './ScholarshipContext'
import { Check, Empty, Facts, Gate, Head, Heart, ListCard, SchoolTag, isGhana, schoolLine } from './cards'
import * as api from './lib/api'
import { getAccess } from './lib/access'
import { LEVELS, PROGRAMS_PAGE, colors, levelName } from './lib/constants'
import { money, needs } from './lib/programFacts'
import { variantLabel } from './lib/variants'
import { Active, FilterSheet } from './SchoolScreens'
import { Monogram, useDebounced, useMore, usePull } from './SchoolParts'
import { BackLink, Button, Card, Circle, ErrorText, Failed, Fold, H2, Item, Rows, Screen, SearchBox, Spinner, Title, styles, useScope } from './ui'

// The last cut-offs for the programmes on the screen, { id: aggregate }. Ghana only, and only for full access.
export function useCutoffs(ids, on) {
  const [got, setGot] = useState({})
  const key = ids.join(',')
  useEffect(() => {
    if (!on || !key) return undefined
    let live = true
    api.lastCutoffs(key.split(',')).then((x) => live && setGot((cur) => ({ ...cur, ...x }))).catch(() => {})
    return () => { live = false }
  }, [key, on])
  return got
}

// ---------- Programmes tab ----------
const NONE = { country: '', field: '', level: '' }
export function ProgramsList({ initialQ = '', initialField = '', onOpen }) {
  const { user } = useAuth()
  const { scope } = useScope()
  const [f, setF] = useState({ ...NONE, scope, q: initialQ, field: initialField })
  useEffect(() => { setF((cur) => (cur.scope === scope ? cur : { ...cur, scope, country: '', field: '' })) }, [scope])
  const abroad = f.scope === 'intl'
  const [countries, setCountries] = useState([])
  const [fields, setFields] = useState([])
  const [open, setOpen] = useState(false)
  const q = useDebounced(f.q)
  const set = (k) => (v) => setF((cur) => ({ ...cur, [k]: v }))
  useEffect(() => { let live = true; setFields([]); api.listFields(f.scope).then((r) => live && setFields(r)); return () => { live = false } }, [f.scope])
  useEffect(() => { let live = true; if (abroad) api.listCountries('intl').then((r) => live && setCountries(r)); return () => { live = false } }, [abroad])

  const ask = { scope: f.scope, country: f.country, q, field: f.field, level: f.level }
  const list = useMore((offset) => api.searchPrograms({ ...ask, limit: PROGRAMS_PAGE, offset }), JSON.stringify(ask))
  const pull = usePull(list.reload, list.loading)
  const cut = useCutoffs(abroad ? [] : list.rows.map((p) => p.id), getAccess(user).level === 'full')
  const groups = [
    { title: 'Field', value: f.field, onChange: set('field'), options: [...fields].sort((a, b) => (abroad ? Number(b.n) - Number(a.n) : 0)).map((x) => [x.field, x.field]) },
    ...(abroad ? [{ title: 'Country', value: f.country, onChange: set('country'), options: [...countries].sort((a, b) => Number(b.n || 0) - Number(a.n || 0)).map((c) => [c.country, c.country]) }] : []),
    { title: 'Level', value: f.level, onChange: set('level'), options: LEVELS },
  ]
  return (
    <Screen onRefresh={pull.onRefresh} refreshing={pull.refreshing} gap={16}>
      <Title title={f.field || 'Programmes'} />
      <SearchBox value={f.q} onChange={set('q')} placeholder="Search programmes" onFilter={() => setOpen(true)} filtering={!!(f.field || f.level || f.country)} />
      <Active items={[[f.field, () => set('field')('')], [f.country, () => set('country')('')], [f.level && levelName(f.level), () => set('level')('')]]} />
      {list.loading && !list.rows.length ? <Spinner /> : (
        <View style={{ gap: 12, opacity: list.loading ? 0.5 : 1 }}>
          {list.rows.map((p) => (
            <ListCard key={p.id} name={p.name} sub={schoolLine(p.schoolName, p.schoolCity, p.schoolCountry)} logoName={p.schoolName} logo={p.schoolLogo}
              left={cut[p.id] != null ? `Last cut-off ${cut[p.id]}` : levelName(p.level)} right={<SchoolTag schoolId={p.schoolId} />}
              heart={<Heart id={p.id} name={p.name} ids={() => api.programVariantIds(p)} />} onPress={() => onOpen({ id: p.id })} />
          ))}
        </View>
      )}
      <Failed text={list.error} onRetry={list.retry} />
      {!list.loading && !list.error && !list.rows.length && <Empty icon="search-outline" title="No programmes found" text="Try fewer words or clear the filter." />}
      {list.hasMore && !list.error && <Button variant="outline" label="Show more" busy={list.adding} onPress={list.more} />}
      <FilterSheet open={open} onClose={() => setOpen(false)} groups={groups} total={list.total} loading={list.loading} what="programme" onClear={() => setF((c) => ({ ...c, ...NONE }))} />
    </Screen>
  )
}

const years = (n) => `${n} year${n === 1 ? '' : 's'}`
const feeOf = (v) => (v.feesUsd != null ? money(v.feesUsd, 'USD') : v.feeAmount != null ? money(v.feeAmount, v.feeCurrency) : v.feesGhs != null ? money(v.feesGhs, 'GHS') : '')

// ---------- One programme: the numbers, what you need, ways to study, the school ----------
export function ProgramDetail({ id, onBack, onOpenSchool, onCheck }) {
  const { user } = useAuth()
  const saved = useSaved()
  const { bySchool } = useScholarships()
  const [st, setSt] = useState({ loading: true, data: null, error: '' })
  const [tries, setTries] = useState(0)
  useEffect(() => {
    let live = true
    setSt({ loading: true, data: null, error: '' })
    api.getProgramGroup(id).then((data) => live && setSt({ loading: false, data, error: '' })).catch((e) => live && setSt({ loading: false, data: null, error: e.message }))
    return () => { live = false }
  }, [id, tries])
  const { data } = st
  const rules = useMemo(() => (data?.variants?.length ? needs(data.variants[0], data.variants[0].level === 'Masters') : []), [data])

  if (st.loading) return <Screen><BackLink onPress={onBack} /><Spinner /></Screen>
  if (!data || !data.variants.length) return <Screen><BackLink onPress={onBack} /><Failed text={st.error || 'This programme could not be found.'} onRetry={() => setTries((n) => n + 1)} /></Screen>

  const { school, variants } = data
  const p = variants[0]
  const full = getAccess(user).level === 'full'
  const masters = p.level === 'Masters'
  const abroad = !!school?.country && !isGhana(school.country)
  const where = schoolLine(school?.name, school?.city, school?.country)
  const withFee = variants.find((v) => feeOf(v))
  // US master's hold the school's average graduate fee (step323), not the price of the programme.
  const average = withFee?.feesUsd != null && withFee.entryNote?.includes("school's average")
  const withCut = masters ? null : variants.find((v) => v.cutoffAggregate != null)
  const duration = variants.find((v) => v.durationYears != null)?.durationYears
  const aid = (bySchool[p.schoolId] || []).length
  const a = school?.admission || {}
  const says = [[masters ? 'Masters entry' : 'Entry', masters ? a.pg : a.ug], ['English', abroad ? a.english : ''], ['More about this programme', p.entryNote]].filter(([, t]) => t)
  const feeNote = !withFee ? '' : average ? `The fee is the average for graduate students at ${school?.name}, not the price of this programme. Check with the school.`
    : withFee.feesUsd == null && withFee.feeAmount != null && !['EUR', 'GBP'].includes(withFee.feeCurrency) ? 'The fee a year is worked out from the full course fee and the course length.'
    : abroad ? 'The fee is what international students usually pay.' : ''
  const ways = variants.length > 1 ? variants : []

  return (
    <Screen footer={<>
      <Heart big id={p.id} name={p.name} ids={() => variants.map((v) => v.id)} />
      <Button label="Check my chances" onPress={() => onCheck(p, abroad)} style={{ flex: 1 }} />
    </>}>
      <BackLink onPress={onBack} />
      <Head name={p.name} sub={where} logoName={school?.name} logo={school?.logoUrl} />
      <ErrorText>{saved.error}</ErrorText>
      <Facts items={[
        ['cash-outline', withFee && feeOf(withFee), average ? 'Average fees a year' : 'Fees a year'],
        ['checkmark-circle-outline', withCut?.cutoffAggregate, `Last cut-off${withCut && withCut !== p ? `, ${variantLabel(withCut).toLowerCase()}` : ''}`],
        ['time-outline', duration != null ? years(duration) : '', 'To finish'],
        ['school-outline', aid || '', aid === 1 ? 'Scholarship at this school' : 'Scholarships at this school'],
      ]} />
      {!full ? <Gate text="Entry rules, fees and your chances need full access." /> : (
        <>
          {rules.length > 0 && <Card style={{ paddingVertical: 18, gap: 16 }}><H2>What you need</H2>{rules.map(([title, text], i) => <Check key={i} title={title} text={text} />)}</Card>}
          {ways.length > 0 && (
            <>
              <H2>Ways to study</H2>
              <Rows>{ways.map((v) => <Item key={v.id} title={variantLabel(v)} sub={!masters && v.cutoffAggregate != null ? `Cut-off ${v.cutoffAggregate}` : ''} right={<Text style={{ fontSize: 16, fontWeight: '700', color: colors.ink }}>{feeOf(v)}</Text>} />)}</Rows>
            </>
          )}
          {!!feeNote && <Text style={styles.small}>{feeNote}</Text>}
          {says.length > 0 && (
            <Fold title="What the school says" open={!rules.length}>
              <Card>{says.map(([k, t]) => <View key={k} style={{ gap: 2 }}><Text style={styles.label}>{k}</Text><Text style={styles.body}>{t}</Text></View>)}</Card>
            </Fold>
          )}
        </>
      )}
      <Rows>
        <Item left={<Monogram name={school?.name} logo={school?.logoUrl} size={40} />} title={school?.name} sub="See the school" onPress={() => onOpenSchool({ id: p.schoolId })} />
        {!!school?.website && <Item left={<Circle icon="globe-outline" tone="green" size={40} />} title="School website" right={<Ionicons name="open-outline" size={20} color="#77746a" />} onPress={() => Linking.openURL(school.website)} />}
      </Rows>
    </Screen>
  )
}
