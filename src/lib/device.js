// iPhones and iPads cannot install the Android app, so links to /app are hidden there.
export function isIphone() {
  if (typeof navigator === 'undefined') return false
  const ua = navigator.userAgent || ''
  // iPads on iPadOS 13+ report "Macintosh" but have touch.
  return /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)
}
