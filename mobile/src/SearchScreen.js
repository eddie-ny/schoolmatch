import { useEffect, useMemo, useRef, useState } from 'react'
import { Pressable, Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import AsyncStorage from '@react-native-async-storage/async-storage'
import * as api from './lib/api'
import { Empty, isGhana, place, programLine, schoolLine, shortSchool } from './cards'
import { FIELDS, FIELD_ICONS, colors } from './lib/constants'
import { schoolCategory } from './lib/schoolCategory'
import { useScholarships } from './ScholarshipContext'
import { Monogram, useDebounced } from './SchoolParts'
import { Chip, Circle, ErrorText, H2, Item, Rows, Screen, SearchBox, Spinner, Strip, styles, useScope } from './ui'

// One search box for the whole app (30 Nov 2026, owner's request), opened from Home: type once, then narrow with the chips.
// It follows the Ghana/Abroad switch like every other tab (owner, 30 Nov 2026).
const TABS = [['top', 'All'], ['programs', 'Programmes'], ['schools', 'Schools'], ['scholarships', 'Scholarships']]
const RECENT_KEY = 'wemk.search.recent'
const words = (q) => q.trim().toLowerCase().split(/\s+/).filter(Boolean)
const hit = (text, ws) => ws.every((w) => String(text || '').toLowerCase().includes(w))

// How well a name matches what was typed (30 Nov 2026: "Harv" showed Ghana schools with Post-Harvest programs above Harvard).
// 4 = name starts with the words, 3 = every word starts a word in the name ("Harv" in "Post-Harvest"), 2 = every word is somewhere
// in the name, 0 = only something else matched (for a school: one of its programs). Higher comes first; ties keep the database order.
export function nameScore(name, ws) {
  const n = String(name || '').toLowerCase()
  if (!ws.length) return 0
  if (n.startsWith(ws.join(' '))) return 4
  const starts = n.split(/[^a-z0-9]+/).filter(Boolean)
  if (ws.every((w) => starts.some((x) => x.startsWith(w)))) return 3
  if (ws.every((w) => n.includes(w))) return 2
  return 0
}
const rank = (rows, nameOf, ws) => rows.map((r, i) => ({ r, i, sc: nameScore(nameOf(r), ws) })).sort((a, b) => b.sc - a.sc || a.i - b.i).map((x) => x.r)

export default function SearchScreen({ onBack, onOpenSchool, onOpenProgram, onOpenScholarship, onOpenField }) {
  const [q, setQ] = useState('')
  const [tab, setTab] = useState('top')
  const [recent, setRecent] = useState([])
  const [st, setSt] = useState({ loading: false, schools: [], programs: [], schoolTotal: 0, programTotal: 0, error: '' })
  const dq = useDebounced(q.trim(), 350)
  const { scope } = useScope()
  const sch = useScholarships()
  const input = useRef(null)
  // Field names differ by side (Ghana has 10 groups, abroad has about 44), so load both lists.
  const [allFields, setAllFields] = useState(FIELDS.map((f) => ({ field: f, scope: 'local' })))
  useEffect(() => {
    let live = true
    Promise.all([api.listFields('local'), api.listFields('intl')]).then(([l, i]) => {
      if (!live) return
      const rows = [...l.map((x) => ({ field: x.field, scope: 'local', n: x.n })), ...i.map((x) => ({ field: x.field, scope: 'intl', n: x.n }))].filter((x) => x.field && x.field !== 'Other')
      if (rows.length) setAllFields(rows)
    }).catch(() => {})
    return () => { live = false }
  }, [])

  useEffect(() => { AsyncStorage.getItem(RECENT_KEY).then((v) => setRecent(JSON.parse(v || '[]'))).catch(() => {}) }, [])
  const remember = (term) => {
    const t = term.trim()
    if (!t) return
    const next = [t, ...recent.filter((r) => r.toLowerCase() !== t.toLowerCase())].slice(0, 8)
    setRecent(next)
    AsyncStorage.setItem(RECENT_KEY, JSON.stringify(next)).catch(() => {})
  }
  const forget = (t) => { const next = recent.filter((r) => r !== t); setRecent(next); AsyncStorage.setItem(RECENT_KEY, JSON.stringify(next)).catch(() => {}) }

  // Schools and programs are searched in the database for the chosen side; scholarships and fields are filtered on the phone.
  useEffect(() => {
    if (dq.length < 2) { setSt({ loading: false, schools: [], programs: [], schoolTotal: 0, programTotal: 0, error: '' }); return }
    let live = true
    setSt((s) => ({ ...s, loading: true, error: '' }))
    const safe = (pr) => pr.catch(() => ({ rows: [], total: 0, failed: true }))
    Promise.all([
      safe(api.searchSchools({ scope, q: dq, limit: 40 })),
      safe(api.searchPrograms({ scope, q: dq, limit: 40 })),
    ]).then(([s, p]) => {
      if (!live) return
      const failed = s.failed && p.failed
      setSt({
        loading: false,
        schools: rank(s.rows, (r) => r.school.name, words(dq)), schoolTotal: s.total,
        programs: rank(p.rows, (r) => r.name, words(dq)), programTotal: p.total,
        error: failed ? 'Search did not load. Check your connection and try again.' : '',
      })
    })
    return () => { live = false }
  }, [dq, scope])

  const ws = words(dq)
  // Same split as the Scholarships tab: Local = Ghana only, International = every other country.
  const scholarships = useMemo(() => (ws.length ? rank(sch.rows.filter((s) => (scope === 'local') === isGhana(s.country) && hit(`${s.name} ${s.funder} ${s.country} ${s.schoolName}`, ws)), (s) => s.name, ws) : []), [sch.rows, dq, scope]) // eslint-disable-line react-hooks/exhaustive-deps
  const sideFields = allFields.filter((f) => f.scope === scope)
  const fields = ws.length ? sideFields.filter((f) => hit(f.field, ws)) : []
  const searching = dq.length >= 2
  const open = (fn) => (x) => { remember(q); fn(x) }

  const schoolRow = ({ school: x, matches, matched }) => {
    const n = matched || matches?.length || 0
    return <Item key={x.id} left={<Monogram name={x.name} logo={x.logoUrl} kind={schoolCategory(x)} size={44} />} title={x.name} onPress={() => open(onOpenSchool)({ id: x.id, q: nameScore(x.name, ws) ? '' : dq })}
      sub={nameScore(x.name, ws) === 0 && n ? `${n} matching programme${n === 1 ? '' : 's'}` : [x.city, scope === 'local' ? '' : x.country].filter(Boolean).join(', ')} />
  }
  const programRow = (p) => (
    <Item key={p.id} left={<Monogram name={p.schoolName} logo={p.schoolLogo} size={44} />} title={p.name} onPress={() => open(onOpenProgram)({ id: p.id })}
      sub={[scope === 'local' ? shortSchool(p.schoolName) : schoolLine(p.schoolName, p.schoolCity, p.schoolCountry), p.level !== 'Undergraduate' ? programLine({ level: p.level }) : ''].filter(Boolean).join(', ')} />
  )
  const scholarshipRow = (s) => (
    <Item key={s.id} left={<Monogram name={s.schoolName || s.funder || s.name} logo={s.schoolLogo} size={44} />} title={s.name} onPress={() => open(onOpenScholarship)({ id: s.id })}
      sub={[scope === 'local' ? s.funder || s.schoolName : place(s.schoolName || s.funder, s.country), s.fundingType === 'Full' ? 'Fully funded' : ''].filter(Boolean).join(', ')} />
  )
  const fieldRow = (f) => (
    <Item key={f.field} left={<Circle icon={FIELD_ICONS[f.field] || 'book-outline'} />} title={f.field} onPress={() => { remember(q); onOpenField(f.field, f.scope) }}
      sub={f.n ? `${Number(f.n).toLocaleString()} programmes${scope === 'local' ? ' in Ghana' : ''}` : ''} />
  )

  // Schools whose own name matches come first; ones that only have a matching programme show when no name matches.
  const named = st.schools.filter((r) => nameScore(r.school.name, ws) > 0)
  const all = tab === 'top'
  const groups = [
    ['schools', 'Schools', all ? (named.length ? named : st.programs.length ? [] : st.schools).slice(0, 4) : st.schools, schoolRow, st.schoolTotal],
    ['programs', 'Programmes', all ? st.programs.slice(0, 5) : st.programs, programRow, st.programTotal],
    ['scholarships', 'Scholarships', all ? scholarships.slice(0, 3) : scholarships.slice(0, 60), scholarshipRow, scholarships.length],
  ].filter(([k, , rows]) => rows.length && (all || k === tab))
  const none = !groups.length && !(all && fields.length)
  const popular = scope === 'local' ? sideFields : [...sideFields].sort((a, b) => Number(b.n || 0) - Number(a.n || 0)).slice(0, 12)

  return (
    <Screen gap={16}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginLeft: -8 }}>
        <Pressable onPress={onBack} accessibilityRole="button" accessibilityLabel="Back" style={{ width: 44, height: 52, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="chevron-back" size={24} color={colors.ink} /></Pressable>
        <View style={{ flex: 1 }}><SearchBox inputRef={input} autoFocus value={q} onChange={(v) => { setQ(v); if (!v) input.current?.focus() }} placeholder={scope === 'local' ? 'Search in Ghana' : 'Search abroad'} onSubmit={() => remember(q)} /></View>
      </View>
      {searching && <Strip>{TABS.map(([k, label]) => <Chip key={k} label={label} on={k === tab} onPress={() => setTab(k)} />)}</Strip>}
      <ErrorText>{st.error}</ErrorText>

      {!searching && (
        <>
          {recent.length > 0 && (
            <>
              <H2>Recent</H2>
              <Rows>{recent.slice(0, 5).map((r) => <Item key={r} left={<Ionicons name="time-outline" size={22} color={colors.muted} />} title={r} onPress={() => setQ(r)}
                right={<Pressable onPress={() => forget(r)} hitSlop={14} accessibilityRole="button" accessibilityLabel={`Remove ${r}`}><Ionicons name="close" size={20} color={colors.muted} /></Pressable>} />)}</Rows>
            </>
          )}
          <H2>Fields of study</H2>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 9 }}>{popular.map((f) => <Chip key={f.field} label={f.field} onPress={() => onOpenField(f.field, scope)} />)}</View>
        </>
      )}
      {searching && none && (st.loading || sch.loading ? <Spinner /> : !st.error && <Empty icon="search-outline" title="Nothing found" text="Try other words, or switch between Ghana and Abroad on Home." />)}
      {searching && all && fields.length > 0 && <><H2>Fields</H2><Rows>{fields.slice(0, 2).map(fieldRow)}</Rows></>}
      {searching && groups.map(([k, title, rows, row, total]) => (
        <View key={k} style={{ gap: 12, opacity: st.loading ? 0.5 : 1 }}>
          <H2 link={all && total > rows.length ? 'See all' : ''} onPress={() => setTab(k)}>{title}</H2>
          <Rows>{rows.map(row)}</Rows>
          {!all && total > rows.length && <Text style={styles.small}>Showing {rows.length} of {total.toLocaleString()}. Add more words to narrow it down.</Text>}
        </View>
      ))}
    </Screen>
  )
}
