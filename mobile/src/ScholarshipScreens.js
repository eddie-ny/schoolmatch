import { useEffect, useMemo, useState } from 'react'
import { Linking, Text, View } from 'react-native'
import { useAuth } from './AuthContext'
import { Answer, Check, Empty, Funding, Gate, Head, ListCard, isGhana, place } from './cards'
import * as api from './lib/api'
import { getAccess } from './lib/access'
import { buildSections, fundingRank, officialLink } from './lib/scholarshipSections'
import { Monogram, usePull } from './SchoolParts'
import { useScholarships } from './ScholarshipContext'
import { BackLink, Button, Card, Failed, H2, Item, Rows, Screen, SearchBox, Seg, Spinner, Title, styles, useScope } from './ui'

const PAGE = 12
const who = (s) => (s.gender === 'female' ? 'Women only' : s.gender === 'male' ? 'Men only' : '')

// ---------- Scholarships tab ----------
export function ScholarshipsList({ initialFunding = '', onOpen }) {
  const { rows, loading, error, reload } = useScholarships()
  const { scope } = useScope()
  const [funding, setFunding] = useState(initialFunding)
  const [q, setQ] = useState('')
  const [shown, setShown] = useState(PAGE)
  useEffect(() => { setShown(PAGE) }, [scope, funding, q])
  const pull = usePull(reload, loading)

  // Fully funded first, then partial, then the rest. The sort is stable, so the database order holds inside each group.
  const list = useMemo(() => {
    const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean)
    return rows
      .filter((s) => !funding || s.fundingType === funding)
      // Same split as the web (useScope.js, 23 Nov): Ghana, or every other country.
      .filter((s) => (scope === 'local') === isGhana(s.country))
      .filter((s) => { const text = `${s.name} ${s.funder} ${s.schoolName} ${s.country}`.toLowerCase(); return words.every((w) => text.includes(w)) })
      .sort((a, b) => fundingRank(a.fundingType) - fundingRank(b.fundingType))
  }, [rows, funding, scope, q])

  return (
    <Screen onRefresh={pull.onRefresh} refreshing={pull.refreshing} gap={16}>
      <Title title="Scholarships" />
      <SearchBox value={q} onChange={setQ} placeholder="Search scholarships" />
      <Seg value={funding} onChange={setFunding} options={[['', 'All'], ['Full', 'Fully funded'], ['Partial', 'Part funded']]} />
      <Failed text={error} onRetry={reload} />
      {loading && !rows.length ? <Spinner /> : (
        <View style={{ gap: 12 }}>
          {list.slice(0, shown).map((s) => (
            <ListCard key={s.id} name={s.name} sub={scope === 'local' ? s.funder || s.schoolName : place(s.schoolName || s.funder, s.country)} logoName={s.schoolName || s.funder || s.name} logo={s.schoolLogo}
              left={who(s)} right={<Funding type={s.fundingType} />} onPress={() => onOpen({ id: s.id })} />
          ))}
        </View>
      )}
      {!loading && !error && !list.length && <Empty icon="school-outline" title="No scholarships found" text="Try other words or another choice above." />}
      {list.length > shown && <Button variant="outline" label="Show more" onPress={() => setShown((n) => n + PAGE)} />}
    </Screen>
  )
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
// Open or closed, from the date we hold. No date, no line.
function status(deadline) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(deadline || '')
  if (!m) return deadline ? { kind: 'todo', text: deadline } : null
  if (new Date(Number(m[1]), m[2] - 1, Number(m[3]), 23, 59) < new Date()) return { kind: 'todo', text: 'Closed for now' }
  return { kind: 'good', text: `Closes ${Number(m[3])} ${MONTHS[m[2] - 1]} ${m[1]}` }
}
const LEVEL = { Undergraduate: "Bachelor's", Postgraduate: 'Masters and above', 'Undergraduate and postgraduate': "Bachelor's and above", 'Undergraduate and masters': "Bachelor's and Masters", 'First-year tertiary': 'First years' }

// ---------- One scholarship: what you get, who can apply, how to apply ----------
export function ScholarshipDetail({ id, onBack, onOpenSchool }) {
  const { user } = useAuth()
  const [st, setSt] = useState({ loading: true, s: null, error: '' })
  const [tries, setTries] = useState(0)
  useEffect(() => {
    let live = true
    setSt({ loading: true, s: null, error: '' })
    api.getScholarship(id).then((s) => live && setSt({ loading: false, s, error: '' })).catch((e) => live && setSt({ loading: false, s: null, error: e.message }))
    return () => { live = false }
  }, [id, tries])
  const s = st.s
  const sections = useMemo(() => (s ? buildSections(s) : []), [s])

  if (st.loading) return <Screen><BackLink onPress={onBack} /><Spinner /></Screen>
  if (!s) return <Screen><BackLink onPress={onBack} /><Failed text={st.error || 'This scholarship could not be found.'} onRetry={() => setTries((n) => n + 1)} /></Screen>
  const full = getAccess(user).level === 'full'
  const link = officialLink(s.link)
  const when = full ? status(s.deadline) : null
  const fits = full ? [[who(s), 'Who can apply'], [LEVEL[s.level] || s.level, 'Level of study'], [(s.field || '').split('|').map((x) => x.trim()).filter(Boolean).join(', '), 'Field of study'], [s.minAggregate != null ? `Aggregate ${s.minAggregate} or better` : '', 'WASSCE'], [s.minSat != null ? `SAT ${s.minSat} or more` : '', 'SAT score']].filter(([x]) => x) : []

  return (
    <Screen footer={full && link ? <Button label="Official page" icon="open-outline" onPress={() => Linking.openURL(link)} style={{ flex: 1 }} /> : null}>
      <BackLink onPress={onBack} />
      <Head name={s.name} sub={place(s.schoolName || s.funder, isGhana(s.country) ? '' : s.country)} logoName={s.schoolName || s.funder || s.name} logo={s.schoolLogo} />
      {!!(when || s.fundingType !== 'Not stated') && (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
          {when ? <Answer kind={when.kind} text={when.text} /> : <View />}
          <Funding type={s.fundingType} />
        </View>
      )}
      {!full ? <Gate text="Who can apply, the closing date and the official link need full access." /> : (
        <>
          {fits.length > 0 && <Card style={{ paddingVertical: 18, gap: 16 }}><H2>Who it is for</H2>{fits.map(([title, text]) => <Check key={text} title={title} text={text} />)}</Card>}
          {sections.map((sec) => (
            <Card key={sec.key} style={{ paddingVertical: 18, gap: 10 }}>
              <H2>{sec.heading}</H2>
              {sec.items.map((x) => (sec.items.length === 1 ? <Text key={x} style={styles.body}>{x}</Text> : (
                <View key={x} style={{ flexDirection: 'row', gap: 10 }}><Text style={styles.body}>{'•'}</Text><Text style={[styles.body, { flex: 1 }]}>{x}</Text></View>
              )))}
            </Card>
          ))}
          {!sections.length && <Text style={styles.body}>See the official page for who can apply and how.</Text>}
        </>
      )}
      {!!s.schoolId && <Rows><Item left={<Monogram name={s.schoolName} logo={s.schoolLogo} size={40} />} title={s.schoolName} sub="See the school" onPress={() => onOpenSchool({ id: s.schoolId })} /></Rows>}
    </Screen>
  )
}
