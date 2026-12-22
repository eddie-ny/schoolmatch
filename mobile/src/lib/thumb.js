import { SITE } from './constants'

// Wikimedia only serves thumbnails in set widths. Ask for the smallest one that is big enough, so lists download small images.
const SIZES = [120, 250, 330, 500, 960, 1280, 1920]
const pick = (w) => SIZES.find((s) => s >= w) || 1920

export function thumbUrl(url, width) {
  if (!url || !/^https:\/\/(upload|thumb)\.wikimedia\.org\/wikipedia\/commons\//.test(url)) return url
  const w = pick(width)
  const [path, query] = url.split('?')
  let m = path.match(/^(https:\/\/)(?:upload|thumb)(\.wikimedia\.org\/wikipedia\/commons\/)thumb\/(.+\/[^/]+)\/(\d+)px-([^/]+)$/)
  if (m) return `${m[1]}upload${m[2]}thumb/${m[3]}/${Math.min(w, Number(m[4]))}px-${m[5]}${query ? '?' + query : ''}`
  m = path.match(/^(https:\/\/)(?:upload|thumb)(\.wikimedia\.org\/wikipedia\/commons\/)([0-9a-f]\/[0-9a-f]{2})\/([^/]+\.(?:jpe?g|png|gif|svg))$/i)
  if (m) return `${m[1]}upload${m[2]}thumb/${m[3]}/${m[4]}/${w}px-${m[4]}${/\.svg$/i.test(m[4]) ? '.png' : ''}${query ? '?' + query : ''}`
  return url
}

// What <Image source> needs for a picture from the internet. Wikimedia refuses pictures asked for by the Android app itself (seen on a
// phone 22 Dec 2026), so they come through our own website, which keeps a copy. It only makes the two widths listed in the website's vercel.json.
// Without the Accept header it can answer with a JPEG, which has no transparency: clear logos then turn black. WebP keeps them clear.
export function imageSource(url, width) {
  const uri = thumbUrl(url, width)
  if (!/^https:\/\/(upload|thumb)\.wikimedia\.org\//.test(uri || '')) return { uri }
  return { uri: `${SITE}/_vercel/image?url=${encodeURIComponent(uri)}&w=${width > 256 ? 1080 : 256}&q=80`, headers: { Accept: 'image/webp' } }
}
