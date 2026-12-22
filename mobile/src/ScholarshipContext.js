import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import * as api from './lib/api'
import { fundingRank } from './lib/scholarshipSections'

// All scholarships, loaded once for the whole app. The Scholarships tab, the school pages and the scholarship tags all read this list.
// schoolNamed: { name in small letters: { id, name, logo_url, city } }, for results that only carry the school's name.
const Ctx = createContext({ rows: [], bySchool: {}, schoolNamed: {}, loading: true, error: '', reload: () => {} })
export const useScholarships = () => useContext(Ctx)

export function ScholarshipProvider({ children }) {
  const [st, setSt] = useState({ rows: [], schools: [], loading: true, error: '' })
  const [n, setN] = useState(0)
  useEffect(() => {
    let live = true
    setSt((s) => ({ ...s, loading: true, error: '' }))
    api.listScholarships().then((r) => live && setSt({ ...r, loading: false, error: '' })).catch((e) => live && setSt({ rows: [], schools: [], loading: false, error: e.message }))
    return () => { live = false }
  }, [n])
  const reload = useCallback(() => setN((x) => x + 1), [])
  const bySchool = useMemo(() => {
    const m = {}
    for (const s of st.rows) if (s.schoolId) (m[s.schoolId] ||= []).push(s)
    for (const k of Object.keys(m)) m[k].sort((a, b) => fundingRank(a.fundingType) - fundingRank(b.fundingType))
    return m
  }, [st.rows])
  const schoolNamed = useMemo(() => Object.fromEntries(st.schools.map((x) => [x.name.toLowerCase(), x])), [st.schools])
  return <Ctx.Provider value={{ ...st, bySchool, schoolNamed, reload }}>{children}</Ctx.Provider>
}

// Narrow a school's scholarships to the level a student is looking at. A scholarship with no level stated is kept.
// masters=null keeps everything.
export function forLevel(list = [], masters) {
  if (masters == null) return list
  return list.filter((s) => {
    const l = String(s.level || '').toLowerCase()
    if (!l) return true
    return masters ? /postgrad|master|\bgraduate/.test(l) : /undergrad|bachelor|first-year/.test(l)
  })
}
