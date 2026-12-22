import { Monogram } from './Cards'

// The short cards on the eligibility results (design approved by the owner, 22 Dec 2026): one answer and one tag each,
// everything else behind a click. The app has the same pieces in mobile/src/IntlEligibilityScreen.js.
export const PAGE = 12 // fills whole rows of 2 or 3
const PATHS = {
  good: <path d="M5 12.500l4.500 4.500L19 7.500" />,
  todo: <><circle cx="12" cy="12" r="8.500" /><path d="M12 7.500V12l3 2" /></>,
  info: <><circle cx="12" cy="12" r="8.500" /><path d="M12 11.500V16M12 8v.01" /></>,
  fail: <path d="M7 7l10 10M17 7L7 17" />,
}
export const TEXT = { good: 'text-[#4a6600]', todo: 'text-[#8f4a00]', info: 'text-neutral-600', fail: 'text-red-700' }
export const SOFT = { good: 'bg-brand-green-soft', todo: 'bg-brand-orange-soft', info: 'bg-neutral-100', fail: 'bg-red-50' }

export const Icon = ({ kind, size = 18 }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2.200" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0">{PATHS[kind]}</svg>
)

export const Answer = ({ kind, text }) => <span className={`inline-flex items-center gap-1.5 text-sm font-semibold ${TEXT[kind]}`}><Icon kind={kind} />{text}</span>

export const Tag = ({ text }) => (
  <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-orange px-2.5 py-1 text-xs font-semibold text-neutral-900 whitespace-nowrap">
    <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M2.500 9.500L12 5l9.500 4.500L12 14z" /><path d="M6.500 11.500V16c1.500 1.500 3.500 2 5.500 2s4-.5 5.500-2v-4.500" /></svg>
    {text}
  </span>
)

const SHORT = { 'United Kingdom': 'UK', 'United States': 'US' }
export const place = (name, country) => [name, SHORT[country] || country].filter(Boolean).join(', ')

// title is the link or button. Give it the class "after:absolute after:inset-0" so the whole card can be clicked.
export function MatchCard({ title, sub, logoName, logo, line, answer, tag, corner }) {
  return (
    <article className="relative h-full flex flex-col gap-3 rounded-2xl bg-white p-4 shadow-[0_1px_3px_rgba(60,50,10,0.12)] hover:shadow-[0_3px_12px_rgba(60,50,10,0.16)] transition-shadow">
      <div className="flex gap-3">
        <Monogram name={logoName} logo={logo} />
        <div className="min-w-0 flex-1">
          <h3 className="text-base md:text-lg font-bold leading-snug break-words">{title}</h3>
          {sub && <p className="text-sm text-neutral-600 mt-0.5">{sub}</p>}
        </div>
        {corner && <div className="relative z-10">{corner}</div>}
      </div>
      {line && <p className="text-sm text-neutral-700">{line}</p>}
      <div className="mt-auto flex flex-wrap items-center justify-between gap-2">{answer}{tag}</div>
    </article>
  )
}

export const MatchGrid = ({ children }) => <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">{children}</div>

export const ShowMore = ({ left, onClick }) => (left > 0 ? <div className="text-center mt-5"><button type="button" className="btn btn-outline min-w-60" onClick={onClick}>Show {Math.min(PAGE, left)} more</button></div> : null)
