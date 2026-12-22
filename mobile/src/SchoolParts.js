import { useEffect, useRef, useState } from 'react'
import { Image, Text, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { SITE, colors } from './lib/constants'
import { logoFor } from './lib/logos'
import { imageSource } from './lib/thumb'

export function useDebounced(value, ms = 350) {
  const [v, setV] = useState(value)
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t) }, [value, ms])
  return v
}

// Pull down to reload. bump() reloads the screen's data; the spinner shows until `loading` turns false again.
export function usePull(bump, loading) {
  const [pulled, setPulled] = useState(false)
  useEffect(() => { if (!loading) setPulled(false) }, [loading])
  return { onRefresh: () => { setPulled(true); bump() }, refreshing: pulled && loading }
}

// A list that grows with "Show more". load(offset) returns { rows, total }. It starts again when `key` changes, and an answer
// to an older question is thrown away.
export function useMore(load, key, enabled = true) {
  const [st, setSt] = useState({ rows: [], total: 0, loading: enabled, adding: false, error: '' })
  const [tries, setTries] = useState(0)
  const run = useRef(0)
  useEffect(() => {
    if (!enabled) return undefined
    const id = ++run.current
    setSt((s) => ({ ...s, loading: true, adding: false, error: '' }))
    load(0)
      .then((r) => id === run.current && setSt({ rows: r.rows, total: r.total, loading: false, adding: false, error: '' }))
      .catch((e) => id === run.current && setSt({ rows: [], total: 0, loading: false, adding: false, error: e.message }))
    return () => { run.current++ }
  }, [key, tries, enabled]) // eslint-disable-line react-hooks/exhaustive-deps
  const more = () => {
    if (st.loading || st.adding) return
    const id = run.current
    setSt((s) => ({ ...s, adding: true, error: '' }))
    load(st.rows.length)
      .then((r) => id === run.current && setSt((s) => ({ ...s, rows: [...s.rows, ...r.rows], adding: false })))
      .catch((e) => id === run.current && setSt((s) => ({ ...s, adding: false, error: e.message })))
  }
  return { ...st, more, hasMore: st.rows.length > 0 && st.rows.length < st.total, retry: () => (st.rows.length ? more() : setTries((n) => n + 1)), reload: () => setTries((n) => n + 1) }
}

const ICONS = { 'Nursing college': 'heart', 'College of Education': 'school' }
const absolute = (u) => (u && u.startsWith('/') ? SITE + u : u)

// The school's logo when there is one, otherwise a square with its initials (or a shared icon for nursing and education colleges).
export function Monogram({ name, logo, kind, size = 48 }) {
  const [broken, setBroken] = useState(false)
  const url = absolute(logo || logoFor(name))
  const box = { width: size, height: size, borderRadius: size / 4, borderWidth: 1, borderColor: colors.soft, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }
  if ((!url || broken) && ICONS[kind]) {
    return <View style={[box, { backgroundColor: colors.greenSoft }]}><Ionicons name={ICONS[kind]} size={size / 2} color={colors.greenInk} /></View>
  }
  if (url && !broken) {
    return (
      <View style={[box, { backgroundColor: '#fff' }]}>
        <Image source={imageSource(url, 250)} resizeMode="contain" onError={() => setBroken(true)} style={{ width: size - 8, height: size - 8 }} />
      </View>
    )
  }
  const initials = (name || '?').replace(/\(.*?\)/g, '').split(/\s+/).filter((w) => /^[A-Za-z]/.test(w) && !['of', 'for', 'and', 'the'].includes(w.toLowerCase())).slice(0, 3).map((w) => w[0].toUpperCase()).join('')
  return <View style={[box, { backgroundColor: colors.greenSoft }]}><Text style={{ fontWeight: '700', fontSize: size / 3.4, color: colors.ink }}>{initials || '?'}</Text></View>
}
