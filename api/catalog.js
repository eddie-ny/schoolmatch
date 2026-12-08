// GET /api/catalog: the public school and scholarship lists (schools_summary, scholarships_summary).
// The same for every visitor, so the CDN keeps it (see _supabase.js). Full details stay behind sign-in and are not here.
import { supabaseFetch, json, failed } from './_supabase.js'

// The API returns at most 1000 rows per request, so read page by page.
async function readAll(view) {
  const rows = []
  let step = 0
  for (let offset = 0; ; offset += step) {
    const r = await supabaseFetch(`${view}?select=*&order=id&limit=1000&offset=${offset}`)
    if (!r.ok) throw Object.assign(new Error(`${view}: HTTP ${r.status}`), { status: r.status })
    const page = await r.json()
    rows.push(...page)
    if (!step) step = page.length
    if (page.length === 0 || page.length < step) return rows
  }
}

export async function GET() {
  try {
    const [schools, scholarships] = await Promise.all([readAll('schools_summary'), readAll('scholarships_summary')])
    return json({ schools, scholarships })
  } catch (e) {
    return failed(502, `Could not load the catalogue (${e.message})`)
  }
}
