// TEMPORARY, preview only: does the CDN keep the last good answer when the function fails? Removed in the next commit.
export async function GET(req) {
  const q = new URL(req.url).searchParams
  const bad = Date.now() > Number(q.get('until'))
  if (bad && q.get('fail') === 'throw') throw new Error('test')
  const s = bad ? Number(q.get('fail')) : 200
  const ok = 'public, max-age=0, s-maxage=5' + (q.get('swr') ? `, stale-while-revalidate=${q.get('swr')}` : '') + (q.get('sie') ? `, stale-if-error=${q.get('sie')}` : '')
  return new Response(JSON.stringify({ s, at: Date.now() }), { status: s, headers: { 'content-type': 'application/json', 'cache-control': bad ? 'no-store' : ok } })
}
