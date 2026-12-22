import { useContext, useEffect, useState } from 'react'
import { Image, Linking, Pressable, ScrollView, Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useAuth } from './AuthContext'
import { Empty, Facts, Funding, Gate, Head, ListCard, SchoolTag, isGhana, programLine } from './cards'
import * as api from './lib/api'
import { getAccess } from './lib/access'
import { FIELDS, LEVELS, PROGRAMS_PAGE, SCHOOLS_PAGE, colors } from './lib/constants'
import { schoolCategory, schoolCategoryLabel } from './lib/schoolCategory'
import { imageSource } from './lib/thumb'
import { useScholarships } from './ScholarshipContext'
import { Monogram, useDebounced, useMore, usePull } from './SchoolParts'
import { BackLink, Button, Card, Chip, Chips, Circle, Failed, Fold, H2, Item, Rows, Screen, SearchBox, Seg, Sheet, ShellActions, Spinner, Title, styles, useScope } from './ui'

const KINDS = [['', 'All'], ['University', 'Universities'], ['Nursing college', 'Nursing'], ['College of Education', 'Education'], ['Technical University', 'Technical']].map(([value, label]) => ({ value, label }))
const FEW = 12

// The filter that slides up. groups: { title, value, options: [[value, label]], onChange, any }. Every tap changes the list behind it at once.
export function FilterSheet({ open, onClose, groups, onClear, total, loading, what }) {
  const [all, setAll] = useState({})
  return (
    <Sheet open={open} title="Filter" onClose={onClose}
      footer={<><Button variant="outline" label="Clear" onPress={onClear} style={{ width: 104 }} /><Button label={loading ? 'Searching...' : `Show ${total.toLocaleString()} ${what}${total === 1 ? '' : 's'}`} onPress={onClose} style={{ flex: 1 }} /></>}>
      <ScrollView style={{ flexGrow: 0, flexShrink: 1, marginHorizontal: -16 }} contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 6, gap: 14 }}>
        {groups.filter((g) => g.options.length).map((g) => {
          const cut = g.options.length > FEW + 2 && !all[g.title]
          const list = cut ? g.options.filter(([v], i) => i < FEW || v === g.value) : g.options
          return (
            <View key={g.title} style={{ gap: 12 }}>
              <H2>{g.title}</H2>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 9 }}>
                <Chip label="Any" on={!g.value} onPress={() => g.onChange('')} />
                {list.map(([v, label]) => <Chip key={v} label={label} on={g.value === v} onPress={() => g.onChange(g.value === v ? '' : v)} />)}
                {cut && <Chip label={`${g.options.length - list.length} more`} icon="chevron-down" onPress={() => setAll((x) => ({ ...x, [g.title]: true }))} />}
              </View>
            </View>
          )
        })}
      </ScrollView>
    </Sheet>
  )
}

// The filters in use, each with a cross to take it away.
export const Active = ({ items }) => {
  const on = items.filter(([label]) => label)
  if (!on.length) return null
  return <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{on.map(([label, clear]) => <Chip key={label} label={label} on icon="close" onPress={clear} />)}</View>
}

