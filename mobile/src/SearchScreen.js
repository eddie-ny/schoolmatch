import { useEffect, useMemo, useRef, useState } from 'react'
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import AsyncStorage from '@react-native-async-storage/async-storage'
import * as api from './lib/api'
import { FIELDS, colors } from './lib/constants'
import { useScholarships } from './ScholarshipContext'
import { Monogram, useDebounced } from './SchoolParts'
import { Badge, ErrorText, useScope } from './ui'

// One search box for the whole app (30 Nov 2026, owner's request), opened from the magnifier in the header.
// Works like Instagram's search: type once, then switch between Top, Schools, Programs, Scholarships and Fields.
// It follows the Local/International switch like every other tab (owner, 30 Nov 2026): Local = Ghana only, International = everything else.
const TABS = [['top', 'Top'], ['schools', 'Schools'], ['programs', 'Programs'], ['scholarships', 'Scholarships'], ['fields', 'Fields']]
const RECENT_KEY = 'wemk.search.recent'
const isGhana = (c) => /^ghana$/i.test(String(c || '').trim())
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
  const scholarships = useMemo(() => (ws.length ? rank(sch.rows.filter((s) => (scope === 'local' ? isGhana(s.country) : !isGhana(s.country)) && hit(`${s.name} ${s.funder} ${s.country} ${s.schoolName}`, ws)), (s) => s.name, ws) : []), [sch.rows, dq, scope]) // eslint-disable-line react-hooks/exhaustive-deps
  const sideFields = allFields.filter((f) => f.scope === scope)
  const fields = ws.length ? sideFields.filter((f) => hit(f.field, ws)) : []
  const searching = dq.length >= 2
  const open = (fn) => (x) => { remember(q); fn(x) }

  const schoolRow = (r) => (
    <Row key={`s${r.school.id}`} onPress={() => open(onOpenSchool)({ id: r.school.id, q: dq })}
      left={<Monogram name={r.school.name} logo={r.school.logoUrl} size={44} />}
      title={r.school.name}
      sub={nameScore(r.school.name, ws) === 0 && r.matches?.length ? `Has ${r.matched || r.matches.length} matching program${(r.matched || r.matches.length) === 1 ? '' : 's'}, for example ${r.matches[0].name || r.matches[0]}` : [r.school.city, r.school.country].filter(Boolean).join(', ')}
      tag="School" />
  )
  const programRow = (p) => (
    <Row key={`p${p.id}`} onPress={() => open(onOpenProgram)({ id: p.id })}
      left={<Monogram name={p.schoolName} logo={p.schoolLogo} size={44} />}
      title={p.name} sub={[p.level, p.schoolName, p.schoolCountry].filter(Boolean).join(' · ')} tag="Program" />
  )
  const scholarshipRow = (s) => (
    <Row key={`g${s.id}`} onPress={() => open(onOpenScholarship)({ id: s.id })}
      left={<Circle icon="ribbon" />}
      title={s.name} sub={[s.funder || s.schoolName, s.country].filter(Boolean).join(' · ')} tag={s.fundingType === 'Full' ? 'Fully funded' : 'Scholarship'} />
  )
  const fieldRow = (f) => (
    <Row key={`f${f.scope}${f.field}`} onPress={() => { remember(q); onOpenField(f.field, f.scope) }} left={<Circle icon="pricetag" />} title={f.field}
      sub={`${f.n ? `${Number(f.n).toLocaleString()} programs` : 'Programs in this field'}`} tag={f.scope === 'local' ? 'Ghana' : 'International'} />
  )

  const counts = { schools: st.schoolTotal, programs: st.programTotal, scholarships: scholarships.length, fields: fields.length }
  let body
  if (!searching) {
    body = (
      <View>
        {recent.length > 0 && <Text style={heading}>Recent</Text>}
        {recent.map((r) => (
          <View key={r} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 10 }}>
            <Pressable style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 }} onPress={() => setQ(r)}>
              <Ionicons name="time-outline" size={20} color={colors.muted} /><Text style={{ fontSize: 15, color: colors.ink }}>{r}</Text>
            </Pressable>
            <Pressable onPress={() => forget(r)} hitSlop={10} accessibilityLabel={`Remove ${r}`}><Ionicons name="close" size={18} color={colors.muted} /></Pressable>
          </View>
        ))}
        <Text style={heading}>{scope === 'local' ? 'Browse Ghana programs by field' : 'Browse international programs by field'}</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {(scope === 'local' ? sideFields : [...sideFields].sort((a, b) => Number(b.n || 0) - Number(a.n || 0)).slice(0, 12)).map((f) => (
            <Pressable key={f.field} onPress={() => onOpenField(f.field, scope)} style={{ borderWidth: 1, borderColor: colors.line, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8, backgroundColor: '#fff' }}>
              <Text style={{ fontSize: 14, color: colors.ink }}>{f.field}</Text>
            </Pressable>
          ))}
        </View>
        <Text style={[heading, { fontWeight: '400', color: colors.muted }]}>{`Type at least 2 letters to search ${scope === 'local' ? 'Ghana' : 'international'} schools, programs and scholarships. Use the ${scope === 'local' ? 'LOCAL' : 'INTERNATIONAL'} switch at the top to change sides.`}</Text>
      </View>
    )
  } else if (tab === 'top') {
    const list = [...fields.slice(0, 2).map(fieldRow), ...(st.schools.some((r) => nameScore(r.school.name, ws) > 0) ? st.schools.filter((r) => nameScore(r.school.name, ws) > 0) : st.schools).slice(0, 4).map(schoolRow), ...st.programs.slice(0, 5).map(programRow), ...scholarships.slice(0, 3).map(scholarshipRow)]
    body = list.length ? list : <Empty loading={st.loading || sch.loading} />
  } else {
    const map = { schools: [st.schools, schoolRow], programs: [st.programs, programRow], scholarships: [scholarships.slice(0, 60), scholarshipRow], fields: [fields, fieldRow] }
    const [rows, fn] = map[tab]
    const total = counts[tab]
    body = rows.length ? (
      <View>
        {rows.map(fn)}
        {(tab === 'schools' || tab === 'programs') && total > rows.length && (
          <Text style={{ fontSize: 13, color: colors.muted, paddingVertical: 12 }}>Showing {rows.length} of {total.toLocaleString()}. Add more words to narrow it down.</Text>
        )}
      </View>
    ) : <Empty loading={st.loading || (tab === 'scholarships' && sch.loading)} />
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.page }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingTop: 10 }}>
        <Pressable onPress={onBack} hitSlop={10} accessibilityRole="button" accessibilityLabel="Back"><Ionicons name="arrow-back" size={24} color={colors.ink} /></Pressable>
        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: '#efeee6', borderRadius: 12, paddingHorizontal: 12 }}>
          <Ionicons name="search" size={18} color={colors.muted} />
          <TextInput ref={input} autoFocus value={q} onChangeText={setQ} placeholder={scope === 'local' ? 'Search Ghana schools, programs...' : 'Search schools abroad, programs...'} placeholderTextColor="#8a8a8a"
            style={{ flex: 1, paddingVertical: 10, fontSize: 16, color: colors.ink }} autoCorrect={false} returnKeyType="search" onSubmitEditing={() => remember(q)} />
          {!!q && <Pressable onPress={() => { setQ(''); input.current?.focus() }} hitSlop={10} accessibilityLabel="Clear search"><Ionicons name="close-circle" size={18} color={colors.muted} /></Pressable>}
        </View>
      </View>
      {searching && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, flexShrink: 0, borderBottomWidth: 1, borderColor: colors.line, marginTop: 8 }} contentContainerStyle={{ paddingHorizontal: 8 }}>
          {TABS.map(([k, label]) => {
            const on = k === tab
            const n = counts[k]
            return (
              <Pressable key={k} onPress={() => setTab(k)} accessibilityRole="tab" accessibilityState={{ selected: on }}
                style={{ paddingHorizontal: 12, paddingVertical: 10, borderBottomWidth: 2, borderColor: on ? colors.ink : 'transparent' }}>
                <Text style={{ fontSize: 14, fontWeight: on ? '700' : '500', color: on ? colors.ink : colors.muted }}>{label}{k !== 'top' && !st.loading && n > 0 ? ` ${n > 999 ? '999+' : n}` : ''}</Text>
              </Pressable>
            )
          })}
        </ScrollView>
      )}
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, paddingBottom: 40 }}>
        {!!st.error && <ErrorText>{st.error}</ErrorText>}
        {body}
      </ScrollView>
    </View>
  )
}

function Row({ left, title, sub, tag, onPress }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 }}>
      {left}
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 15, fontWeight: '600', color: colors.ink }} numberOfLines={2}>{title}</Text>
        {!!sub && <Text style={{ fontSize: 13, color: colors.muted }} numberOfLines={1}>{sub}</Text>}
      </View>
      {!!tag && <Badge>{tag}</Badge>}
    </Pressable>
  )
}

const Circle = ({ icon }) => (
  <View style={{ width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.greenSoft }}>
    <Ionicons name={icon} size={20} color={colors.ink} />
  </View>
)

const Empty = ({ loading }) => <Text style={{ fontSize: 15, color: colors.muted, paddingVertical: 16 }}>{loading ? 'Searching...' : 'No results. Try other words.'}</Text>
const heading = { fontSize: 15, fontWeight: '700', color: colors.ink, marginTop: 8, marginBottom: 8 }
