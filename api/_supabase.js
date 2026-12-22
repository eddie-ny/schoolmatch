// Shared by the cached public endpoints in this folder (Vercel does not serve files starting with _ as pages).
// Only the public anon key is used, the same one the browser already has, so these endpoints can read nothing
// a visitor could not read directly. They exist so Vercel's CDN can keep a copy and the database is not asked
// the same question once per visitor (the 7 Dec 2026 outage: about 120 visitors in an hour overloaded it).
const BASE = process.env.VITE_SUPABASE_URL
const KEY = process.env.VITE_SUPABASE_ANON_KEY

// Fresh for 10 minutes on the CDN; after that the old copy is served at once while a new one is fetched.
// If the database is down, the CDN may keep serving the last good copy for up to a day (stale-if-error).
// The browser itself always asks the CDN again (max-age=0), so a staff edit shows on the public site within about 10 minutes.
export const CACHED = 'public, max-age=0, s-maxage=600, stale-while-revalidate=86400, stale-if-error=86400'

export function json(body, status = 200, cache = CACHED) {
  return new Response(typeof body === 'string' ? body : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': cache },
  })
}

// Errors are never cached, so the next request tries the database again.
export const failed = (status, message) => json({ message }, status, 'no-store')

export function supabaseFetch(path, init = {}) {
  if (!BASE || !KEY) throw new Error('Supabase settings missing on the server')
  return fetch(`${BASE}/rest/v1/${path}`, {
    ...init,
    headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json', ...(init.headers || {}) },
    signal: AbortSignal.timeout(20000),
  })
}