// ---------- Schools tab ----------
const NONE = { country: '', kind: '', field: '', offers: '' }
export function SchoolsList({ onOpen, initialKind = '', initialCountry = '' }) {
  const { scope } = useScope()
  const [f, setF] = useState({ ...NONE, scope, q: '', kind: initialKind, country: initialCountry })
  // Switching Ghana or Abroad clears the filters that only make sense on one side.
  useEffect(() => { setF((cur) => (cur.scope === scope ? cur : { ...cur, ...NONE, scope })) }, [scope])
  const abroad = f.scope === 'intl'
  const [countries, setCountries] = useState([])
  const [open, setOpen] = useState(false)
  const q = useDebounced(f.q)
  const set = (k) => (v) => setF((cur) => ({ ...cur, [k]: v }))
  useEffect(() => { let live = true; if (abroad) api.listCountries('intl').then((r) => live && setCountries(r)); return () => { live = false } }, [abroad])

  const ask = { scope: f.scope, country: f.country, q, field: f.field, level: f.offers, kind: f.kind }
  const list = useMore((offset) => api.searchSchools({ ...ask, limit: SCHOOLS_PAGE, offset }), JSON.stringify(ask))
  const pull = usePull(list.reload, list.loading)
  const offers = LEVELS.slice(0, 4)
  const groups = [
    ...(abroad ? [{ title: 'Country', value: f.country, onChange: set('country'), options: [...countries].sort((a, b) => Number(b.n || 0) - Number(a.n || 0)).map((c) => [c.country, c.country]) }] : [{ title: 'Field', value: f.field, onChange: set('field'), options: FIELDS.map((x) => [x, x]) }]),
    { title: 'Level', value: f.offers, onChange: set('offers'), options: offers },
  ]
  return (
    <Screen onRefresh={pull.onRefresh} refreshing={pull.refreshing} gap={16}>
      <Title title={f.country ? `Schools in ${f.country === 'United States' || f.country === 'United Kingdom' ? 'the ' : ''}${f.country}` : abroad ? 'Schools abroad' : 'Schools'} />
      <SearchBox value={f.q} onChange={set('q')} placeholder={list.total && !f.q ? `Search ${list.total.toLocaleString()} schools` : 'Search schools'} onFilter={() => setOpen(true)} filtering={!!(f.country || f.field || f.offers)} />
      {!abroad && <Chips value={f.kind} options={KINDS} onChange={set('kind')} />}
      <Active items={[[f.country, () => set('country')('')], [f.field, () => set('field')('')], [offers.find(([v]) => v === f.offers)?.[1], () => set('offers')('')]]} />
      {list.loading && !list.rows.length ? <Spinner /> : (
        <View style={{ gap: 12, opacity: list.loading ? 0.5 : 1 }}>
          {list.rows.map(({ school: s, count, matches, matched }) => (
            <ListCard key={s.id} name={s.name} logo={s.logoUrl} kind={schoolCategory(s)} sub={isGhana(s.country) ? s.city : [s.city, f.country ? '' : s.country].filter(Boolean).join(', ')}
              left={matches.length ? `${(matched || matches.length).toLocaleString()} match${(matched || matches.length) === 1 ? '' : 'es'}` : count > 0 ? `${count.toLocaleString()} programme${count === 1 ? '' : 's'}` : ''}
              right={<SchoolTag schoolId={s.id} />} onPress={() => onOpen({ id: s.id, q: matches.length ? f.q : '', field: f.field })} />
          ))}
        </View>
      )}
      <Failed text={list.error} onRetry={list.retry} />
      {!list.loading && !list.error && !list.rows.length && <Empty icon="search-outline" title="No schools found" text="Try fewer words or clear the filter." />}
      {list.hasMore && !list.error && <Button variant="outline" label="Show more" busy={list.adding} onPress={list.more} />}
      <FilterSheet open={open} onClose={() => setOpen(false)} groups={groups} total={list.total} loading={list.loading} what="school" onClear={() => setF((c) => ({ ...c, ...NONE }))} />
    </Screen>
  )
}

// ---------- One school: programmes, scholarships, about ----------
const ADMISSION_ROWS = [['ug', "Bachelor's entry"], ['pg', 'Masters entry'], ['english', 'English'], ['how_to_apply', 'How to apply'], ['deadlines', 'Deadlines'], ['application_fee', 'Application fee'], ['documents', 'Documents']]

