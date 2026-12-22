// GET /api/picture?url=<wikimedia address>&w=256 or 1080: a Wikimedia logo or photo for the mobile app, as WebP.
// The app can't use /_vercel/image directly: it doesn't say it accepts WebP, so it gets a JPEG, and see-through logos turn black.
const ALLOWED = /^https:\/\/(upload|thumb)\.wikimedia\.org\/wikipedia\//

export async function GET(request) {
  const params = new URL(request.url).searchParams
  const url = params.get('url') || ''
  const w = params.get('w')
  if (!ALLOWED.test(url) || !['256', '1080'].includes(w)) return new Response('Bad request', { status: 400 })
  const r = await fetch(`https://jambaconsult.com/_vercel/image?url=${encodeURIComponent(url)}&w=${w}&q=80`, { headers: { Accept: 'image/webp' } })
  if (!r.ok) return new Response('Picture not available', { status: 502 })
  return new Response(await r.arrayBuffer(), {
    headers: { 'Content-Type': r.headers.get('content-type'), 'Cache-Control': 'public, max-age=2678400, s-maxage=2678400' },
  })
}
