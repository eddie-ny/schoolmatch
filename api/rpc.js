// GET /api/rpc?fn=<name>&a=<json args>: the public search functions, cached by the CDN per exact URL.
// Only these four functions: they return the same answer whoever calls them (checked 8 Dec 2026: no auth.uid,
// has_full_access or is_admin inside, and anon may already call them directly).
import { supabaseFetch, json, failed } from './_supabase.js'

const ALLOWED = new Set(['search_schools', 'search_programs_c', 'program_countries', 'program_fields'])

export async function GET(request) {
  const url = new URL(request.url)
  const fn = url.searchParams.get('fn') || ''
  const raw = url.searchParams.get('a') || '{}'
  if (!ALLOWED.has(fn) || raw.length > 2000) return failed(400, 'Unknown search')
  let args
  try { args = JSON.parse(raw) } catch { return failed(400, 'Bad search') }
  if (!args || typeof args !== 'object' || Array.isArray(args)) return failed(400, 'Bad search')

  try {
    const r = await supabaseFetch(`rpc/${fn}`, { method: 'POST', body: JSON.stringify(args) })
    const body = await r.text()
    // Database trouble is passed on as 502 and not cached; the browser shows its normal "try again" message.
    if (!r.ok) return json(body || JSON.stringify({ message: `HTTP ${r.status}` }), r.status >= 500 ? 502 : r.status, 'no-store')
    return json(body)
  } catch (e) {
    return failed(504, `upstream request timeout (${e.message})`)
  }
}