export function SchoolDetail({ id, q: q0 = '', field: field0 = '', view: view0 = 'programs', onBack, onOpenProgram }) {
  const { user } = useAuth()
  const insets = useSafeAreaInsets()
  const { openScholarship } = useContext(ShellActions)
  const { bySchool } = useScholarships()
  const full = getAccess(user).level === 'full'
  const [school, setSchool] = useState(undefined)
  const [imgBad, setImgBad] = useState(false)
  const [fields, setFields] = useState([])
  const [view, setView] = useState(view0)
  const [open, setOpen] = useState(false)
  const [f, setF] = useState({ q: q0, field: field0, level: '' })
  const q = useDebounced(f.q)
  const set = (k) => (v) => setF((cur) => ({ ...cur, [k]: v }))

  const [tries, setTries] = useState(0)
  useEffect(() => {
    let live = true
    setSchool(undefined)
    api.getSchool(id).then((s) => live && setSchool(s)).catch(() => live && setSchool(null))
    return () => { live = false }
  }, [id, tries])
  const country = school?.country
  useEffect(() => { let live = true; if (country) api.listFields(isGhana(country) ? 'local' : 'intl').then((r) => live && setFields(r)); return () => { live = false } }, [country])
  const ask = { q, field: f.field, level: f.level }
  const list = useMore((offset) => api.searchPrograms({ scope: 'all', ...ask, school: id, limit: PROGRAMS_PAGE, offset }), JSON.stringify({ id, ...ask }), full)

  if (!school) return <Screen><BackLink onPress={onBack} />{school === undefined ? <Spinner /> : <Failed text="This school did not load." onRetry={() => setTries((n) => n + 1)} />}</Screen>

  const aid = bySchool[school.id] || []
  const a = school.admission || {}
  const where = [school.city, school.country].filter(Boolean).join(', ')
  const credit = [school.descriptionCredit, school.imageCredit, school.logoCredit].filter(Boolean).join(' | ')
  const picture = school.imageUrl && !imgBad
  const rules = ADMISSION_ROWS.filter(([k]) => a[k])
  const site = (u) => u.replace(/^https?:\/\/(www\.)?/, '').replace(/\/.*$/, '')
  const links = [[school.website, 'School website'], [school.admissionLink, 'Admissions page'], [a.ghana_page_link, 'Page for Ghanaian students'], [a.fees_link, 'Fees page']].filter(([u]) => u)
  const kind = schoolCategoryLabel(school)
  const type = school.type ? `${school.type} ${kind.toLowerCase()}` : kind

  const hero = picture ? (
    <View>
      <Image source={imageSource(school.imageUrl, 960)} onError={() => setImgBad(true)} style={{ height: 176 + insets.top, width: '100%', backgroundColor: colors.greenSoft }} resizeMode="cover" accessible={false} />
      <Pressable onPress={onBack} accessibilityRole="button" accessibilityLabel="Back" style={[styles.close, styles.shadow, { position: 'absolute', left: 14, top: insets.top + 8, backgroundColor: '#fff' }]}><Ionicons name="chevron-back" size={23} color={colors.ink} /></Pressable>
      <View style={{ marginTop: -26, height: 60, borderTopLeftRadius: 26, borderTopRightRadius: 26, backgroundColor: colors.page, paddingHorizontal: 16 }}>
        <View style={{ marginTop: -34 }}><Monogram name={school.name} logo={school.logoUrl} kind={schoolCategory(school)} size={72} /></View>
      </View>
    </View>
  ) : null

  return (
    <Screen hero={hero}>
      {picture ? <Title title={school.name} sub={`${type} in ${where}`} size={26} /> : (
        <>
          <BackLink onPress={onBack} />
          <Head name={school.name} sub={where} logo={school.logoUrl} kind={schoolCategory(school)} />
        </>
      )}
      <Seg value={view} onChange={setView} options={[['programs', 'Programmes'], ['money', 'Scholarships'], ['about', 'About']]} />

      {view === 'programs' && (!full ? <Gate text={`${school.programCount.toLocaleString()} programme${school.programCount === 1 ? '' : 's'} here. The list, entry rules and fees need full access.`} /> : (
        <>
          <SearchBox value={f.q} onChange={set('q')} placeholder={`Search ${school.programCount.toLocaleString()} programmes`} onFilter={() => setOpen(true)} filtering={!!(f.field || f.level)} />
          <Active items={[[f.field, () => set('field')('')], [LEVELS.find(([v]) => v === f.level)?.[1], () => set('level')('')]]} />
          {list.loading && !list.rows.length ? <Spinner /> : (
            <View style={{ opacity: list.loading ? 0.5 : 1 }}>
              <Rows>{list.rows.map((p) => <Item key={p.id} title={p.name} sub={programLine(p)} onPress={() => onOpenProgram({ id: p.id })} />)}</Rows>
            </View>
          )}
          <Failed text={list.error} onRetry={list.retry} />
          {!list.loading && !list.error && !list.rows.length && <Empty icon="search-outline" title="No programmes found" text={f.q || f.field || f.level ? 'Try fewer words or clear the filter.' : ''} />}
          {list.hasMore && !list.error && <Button variant="outline" label="Show more" busy={list.adding} onPress={list.more} />}
          <FilterSheet open={open} onClose={() => setOpen(false)} total={list.total} loading={list.loading} what="programme" onClear={() => setF((c) => ({ ...c, field: '', level: '' }))}
            groups={[{ title: 'Field', value: f.field, onChange: set('field'), options: fields.map((x) => [x.field, x.field]) }, { title: 'Level', value: f.level, onChange: set('level'), options: LEVELS }]} />
        </>
      ))}

      {view === 'money' && (aid.length ? (
        <View style={{ gap: 12 }}>
          {aid.map((s) => <ListCard key={s.id} name={s.name} sub={s.funder !== school.name ? s.funder : ''} logoName={school.name} logo={school.logoUrl} left={s.gender === 'female' ? 'Women only' : s.gender === 'male' ? 'Men only' : ''} right={<Funding type={s.fundingType} />} onPress={() => openScholarship({ id: s.id })} />)}
        </View>
      ) : <Empty icon="school-outline" title="None listed here yet" text="Look at all scholarships in the Scholarships tab." />)}

      {view === 'about' && (
        <>
          {!!school.description && <Text style={styles.body}>{school.description}</Text>}
          <Facts items={[['book-outline', school.programCount ? school.programCount.toLocaleString() : '', 'Programmes'], ['school-outline', aid.length || '', aid.length === 1 ? 'Scholarship' : 'Scholarships']]} />
          {full && rules.length > 0 && (
            <Fold title="How to get in, from Ghana">
              <Card>
                {rules.map(([k, label]) => (
                  <View key={k} style={{ gap: 2 }}>
                    <Text style={styles.label}>{label}</Text>
                    <Text style={styles.body}>{a[k]}</Text>
                  </View>
                ))}
                <Text style={styles.small}>From the school's own website{school.admissionChecked ? `, ${school.admissionChecked}` : ''}. Confirm there before you apply.</Text>
              </Card>
            </Fold>
          )}
          <Rows>{links.map(([u, t]) => <Item key={t} left={<Circle icon="globe-outline" tone="green" />} title={t} sub={site(u)} right={<Ionicons name="open-outline" size={20} color="#77746a" />} onPress={() => Linking.openURL(u)} />)}</Rows>
          {!!credit && <Text style={{ fontSize: 13, lineHeight: 18, color: colors.muted }}>{credit}</Text>}
        </>
      )}
    </Screen>
  )
}
