// Pieces shared by the Admin page and the Support page.
import { useEffect, useState } from 'react'
import { SUPPORT_PATH } from '../lib/staffPaths'
import { Link } from 'react-router-dom'
import { acceptParent, rejectParent, createParentLink, emailParentLink, cancelInvite, deleteAccount, listArchive, listTrash, purgeArchived, restoreAccount, trashAccount, listPlans, getRate, ownerSetRate, ownerGrantPlan, ownerEndPlan, getAccessBreakdown, getAgeGender, getStudyInterest, getAdminStats, getAdminChart, getAdminInterest, inviteStaff, listInvites, listStaff, setStaffRole, staffCreateStudent, staffUpdateProfile } from '../lib/api'
import { Badge, ConfirmDialog, Field, Spinner } from './ui'
import { checkPhone } from '../lib/phone'

export const ROLE_LABEL = { owner: 'Owner', super_admin: 'Super admin', admin: 'Admin', support: 'Support' }
// owner and super_admin have the same powers (rank 3).
export const ROLE_RANK = { owner: 3, super_admin: 3, admin: 2, support: 1 }

export function accessLabel(u) {
  const now = Date.now()
  const subbed = u.subscription?.status === 'active' && new Date(u.subscription.expiresAt).getTime() > now
  const trial = u.trialEndsAt && new Date(u.trialEndsAt).getTime() > now
  return { subbed, trial, label: subbed ? 'Subscriber' : trial ? 'Trial' : u.trialEndsAt ? 'Expired' : 'No trial' }
}

// Shown to staff who have not finished the authenticator step.
export function NeedMfa({ what }) {
  return (
    <div className="max-w-xl card space-y-3">
      <h1 className="text-xl font-bold">Two-step verification needed</h1>
      <p>The {what} page needs a code from your authenticator app. Turn it on in <Link to="/settings" className="underline">Settings</Link>, then sign out and sign in again and enter your code.</p>
    </div>
  )
}

// ---------- Numbers and chart ----------
function DailyChart({ daily, title, unit = 'day' }) {
  const max = Math.max(1, ...daily.map((d) => d.n))
  const w = 600, h = 140, pad = 4
  const bw = (w - pad * 2) / daily.length
  const total = daily.reduce((s, d) => s + d.n, 0)
  return (
    <figure className="card space-y-2 min-w-0">
      <figcaption className="font-semibold">{title} (total {total}, busiest {unit} {max})</figcaption>
      <svg viewBox={`0 0 ${w} ${h + 18}`} className="w-full h-auto" role="img" aria-label={`${title}. Total ${total}. Busiest ${unit} had ${max}.`}>
        <line x1="0" x2={w} y1={h} y2={h} stroke="currentColor" opacity="0.25" />
        {daily.map((d, i) => {
          const bh = (d.n / max) * (h - 12)
          return (
            <g key={d.day}>
              <title>{`${d.day}: ${d.n}`}</title>
              <rect x={pad + i * bw + 1} y={h - bh} width={Math.max(bw - 2, 1)} height={bh} rx="2" fill="#5E9E4E" />
              {d.n > 0 && <text x={pad + i * bw + bw / 2} y={h - bh - 3} fontSize="11" fontWeight="600" textAnchor="middle" fill="currentColor">{d.n}</text>}
              {i % Math.max(1, Math.round(daily.length / 6)) === 0 && i !== 0 && i !== daily.length - 1 && <text x={pad + i * bw + bw / 2} y={h + 14} fontSize="10" textAnchor="middle" fill="currentColor" opacity="0.6">{String(d.day).slice(5)}</text>}
            </g>
          )
        })}
        <text x="0" y={h + 14} fontSize="10" fill="currentColor" opacity="0.7">{String(daily[0]?.day || '').slice(5)}</text>
        <text x={w} y={h + 14} fontSize="10" textAnchor="end" fill="currentColor" opacity="0.7">{String(daily[daily.length - 1]?.day || '').slice(5)}</text>
      </svg>
    </figure>
  )
}

const MEASURES = [
  { id: 'signups', label: 'New sign-ups' },
  { id: 'subscriptions', label: 'New subscriptions' },
  { id: 'payments', label: 'Payments received' },
  { id: 'saved', label: 'Programmes saved (hearts)' },
]
const PERIODS = [{ d: 7, label: 'Last 7 days' }, { d: 30, label: 'Last 30 days' }, { d: 90, label: 'Last 90 days' }, { d: 180, label: 'Last 6 months' }, { d: 365, label: 'Last year' }]

// Groups days into weeks when the period is long, so the bars stay readable.
function bucket(daily, days) {
  if (days <= 90) return { rows: daily, unit: 'day' }
  const rows = []
  for (let i = 0; i < daily.length; i += 7) {
    const part = daily.slice(i, i + 7)
    rows.push({ day: part[0].day, n: part.reduce((t, x) => t + x.n, 0) })
  }
  return { rows, unit: 'week' }
}

const LEVEL_NAMES = ['Bachelors', 'Masters', 'Diploma', 'Certificate', 'Graduate Certificate']
const LEVEL_ALIAS = { Undergraduate: 'Bachelors' }

// Shows every level, even those nobody has chosen yet, so staff see the zeros too.
function allLevels(rows) {
  const n = Object.fromEntries(LEVEL_NAMES.map((l) => [l, 0]))
  const other = []
  for (const r of rows || []) {
    const k = LEVEL_ALIAS[r.label] || r.label
    if (k in n) n[k] += r.n
    else other.push({ label: k, n: r.n })
  }
  return [...LEVEL_NAMES.map((l) => ({ label: l, n: n[l] })), ...other]
}

function Bars({ title, rows }) {
  const max = Math.max(1, ...rows.map((r) => r.n))
  return (
    <div className="card space-y-2 min-w-0">
      <p className="font-semibold">{title}</p>
      {rows.length === 0 && <p className="text-sm text-neutral-600">Nothing in this period yet.</p>}
      <ul className="space-y-1.5">
        {rows.map((r) => (
          <li key={r.label} className="text-sm">
            <div className="flex justify-between gap-2"><span className="truncate">{r.label}</span><span className="font-semibold">{r.n}</span></div>
            <div className="h-2 rounded-full bg-neutral-100"><div className="h-2 rounded-full bg-brand-green" style={{ width: `${(r.n / max) * 100}%` }} /></div>
          </li>
        ))}
      </ul>
    </div>
  )
}

// A line chart with up to two measures. The second one gets its own scale on the right, so a small count is not flattened by a big one.
function LineChart({ rows, a, b, unit }) {
  const w = 640, h = 220, left = 36, right = b ? 36 : 12, top = 12, bottom = 26
  const nice = (m) => Math.max(1, Math.ceil(m / 4) * 4 || 4)
  const maxA = nice(Math.max(...rows.map((r) => r.a)))
  const maxB = b ? nice(Math.max(...rows.map((r) => r.b))) : 1
  const x = (i) => left + (rows.length <= 1 ? 0 : (i / (rows.length - 1)) * (w - left - right))
  const y = (v, m) => top + (1 - v / m) * (h - top - bottom)
  const path = (k, m) => rows.map((r, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(r[k], m).toFixed(1)}`).join(' ')
  const ticks = [0, 1, 2, 3, 4]
  const step = Math.max(1, Math.round(rows.length / 7))
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-auto" role="img" aria-label={`${a.label}${b ? ` and ${b.label}` : ''} per ${unit}`}>
      {ticks.map((t) => (
        <g key={t}>
          <line x1={left} x2={w - right} y1={y((t / 4) * maxA, maxA)} y2={y((t / 4) * maxA, maxA)} stroke="currentColor" opacity="0.12" />
          <text x={left - 6} y={y((t / 4) * maxA, maxA) + 3} fontSize="10" textAnchor="end" fill="#C0392B">{Math.round((t / 4) * maxA)}</text>
          {b && <text x={w - right + 6} y={y((t / 4) * maxB, maxB) + 3} fontSize="10" fill="#1F5FA8">{Math.round((t / 4) * maxB)}</text>}
        </g>
      ))}
      {rows.map((r, i) => i % step === 0 && <text key={r.day} x={x(i)} y={h - 8} fontSize="10" textAnchor="middle" fill="currentColor" opacity="0.65">{String(r.day).slice(5)}</text>)}
      <path d={path('a', maxA)} fill="none" stroke="#C0392B" strokeWidth="2.5" strokeLinejoin="round" />
      {b && <path d={path('b', maxB)} fill="none" stroke="#1F5FA8" strokeWidth="2.5" strokeLinejoin="round" />}
      {rows.length <= 40 && rows.map((r, i) => (
        <g key={r.day}>
          <title>{`${r.day}: ${a.label} ${r.a}${b ? `, ${b.label} ${r.b}` : ''}`}</title>
          <circle cx={x(i)} cy={y(r.a, maxA)} r="3.5" fill="#C0392B" />
          {b && <circle cx={x(i)} cy={y(r.b, maxB)} r="3.5" fill="#1F5FA8" />}
        </g>
      ))}
    </svg>
  )
}

// A ring with a legend, for how people are split by access.
function Ring({ title, parts }) {
  const total = parts.reduce((t, p) => t + p.n, 0)
  const r = 52, c = 2 * Math.PI * r
  let off = 0
  return (
    <div className="card space-y-3 min-w-0">
      <p className="font-semibold">{title}</p>
      <div className="relative mx-auto w-40 h-40">
        <svg viewBox="0 0 140 140" className="w-full h-full -rotate-90" role="img" aria-label={`${title}. ${parts.map((p) => `${p.label} ${p.n}`).join(', ')}`}>
          <circle cx="70" cy="70" r={r} fill="none" stroke="#EEE" strokeWidth="16" />
          {total > 0 && parts.map((p) => {
            const len = (p.n / total) * c
            const el = <circle key={p.label} cx="70" cy="70" r={r} fill="none" stroke={p.color} strokeWidth="16" strokeDasharray={`${len} ${c - len}`} strokeDashoffset={-off} />
            off += len
            return el
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center"><span className="text-2xl font-bold">{total}</span><span className="text-xs text-neutral-600">total</span></div>
      </div>
      <ul className="space-y-1 text-sm">
        {parts.map((p) => (
          <li key={p.label} className="flex items-center justify-between gap-2"><span className="flex items-center gap-2"><span className="inline-block w-2.5 h-2.5 rounded-full" style={{ background: p.color }} />{p.label}</span><span className="font-semibold">{p.n}</span></li>
        ))}
      </ul>
    </div>
  )
}

// The chart staff can change: what to count (up to two things), and over how long. Beside it, how people are split by access.
// Below it, what students want to study (from their profile) and what they save.
function ChartPanel() {
  const [metric, setMetric] = useState('signups')
  const [metric2, setMetric2] = useState('subscriptions')
  const [days, setDays] = useState(30)
  const [data, setData] = useState(null)
  const [interest, setInterest] = useState(null)
  const [study, setStudy] = useState(null)
  const [access, setAccess] = useState(null)
  const [people, setPeople] = useState(null)
  const [err, setErr] = useState('')
  useEffect(() => {
    let live = true
    setData(null); setErr('')
    Promise.all([getAdminChart(metric, days), metric2 ? getAdminChart(metric2, days) : Promise.resolve(null)])
      .then(([x, y]) => live && setData({ x, y }))
      .catch((e) => live && setErr(e.message))
    return () => { live = false }
  }, [metric, metric2, days])
  useEffect(() => {
    let live = true
    getAdminInterest(days).then((d) => live && setInterest(d)).catch(() => live && setInterest({ byLevel: [], byField: [] }))
    return () => { live = false }
  }, [days])
  useEffect(() => {
    let live = true
    getStudyInterest().then((d) => live && setStudy(d)).catch(() => live && setStudy(null))
    getAccessBreakdown().then((d) => live && setAccess(d)).catch(() => live && setAccess(null))
    getAgeGender().then((d) => live && setPeople(d)).catch(() => live && setPeople(null))
    return () => { live = false }
  }, [])
  const A = MEASURES.find((x) => x.id === metric)
  const B = MEASURES.find((x) => x.id === metric2)
  const p = PERIODS.find((x) => x.d === days)
  let rows = null, unit = 'day'
  if (data) {
    const joined = data.x.map((r, i) => ({ day: r.day, n: r.n, m: data.y ? data.y[i]?.n || 0 : 0 }))
    const g = bucket(joined, days)
    unit = g.unit
    rows = g.rows.map((r) => ({ day: r.day, a: r.n, b: r.m }))
  }
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-3">
        <select className="input !w-auto" value={metric} onChange={(e) => setMetric(e.target.value)} aria-label="First thing to count">
          {MEASURES.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
        </select>
        <select className="input !w-auto" value={metric2} onChange={(e) => setMetric2(e.target.value)} aria-label="Second thing to count">
          <option value="">Nothing to compare</option>
          {MEASURES.filter((x) => x.id !== metric).map((x) => <option key={x.id} value={x.id}>{`Compare with ${x.label.toLowerCase()}`}</option>)}
        </select>
        <select className="input !w-auto" value={days} onChange={(e) => setDays(Number(e.target.value))} aria-label="Time period">
          {PERIODS.map((x) => <option key={x.d} value={x.d}>{x.label}</option>)}
        </select>
      </div>
      <div className="grid lg:grid-cols-[1fr_18rem] gap-3">
        <figure className="card min-w-0 space-y-2">
          <figcaption className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold">Activity per {unit}, {p.label.toLowerCase()}</span>
            <span className="flex items-center gap-3 text-xs">
              <span className="flex items-center gap-1"><span className="inline-block w-3 h-0.5 bg-[#C0392B]" />{A.label}</span>
              {metric2 && <span className="flex items-center gap-1"><span className="inline-block w-3 h-0.5 bg-[#1F5FA8]" />{B.label} (right scale)</span>}
            </span>
          </figcaption>
          {err ? <p className="text-red-700 text-sm" role="alert">{err}</p> : !rows ? <p className="text-sm text-neutral-600">Loading chart...</p> : <LineChart rows={rows} a={A} b={metric2 ? B : null} unit={unit} />}
        </figure>
        {access && <Ring title="People by access" parts={[
          { label: 'Subscribed', n: access.subscribed, color: '#5E9E4E' },
          { label: 'Free trial', n: access.trial, color: '#2F6FB5' },
          { label: 'Trial ended', n: access.expired, color: '#C0392B' },
          { label: 'No trial', n: access.none, color: '#B8892B' },
        ]} />}
      </div>
      {people && (
        <div className="grid md:grid-cols-[1fr_18rem] gap-3">
          <Bars title="People by age (from date of birth)" rows={people.byAge} />
          <Ring title="People by gender (from profiles)" parts={people.byGender.map((r) => ({ ...r, color: { Female: '#C0392B', Male: '#2F6FB5' }[r.label] || '#B8B8B8' }))} />
        </div>
      )}
      <div className="grid md:grid-cols-2 gap-3">
        {study ? <Bars title="What students want to study (from profiles), by level" rows={allLevels(study.byLevel)} /> : <p className="text-sm text-neutral-600">The profile question is not switched on in the database yet.</p>}
        {study && <Bars title="What students want to study (from profiles), by field" rows={study.byField} />}
        {interest && <Bars title={`Programmes saved by level, ${p.label.toLowerCase()}`} rows={allLevels(interest.byLevel)} />}
        {interest && <Bars title={`Programmes saved by field, ${p.label.toLowerCase()} (top 10)`} rows={interest.byField} />}
      </div>
    </div>
  )
}

// Owner only. Customers pay the cedi amount, so this must follow the market. Saving it recomputes every plan's GHS price from its USD price.
function RatePanel() {
  const [rate, setRate] = useState(null)
  const [plans, setPlans] = useState([])
  const [val, setVal] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')
  const load = () => Promise.all([getRate(), listPlans()]).then(([r, p]) => { setRate(r); setPlans(p); setVal(r ? String(r.perUsd) : '') }).catch((e) => setErr(e.message))
  useEffect(() => { load() }, [])
  const n = Number(val)
  const ok = Number.isFinite(n) && n >= 1 && n <= 100
  const preview = (p) => (p.price_usd_cents > 0 && ok ? Math.round((p.price_usd_cents / 100) * n) : null)
  const save = async () => {
    setBusy(true); setErr(''); setMsg('')
    try { await ownerSetRate(n); setMsg('Saved. New prices are live.'); await load() } catch (e) { setErr(e.message) }
    setBusy(false)
  }
  if (!rate) return err ? <p className="text-red-700 text-sm" role="alert">{err}</p> : null
  return (
    <section className="card space-y-3" aria-label="Exchange rate">
      <p className="font-semibold">Exchange rate (admin and above)</p>
      <p className="text-sm text-neutral-600">Prices are in US dollars. Paystack charges cedis at this rate. Set {rate.perUsd.toFixed(2)} on {new Date(rate.updatedAt).toLocaleDateString()}{rate.source ? ` (${rate.source})` : ''}. Check today's rate, for example on tradingeconomics.com/ghana/currency, before saving.</p>
      <div className="flex flex-wrap items-end gap-3">
        <label className="block"><span className="block text-sm font-semibold mb-1">GHS for USD 1</span>
          <input className="input !w-36" inputMode="decimal" value={val} onChange={(e) => setVal(e.target.value.replace(/[^0-9.]/g, '').slice(0, 6))} />
        </label>
        <button className="btn btn-orange" disabled={busy || !ok || n === rate.perUsd} onClick={save}>Save rate</button>
      </div>
      <ul className="grid grid-cols-2 md:grid-cols-4 gap-2 text-sm">
        {plans.filter((p) => p.price_usd_cents > 0).map((p) => (
          <li key={p.id} className="rounded-xl border border-neutral-200 p-2">
            <p className="font-semibold">{p.label}</p>
            <p>USD {p.price_usd_cents / 100}</p>
            <p className="text-neutral-600">now GHS {p.price_minor / 100}{preview(p) != null && preview(p) !== p.price_minor / 100 ? `, after saving GHS ${preview(p)}` : ''}</p>
          </li>
        ))}
      </ul>
      {msg && <p className="text-sm text-green-700" role="status">{msg}</p>}
      {err && <p className="text-sm text-red-700" role="alert">{err}</p>}
    </section>
  )
}

export function StatsPanel({ canRate }) {
  const [s, setS] = useState(null)
  const [err, setErr] = useState('')
  useEffect(() => { getAdminStats().then(setS).catch((e) => setErr(e.message)) }, [])
  if (err) return <p className="text-red-700 text-sm" role="alert">{err}</p>
  if (!s) return <p className="text-sm text-neutral-600">Loading numbers...</p>
  const tiles = [
    ['Users', s.total], ['On free trial', s.onTrial], ['Subscribers', s.subscribers],
    ['Under 18', s.minors], ['Waiting for a parent', s.waitingParent],
  ]
  return (
    <section className="space-y-3" aria-label="Numbers">
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {tiles.map(([label, n], i) => (
          <div key={label} className={`card !p-4 border-l-4 ${['border-l-[#C0392B]', 'border-l-[#2F6FB5]', 'border-l-[#5E9E4E]', 'border-l-[#B8892B]', 'border-l-[#6B4FA0]'][i % 5]}`}>
            <p className="text-2xl font-bold">{n}</p>
            <p className="text-sm text-neutral-600">{label}</p>
          </div>
        ))}
      </div>
      <ChartPanel />
      {canRate && <RatePanel />}
    </section>
  )
}

// ---------- Paging ----------
export const PAGE_SIZE = 25
export function Pager({ page, total, size = PAGE_SIZE, onPage }) {
  const pages = Math.max(1, Math.ceil(total / size))
  if (pages <= 1) return null
  return (
    <nav className="flex items-center justify-between gap-3 text-sm" aria-label="Pages">
      <button className="btn btn-outline !min-h-11" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</button>
      <span>Page {page} of {pages}</span>
      <button className="btn btn-outline !min-h-11" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next</button>
    </nav>
  )
}

// ---------- Sign-ups ----------
function AddStudent({ onDone }) {
  const empty = { fullName: '', phone: '', email: '', dateOfBirth: '', gender: '', parentName: '', parentPhone: '', parentEmail: '' }
  const [open, setOpen] = useState(false)
  const [f, setF] = useState(empty)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [made, setMade] = useState(null)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const minor = f.dateOfBirth && new Date(f.dateOfBirth) > new Date(new Date().setFullYear(new Date().getFullYear() - 18))
  const submit = async (e) => {
    e.preventDefault()
    setErr('')
    const ph = checkPhone(f.phone)
    if (ph.error) return setErr(ph.error)
    const pp = f.parentPhone.trim() ? checkPhone(f.parentPhone) : { value: '' }
    if (pp.error) return setErr('Parent or guardian phone: ' + pp.error)
    setBusy(true)
    try {
      setMade(await staffCreateStudent({ ...f, phone: ph.value, parentPhone: pp.value }))
      setF(empty)
      onDone()
    } catch (x) { setErr(x.message) }
    setBusy(false)
  }
  if (!open) return <button className="btn btn-outline" onClick={() => setOpen(true)}>Add student</button>
  return (
    <div className="card space-y-3 max-w-xl">
      <h3 className="font-bold">Create an account for a student</h3>
      <p className="text-sm text-neutral-600">Use this only to help a student who cannot sign up themselves. The account gets a temporary password that is shown once. It does not include a subscription.</p>
      {made ? (
        <div className="space-y-2 text-sm" role="status">
          <p className="font-semibold">Account created. Give these to the student and ask them to change the password in Settings.</p>
          <p>Email: <span className="break-all font-mono">{made.email}</span></p>
          <p>Temporary password: <span className="font-mono">{made.password}</span></p>
          <p className="text-neutral-600">This password is not shown again.</p>
          <button className="btn btn-outline" onClick={() => { setMade(null); setOpen(false) }}>Done</button>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-3">
          <Field label="Full name"><input className="input" value={f.fullName} onChange={set('fullName')} required /></Field>
          <Field label="Email"><input className="input" type="email" value={f.email} onChange={set('email')} required /></Field>
          <Field label="Phone"><input className="input" type="tel" inputMode="tel" maxLength={18} placeholder="024 123 4567" value={f.phone} onChange={set('phone')} required /></Field>
          <Field label="Date of birth"><input className="input" type="date" value={f.dateOfBirth} onChange={set('dateOfBirth')} required /></Field>
          <Field label="Gender">
            <select className="input" value={f.gender} onChange={set('gender')} required>
              <option value="">Select</option>
              <option value="female">Female</option>
              <option value="male">Male</option>
            </select>
          </Field>
          {minor && (
            <>
              <p className="text-sm text-neutral-600">Under 18: a parent or guardian must confirm before this student gets full access.</p>
              <Field label="Parent or guardian name"><input className="input" value={f.parentName} onChange={set('parentName')} required /></Field>
              <Field label="Parent or guardian phone"><input className="input" type="tel" inputMode="tel" maxLength={18} placeholder="024 123 4567" value={f.parentPhone} onChange={set('parentPhone')} /></Field>
              <Field label="Parent or guardian email"><input className="input" type="email" value={f.parentEmail} onChange={set('parentEmail')} required /></Field>
            </>
          )}
          {err && <p className="text-red-700 text-sm" role="alert">{err}</p>}
          <div className="flex gap-3">
            <button className="btn btn-orange" disabled={busy}>{busy ? 'Creating...' : 'Create account'}</button>
            <button type="button" className="btn btn-outline" onClick={() => setOpen(false)}>Cancel</button>
          </div>
        </form>
      )}
    </div>
  )
}

export function EditStudent({ u, onClose, onSaved }) {
  const [name, setName] = useState(u.fullName || '')
  const [phone, setPhone] = useState(u.phone || '')
  const [err, setErr] = useState('')
  const save = async (e) => {
    e.preventDefault()
    setErr('')
    const ph = checkPhone(phone)
    if (ph.error) return setErr(ph.error)
    try { await staffUpdateProfile(u.id, name, ph.value); onSaved() } catch (x) { setErr(x.message) }
  }
  return (
    <form onSubmit={save} className="card space-y-3 max-w-xl" aria-label="Edit student">
      <h3 className="font-bold">Edit {u.email}</h3>
      <Field label="Full name"><input className="input" value={name} onChange={(e) => setName(e.target.value)} required /></Field>
      <Field label="Phone"><input className="input" type="tel" inputMode="tel" maxLength={18} placeholder="024 123 4567" value={phone} onChange={(e) => setPhone(e.target.value)} required /></Field>
      {err && <p className="text-red-700 text-sm" role="alert">{err}</p>}
      <div className="flex gap-3">
        <button className="btn btn-orange">Save</button>
        <button type="button" className="btn btn-outline" onClick={onClose}>Cancel</button>
      </div>
    </form>
  )
}

// Owner only. Gives a plan (adds time if they still have some, restarts it if it has expired) or ends it.
export function PlanPanel({ u, onClose, onDone }) {
  const [plans, setPlans] = useState([])
  const [plan, setPlan] = useState('1m')
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const [err, setErr] = useState('')
  useEffect(() => { listPlans().then(setPlans).catch((e) => setErr(e.message)) }, [])
  const now = Date.now()
  const live = u.subscription?.status === 'active' && new Date(u.subscription.expiresAt).getTime() > now
  const run = async (fn, ok) => {
    setBusy(true); setErr(''); setMsg('')
    try { const r = await fn(); setMsg(ok(r)); onDone() } catch (e) { setErr(e.message) }
    setBusy(false)
  }
  return (
    <div className="card space-y-3" role="group" aria-label={`Plan for ${u.fullName}`}>
      <p className="font-semibold">Plan for {u.fullName}</p>
      <p className="text-sm text-neutral-600">
        {live ? `Current plan: ${u.subscription.plan}, ends ${new Date(u.subscription.expiresAt).toLocaleDateString()}.` : u.subscription ? `Last plan: ${u.subscription.plan} (${u.subscription.status}), ended ${new Date(u.subscription.expiresAt).toLocaleDateString()}.` : 'No plan yet.'}
      </p>
      <div className="grid sm:grid-cols-2 gap-3">
        <label className="block"><span className="block text-sm font-semibold mb-1">Plan to give</span>
          <select className="input" value={plan} onChange={(e) => setPlan(e.target.value)}>
            {plans.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
          </select>
        </label>
        <label className="block"><span className="block text-sm font-semibold mb-1">Reason (kept in the activity log)</span>
          <input className="input" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="For example paid by bank transfer" />
        </label>
      </div>
      <p className="text-xs text-neutral-600">{live ? 'This adds the time to the end of their current plan.' : 'Their plan is not running, so this starts a new plan from now.'}</p>
      {msg && <p className="text-sm text-green-700" role="status">{msg}</p>}
      {err && <p className="text-sm text-red-700" role="alert">{err}</p>}
      <div className="flex flex-wrap gap-2">
        <button className="btn btn-orange" disabled={busy} onClick={() => run(() => ownerGrantPlan(u.id, plan, reason), (d) => `Done. Plan runs until ${new Date(d).toLocaleDateString()}.`)}>{live ? 'Add this plan' : u.subscription ? 'Reactivate with this plan' : 'Give this plan'}</button>
        {live && <button className="btn btn-outline !border-red-300 text-red-700" disabled={busy} onClick={() => run(() => ownerEndPlan(u.id, reason), () => 'Plan ended.')}>End plan now</button>}
        <button className="btn btn-outline" onClick={onClose}>Close</button>
      </div>
    </div>
  )
}

export function SignupsSection({ users: allUsers, reload }) {
  // Someone who never confirmed their email cannot sign in, so they are not "Active".
  const accountBadge = (u) => (u.unconfirmed
    ? <Badge tone="orange">Unconfirmed</Badge>
    : <Badge tone={u.disabled ? 'orange' : 'green'}>{u.disabled ? 'Inactive' : 'Active'}</Badge>)
  const [q, setQ] = useState('')
  const needle = q.trim().toLowerCase()
  const found = needle ? allUsers.filter((u) => `${u.fullName || ''} ${u.email || ''}`.toLowerCase().includes(needle)) : allUsers
  const [page, setPage] = useState(1)
  useEffect(() => { setPage(1) }, [needle])
  const users = found.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
  const done = () => { reload && reload() }
  return (
    <section className="space-y-3">
      <h2 className="text-xl font-bold">People ({found.length}{needle ? ` of ${allUsers.length}` : ''})</h2>
      <p className="text-sm text-neutral-600">Click a name to open that person's page. Edit, plan, refund, disable and delete are there.</p>
      <div className="flex flex-wrap items-start gap-4">
        <input className="input flex-1 min-w-[16rem] max-w-xl" type="search" placeholder="Search students and staff by name or email" aria-label="Search people" value={q} onChange={(e) => setQ(e.target.value)} />
        {reload && <AddStudent onDone={done} />}
      </div>
      <ul className="md:hidden space-y-3" aria-label="Sign-ups">
        {users.map((u) => {
          const { subbed, trial, label } = accessLabel(u)
          return (
            <li key={u.id} className="card space-y-1 text-sm">
              <p className="font-semibold break-words"><Link to={u.id} className="underline">{u.fullName || u.email}</Link>{u.isMinor && ' (under 18)'} {u.staffRole && <Badge tone="green">{ROLE_LABEL[u.staffRole]}</Badge>}</p>
              <p className="break-all">{u.email}</p>
              <p>{u.phone}</p>
              <p className="flex flex-wrap items-center gap-2">
                <Badge tone={subbed || trial ? 'green' : 'orange'}>{label}</Badge>
                {accountBadge(u)}
                <span className="text-neutral-600">{u.profileComplete ? 'Profile complete' : 'Profile incomplete'}</span>
              </p>
            </li>
          )
        })}
        {users.length === 0 && <li className="card text-sm text-neutral-500">No one found.</li>}
      </ul>
      <div className="hidden md:block overflow-x-auto card !p-0">
        <table className="w-full text-sm">
          <thead className="text-left bg-neutral-50">
            <tr><th className="p-3 min-w-[12rem]">Name</th><th className="p-3 min-w-[14rem]">Email</th><th className="p-3 whitespace-nowrap">Phone</th><th className="p-3">Access</th><th className="p-3">Profile</th><th className="p-3">Account</th></tr>
          </thead>
          <tbody>
            {users.map((u) => {
              const { subbed, trial, label } = accessLabel(u)
              return (
                <tr key={u.id} className="border-t border-neutral-200">
                  <td className="p-3 align-top">
                    <p className="font-semibold break-words"><Link to={u.id} className="underline">{u.fullName || u.email}</Link>{u.isMinor && ' (under 18)'}</p>
                    {u.staffRole && <div className="mt-1"><Badge tone="green">{ROLE_LABEL[u.staffRole]}</Badge></div>}
                  </td>
                  <td className="p-3 align-top break-all">{u.email}</td>
                  <td className="p-3 align-top whitespace-nowrap">{u.phone}</td>
                  <td className="p-3 align-top"><Badge tone={subbed || trial ? 'green' : 'orange'}>{label}</Badge></td>
                  <td className="p-3 align-top">{u.profileComplete ? 'Complete' : 'Incomplete'}</td>
                  <td className="p-3 align-top">{accountBadge(u)}</td>
                </tr>
              )
            })}
            {users.length === 0 && <tr><td className="p-3 text-neutral-500" colSpan={6}>No one found.</td></tr>}
          </tbody>
        </table>
      </div>
      <Pager page={page} total={found.length} onPage={setPage} />
    </section>
  )
}

// ---------- Waiting for a parent or guardian ----------
// Support: create link and send link. Admins and super admins also get Accept.
export function ParentsSection({ pending: allPending, canAccept, reload }) {
  const [pg, setPg] = useState(1)
  const pending = allPending.slice((pg - 1) * PAGE_SIZE, pg * PAGE_SIZE)
  const [link, setLink] = useState(null) // { name, url, phone, email }
  const [err, setErr] = useState('')
  const [acceptTarget, setAcceptTarget] = useState(null)
  const [rejectTarget, setRejectTarget] = useState(null)
  const [emailTarget, setEmailTarget] = useState(null)
  const [sentTo, setSentTo] = useState('')

  const sendEmail = async () => {
    const t = emailTarget
    setEmailTarget(null); setErr(''); setSentTo('')
    try { const to = await emailParentLink(t.studentId); setSentTo(`Email sent to ${to} for ${t.studentName}. Any older link has stopped working.`); setLink(null); reload() } catch (e) { setErr(e.message) }
  }

  const makeLink = async (x) => {
    setErr('')
    try {
      const url = await createParentLink(x.studentId)
      setLink({ name: x.studentName, parent: x.parentName, url, phone: x.parentPhone, email: x.parentEmail })
      reload()
    } catch (e) { setErr(e.message) }
  }
  const reject = async () => {
    const t = rejectTarget
    setRejectTarget(null); setErr(''); setSentTo('')
    try { await rejectParent(t.studentId); setSentTo(`Request for ${t.studentName} removed. Their account stays limited.`); setLink(null); reload() } catch (e) { setErr(e.message) }
  }
  const accept = async () => {
    const t = acceptTarget
    setAcceptTarget(null)
    try { await acceptParent(t.studentId); reload() } catch (e) { setErr(e.message) }
  }

  const message = link ? `Hello ${link.parent || ''}. ${link.name} signed up on Jamba and needs a parent or guardian to confirm. Please open this link once to confirm. It expires in 7 days: ${link.url}` : ''
  const mail = link
    ? `mailto:${link.email}?subject=${encodeURIComponent('Please confirm your child\'s Jamba account')}&body=${encodeURIComponent(message)}`
    : ''

  const Buttons = ({ x, full }) => (
    <div className={`flex flex-wrap gap-2 ${full ? '' : 'justify-start'}`}>
      {x.parentEmail && <button className={`btn btn-orange !min-h-11 !py-1 ${full ? 'flex-1' : '!w-32'}`} onClick={() => setEmailTarget(x)} title="Cancels any link sent before">Email parent</button>}
      <button className={`btn btn-outline !min-h-11 !py-1 ${full ? 'flex-1' : '!w-32'}`} onClick={() => makeLink(x)} title="Cancels any link sent before">Create link</button>
      {canAccept && <button className={`btn btn-green !min-h-11 !py-1 ${full ? 'flex-1' : '!w-32'}`} onClick={() => setAcceptTarget(x)}>Accept</button>}
      {canAccept && <button className={`btn btn-outline !min-h-11 !py-1 !border-red-300 !text-red-700 ${full ? 'flex-1' : '!w-32'}`} onClick={() => setRejectTarget(x)}>Reject</button>}
    </div>
  )

  return (
    <section className="space-y-3">
      <h2 className="text-xl font-bold">Waiting for a parent or guardian ({pending.length})</h2>
      <p className="text-sm text-neutral-600">
        Phone the parent on the number below and make sure you are speaking to them. Email parent sends them an email from Jamba that explains why they got it and asks them to press a confirm link. Create link gives you the link to send yourself by WhatsApp or SMS. A link works once and expires in 7 days.
        Under-18 students' parents also get this email automatically when the student finishes signing up, so check the parent email is not the student's own before trusting it.
        Creating a new link cancels the old one, so you can make another if the parent says it did not arrive. Every link is recorded in the activity log.
        {canAccept && ' Accept opens the student\'s account right away. Use it only after you have spoken to the parent. Reject removes the request from this list (for tests, or when the person is not the parent): the student\'s account stays limited and any link stops working. To remove a test account completely, delete the account itself.'}
      </p>
      {err && <p className="text-red-700 text-sm" role="alert">{err}</p>}
      {sentTo && <p className="text-sm text-green-800" role="status">{sentTo}</p>}
      <ConfirmDialog
        open={!!emailTarget}
        title="Email the parent?"
        text={emailTarget ? `Jamba will email ${emailTarget.parentName || 'the parent'} at ${emailTarget.parentEmail}, explain that ${emailTarget.studentName} signed up and is under 18, and ask them to confirm with a new link. Any older link stops working, so tell the parent to use only the newest email. This is recorded in the activity log.` : ''}
        confirmLabel="Send email"
        onConfirm={sendEmail}
        onCancel={() => setEmailTarget(null)}
      />
      <ConfirmDialog
        open={!!rejectTarget}
        title="Reject this request?"
        text={rejectTarget ? `${rejectTarget.studentName} leaves this list and their account stays limited. Any link sent to ${rejectTarget.parentName || 'the parent'} stops working. This is recorded in the activity log.` : ''}
        confirmLabel="Reject"
        onConfirm={reject}
        onCancel={() => setRejectTarget(null)}
      />
      <ConfirmDialog
        open={!!acceptTarget}
        title="Accept this confirmation?"
        text={acceptTarget ? `${acceptTarget.studentName} will get full access now. Only do this after you have spoken to ${acceptTarget.parentName || 'the parent'} on ${acceptTarget.parentPhone || 'their phone'}. This is recorded in the activity log.` : ''}
        confirmLabel="Accept"
        onConfirm={accept}
        onCancel={() => setAcceptTarget(null)}
      />
      {link && (
        <div className="card space-y-3 border-brand-green" role="status">
          <p className="font-semibold">Link for the parent of {link.name}</p>
          <input className="input text-xs" readOnly value={link.url} onFocus={(e) => e.target.select()} aria-label="Confirmation link" />
          <div className="flex flex-wrap gap-2">
            {link.email
              ? <a className="btn btn-orange !min-h-11 !py-1" href={mail}>Send link</a>
              : <p className="text-sm text-red-700">No parent email on file, so the link cannot be sent. Copy it from the box above.</p>}
            <button className="btn btn-outline !min-h-11 !py-1" onClick={() => setLink(null)}>Hide</button>
          </div>
          <p className="text-xs text-neutral-600">Send link opens your email app with the message ready. To send from Jamba's address instead, use Email parent. This link is shown only now. Do not post it anywhere public. Any link made before this one has stopped working, so tell the parent to use only this newest one.</p>
        </div>
      )}
      <ul className="md:hidden space-y-3" aria-label="Waiting for a parent or guardian">
        {pending.map((x) => (
          <li key={x.studentId} className="card space-y-2 text-sm">
            <p className="font-semibold break-words">{x.studentName}</p>
            <p>Parent: {x.parentName}</p>
            <p>Phone: <a className="underline inline-block py-2" href={`tel:${x.parentPhone}`}>{x.parentPhone}</a></p>
            <p className="break-all">Email: {x.parentEmail}{x.parentEmail && x.parentEmail.toLowerCase() === x.studentEmail.toLowerCase() ? ' (same as student)' : ''}</p>
            <Buttons x={x} full />
          </li>
        ))}
        {pending.length === 0 && <li className="card text-sm text-neutral-500">No one is waiting.</li>}
      </ul>
      <div className="hidden md:block overflow-x-auto card !p-0">
        <table className="w-full text-sm">
          <thead className="text-left bg-neutral-50"><tr><th className="p-3">Student</th><th className="p-3">Parent or guardian</th><th className="p-3">Parent phone</th><th className="p-3">Parent email</th><th className="p-3"></th></tr></thead>
          <tbody>
            {pending.map((x) => (
              <tr key={x.studentId} className="border-t border-neutral-200">
                <td className="p-3 align-top font-semibold break-words min-w-[10rem]">{x.studentName}</td>
                <td className="p-3 align-top break-words min-w-[10rem]">{x.parentName}</td>
                <td className="p-3">{x.parentPhone}</td>
                <td className="p-3">{x.parentEmail}{x.parentEmail && x.parentEmail.toLowerCase() === x.studentEmail.toLowerCase() ? ' (same as student)' : ''}</td>
                <td className="p-3 whitespace-nowrap"><Buttons x={x} /></td>
              </tr>
            ))}
            {pending.length === 0 && <tr><td className="p-3 text-neutral-500" colSpan={5}>No one is waiting.</td></tr>}
          </tbody>
        </table>
      </div>
      <Pager page={pg} total={allPending.length} onPage={setPg} />
    </section>
  )
}

// ---------- Activity log ----------
export function ActivityLog({ log: all, users, canSeeAll = true, allLink }) {
  const log = all.slice(0, 3)
  return (
    <section className="space-y-3">
      <h2 className="text-xl font-bold">Activity log</h2>
      <p className="text-sm text-neutral-600">{canSeeAll ? 'Staff actions and payments, newest first.' : 'Your own actions, newest first.'} It cannot be edited or deleted. It never holds passwords or card details.</p>
      <ul className="md:hidden space-y-2" aria-label="Activity log">
        {log.map((e) => {
          const who = users.find((u) => u.id === e.actor_id)
          const tgt = users.find((u) => u.id === e.target_user)
          return (
            <li key={e.id} className="card text-sm space-y-0.5">
              <p className="text-xs text-neutral-600">{new Date(e.at).toLocaleString()}</p>
              <p className="font-semibold">{e.action.replaceAll('_', ' ')}</p>
              <p className="break-all">By: {who?.email || (e.actor_id ? e.actor_id.slice(0, 8) : 'system')}{e.actor_role ? ` (${e.actor_role})` : ''}</p>
              {(tgt || e.target_user) && <p className="break-all">Account: {tgt?.email || e.target_user.slice(0, 8)}</p>}
            </li>
          )
        })}
        {log.length === 0 && <li className="card text-sm text-neutral-500">Nothing logged yet.</li>}
      </ul>
      <div className="hidden md:block overflow-x-auto card !p-0">
        <table className="w-full text-sm">
          <thead className="text-left bg-neutral-50"><tr><th className="p-3">When</th><th className="p-3">Who</th><th className="p-3">Action</th><th className="p-3">Account</th></tr></thead>
          <tbody>
            {log.map((e) => {
              const who = users.find((u) => u.id === e.actor_id)
              const target = users.find((u) => u.id === e.target_user)
              return (
                <tr key={e.id} className="border-t border-neutral-200">
                  <td className="p-3 whitespace-nowrap">{new Date(e.at).toLocaleString()}</td>
                  <td className="p-3">{who?.email || (e.actor_id ? e.actor_id.slice(0, 8) : 'system')}{e.actor_role ? ` (${e.actor_role})` : ''}</td>
                  <td className="p-3">{e.action.replaceAll('_', ' ')}</td>
                  <td className="p-3">{target?.email || (e.target_user ? e.target_user.slice(0, 8) : '')}</td>
                </tr>
              )
            })}
            {log.length === 0 && <tr><td className="p-3 text-neutral-500" colSpan={4}>Nothing logged yet.</td></tr>}
          </tbody>
        </table>
      </div>
      {allLink && <Link to={allLink} className="btn btn-outline">See all activities</Link>}
    </section>
  )
}

// ---------- Activity page with filters ----------
export function ActivityPage({ log, users, canSeeAll }) {
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [person, setPerson] = useState('')
  const [action, setAction] = useState('')
  const [page, setPage] = useState(1)
  const nameOf = (id) => users.find((u) => u.id === id)?.email || (id ? id.slice(0, 8) : 'system')
  const people = [...new Set(log.map((e) => e.actor_id || ''))]
  const actions = [...new Set(log.map((e) => e.action))].sort()
  const list = log.filter((e) => {
    const t = new Date(e.at).getTime()
    if (from && t < new Date(`${from}T00:00:00`).getTime()) return false
    if (to && t > new Date(`${to}T23:59:59.999`).getTime()) return false
    if (person && (e.actor_id || '') !== person) return false
    if (action && e.action !== action) return false
    return true
  })
  useEffect(() => { setPage(1) }, [from, to, person, action])
  const shown = list.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
  const clear = () => { setFrom(''); setTo(''); setPerson(''); setAction('') }
  return (
    <section className="space-y-3">
      <h2 className="text-xl font-bold">Activities ({list.length})</h2>
      <p className="text-sm text-neutral-600">{canSeeAll ? 'Staff actions and payments, newest first.' : 'Your own actions, newest first.'} It cannot be edited or deleted. It never holds passwords or card details.</p>
      <div className="card grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="From date"><input className="input" type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
        <Field label="To date"><input className="input" type="date" value={to} onChange={(e) => setTo(e.target.value)} /></Field>
        {canSeeAll && (
          <Field label="Person">
            <select className="input" value={person} onChange={(e) => setPerson(e.target.value)}>
              <option value="">Everyone</option>
              {people.map((id) => <option key={id || 'system'} value={id}>{nameOf(id)}</option>)}
            </select>
          </Field>
        )}
        <Field label="Activity">
          <select className="input" value={action} onChange={(e) => setAction(e.target.value)}>
            <option value="">All activities</option>
            {actions.map((a) => <option key={a} value={a}>{a.replaceAll('_', ' ')}</option>)}
          </select>
        </Field>
        <div className="sm:col-span-2 lg:col-span-4"><button className="btn btn-outline !min-h-11" onClick={clear}>Clear filters</button></div>
      </div>
      <ul className="space-y-2" aria-label="Activities">
        {shown.map((e) => (
          <li key={e.id} className="card !p-4 text-sm grid gap-1 md:grid-cols-4 md:gap-3">
            <p className="text-neutral-600">{new Date(e.at).toLocaleString()}</p>
            <p className="break-all">{nameOf(e.actor_id)}{e.actor_role ? ` (${e.actor_role})` : ''}</p>
            <p className="font-semibold">{e.action.replaceAll('_', ' ')}</p>
            <p className="break-all">{e.target_user ? nameOf(e.target_user) : ''}</p>
          </li>
        ))}
        {shown.length === 0 && <li className="card text-sm text-neutral-500">Nothing matches these filters.</li>}
      </ul>
      <Pager page={page} total={list.length} onPage={setPage} />
    </section>
  )
}

// ---------- Archive of deleted accounts (super admin only) ----------
export function ArchivePage({ myRole }) {
  const [rows, setRows] = useState(null)
  const [err, setErr] = useState('')
  const [ok, setOk] = useState('')
  const [q, setQ] = useState('')
  const [open, setOpen] = useState(null)
  const [page, setPage] = useState(1)
  const [purge, setPurge] = useState(null) // the row being deleted permanently
  const canPurge = (ROLE_RANK[myRole] || 0) >= 3 // owner and super admin only
  const load = () => listArchive().then(setRows).catch((e) => { setErr(e.message); setRows([]) })
  useEffect(() => { load() }, [])
  useEffect(() => { setPage(1) }, [q])
  if (!rows) return <Spinner />
  const needle = q.trim().toLowerCase()
  const found = needle ? rows.filter((r) => `${r.fullName || ''} ${r.email || ''}`.toLowerCase().includes(needle)) : rows
  const shown = found.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
  const purged = (r) => !!r.snapshot?.purged_at
  const done = (res) => {
    setPurge(null)
    setErr('')
    setOk(`Deleted permanently. Payment records were kept.${res?.filesLeft ? ` ${res.filesLeft} file(s) could not be removed from storage; try again later.` : ''}`)
    load()
  }
  return (
    <section className="space-y-3">
      <h2 className="text-xl font-bold">Archive ({found.length})</h2>
      <p className="text-sm text-neutral-600">Private copies of accounts that were deleted. These people are gone from the site; this is only a record. Only admins and above can see it.{canPurge && ' Delete permanently erases what is kept about a person here, except their payment records.'}</p>
      {err && <p className="text-red-700 text-sm" role="alert">{err}</p>}
      {ok && <p className="text-sm font-semibold text-green-800" role="status">{ok}</p>}
      {purge && <PurgeArchiveDialog row={purge} onDone={done} onCancel={() => setPurge(null)} />}
      <input className="input max-w-xl" type="search" placeholder="Search by name or email" aria-label="Search the archive" value={q} onChange={(e) => setQ(e.target.value)} />
      <ul className="space-y-2">
        {shown.map((r) => (
          <li key={r.id} className="card !p-4 text-sm space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="font-semibold break-words">{purged(r) ? '(personal data deleted)' : r.fullName || '(no name)'} {r.staffRole && <Badge tone="green">{ROLE_LABEL[r.staffRole]}</Badge>}</p>
                {!purged(r) && <p className="break-all text-neutral-600">{r.email} {r.phone ? `| ${r.phone}` : ''}</p>}
                <p className="text-neutral-600">Deleted {new Date(r.deletedAt).toLocaleString()}</p>
                {purged(r) && <p className="text-neutral-600">Personal data deleted permanently {new Date(r.snapshot.purged_at).toLocaleString()}. Only the payment records are kept.</p>}
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <button className="btn btn-outline !min-h-11 !py-1" onClick={() => setOpen(open === r.id ? null : r.id)}>{open === r.id ? 'Hide details' : 'View details'}</button>
                {canPurge && !purged(r) && <button className="btn btn-outline !min-h-11 !py-1 !border-red-300 text-red-700" onClick={() => { setOk(''); setPurge(r) }}>Delete permanently</button>}
              </div>
            </div>
            {open === r.id && (
              <pre className="bg-neutral-50 rounded-xl p-3 overflow-x-auto text-xs whitespace-pre-wrap break-words">{JSON.stringify(r.snapshot, null, 2)}</pre>
            )}
          </li>
        ))}
        {shown.length === 0 && <li className="card text-sm text-neutral-500">Nothing in the archive.</li>}
      </ul>
      <Pager page={page} total={found.length} onPage={setPage} />
    </section>
  )
}

// Confirmation for Delete permanently. Asks for a reason, which goes into the activity log.
function PurgeArchiveDialog({ row, onDone, onCancel }) {
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape' && !busy) onCancel() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [busy, onCancel])
  const go = async () => {
    if (!reason.trim()) return setErr('Give a reason.')
    setBusy(true)
    setErr('')
    try { onDone(await purgeArchived(row.id, reason.trim())) } catch (e) { setErr(e.message); setBusy(false) }
  }
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={() => !busy && onCancel()}>
      <div role="alertdialog" aria-modal="true" aria-labelledby="purge-title" aria-describedby="purge-text" className="bg-white rounded-2xl shadow-xl p-6 w-full max-w-md space-y-4" onClick={(e) => e.stopPropagation()}>
        <h2 id="purge-title" className="text-lg font-bold">Delete permanently?</h2>
        <div id="purge-text" className="text-neutral-600 text-sm space-y-2">
          <p>Everything kept here about {row.fullName || row.email || 'this person'} (profile, parent contact, results and grades, documents and contact details) will be erased, and any of their files left in storage will be removed. <b>This cannot be undone.</b></p>
          <p>Their payment records are kept exactly as they are.</p>
        </div>
        <label className="block text-sm font-semibold" htmlFor="purge-reason">Reason (required)</label>
        <textarea id="purge-reason" className="input w-full" rows={3} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="For example: the person asked us to delete their data. Do not write their name." autoFocus />
        {err && <p className="text-red-700 text-sm" role="alert">{err}</p>}
        <div className="flex gap-3">
          <button className="btn btn-outline flex-1" onClick={onCancel} disabled={busy}>Cancel</button>
          <button className="btn btn-orange flex-1 !bg-red-700 !border-red-700 text-white" onClick={go} disabled={busy || !reason.trim()}>{busy ? 'Deleting...' : 'Delete permanently'}</button>
        </div>
      </div>
    </div>
  )
}

// ---------- Trash: deleted in the last 7 days, can be restored (super admin only) ----------
export function TrashPage({ reload }) {
  const [rows, setRows] = useState(null)
  const [msg, setMsg] = useState({ ok: '', err: '' })
  const [target, setTarget] = useState(null) // { row, action: 'restore' | 'erase' }
  const load = () => listTrash().then(setRows).catch((e) => { setMsg({ ok: '', err: e.message }); setRows([]) })
  useEffect(() => { load() }, [])
  if (!rows) return <Spinner />
  const run = async () => {
    const { row, action } = target
    setTarget(null)
    setMsg({ ok: '', err: '' })
    try {
      if (action === 'restore') { await restoreAccount(row.userId); setMsg({ ok: `${row.email} was restored.`, err: '' }) }
      else { await deleteAccount(row.userId); setMsg({ ok: `${row.email} was erased. A private copy is in the Archive.`, err: '' }) }
    } catch (e) { setMsg({ ok: '', err: e.message }) }
    load()
    reload && reload()
  }
  return (
    <section className="space-y-3">
      <h2 className="text-xl font-bold">Trash ({rows.length})</h2>
      <p className="text-sm text-neutral-600">Accounts deleted in the last 7 days. They are signed out, blocked and hidden from People. Restore brings everything back. After 7 days they are erased for good and a private copy goes to the Archive. Only admins and above can see this.</p>
      {msg.err && <p className="text-red-700 text-sm" role="alert">{msg.err}</p>}
      {msg.ok && <p className="text-sm font-semibold text-green-800" role="status">{msg.ok}</p>}
      <ConfirmDialog
        open={!!target}
        title={target?.action === 'restore' ? 'Restore this account?' : 'Erase this account now?'}
        text={target ? (target.action === 'restore'
          ? `${target.row.email} will be able to sign in again, with all their data.`
          : `${target.row.email} will be erased now instead of in 7 days. A private copy goes to the Archive. This cannot be undone.`) : ''}
        confirmLabel={target?.action === 'restore' ? 'Restore' : 'Erase now'}
        onConfirm={run}
        onCancel={() => setTarget(null)}
      />
      <ul className="space-y-2">
        {rows.map((r) => (
          <li key={r.userId} className="card !p-4 text-sm flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="font-semibold break-words">{r.fullName || '(no name)'} {r.staffRole && <Badge tone="green">{ROLE_LABEL[r.staffRole]}</Badge>}</p>
              <p className="break-all text-neutral-600">{r.email} {r.phone ? `| ${r.phone}` : ''}</p>
              <p className="text-neutral-600">Deleted {new Date(r.trashedAt).toLocaleString()}{r.trashedBy ? ` by ${r.trashedBy}` : ''}. Erased after {new Date(r.purgeAfter).toLocaleString()}.</p>
            </div>
            <div className="flex items-center gap-3">
              <button className="btn btn-outline !min-h-11 !py-1" onClick={() => setTarget({ row: r, action: 'restore' })}>Restore</button>
              <button className="btn btn-outline !min-h-11 !py-1 !border-red-300 text-red-700" onClick={() => setTarget({ row: r, action: 'erase' })}>Erase now</button>
            </div>
          </li>
        ))}
        {rows.length === 0 && <li className="card text-sm text-neutral-500">The trash is empty.</li>}
      </ul>
    </section>
  )
}

// ---------- Team (admin and above) ----------
// Admins can add, change or remove admin and support only. Owner and super admin can also give super admin.
// Owners and super admins cannot be removed or deleted here. Nobody changes their own role.

export function TeamSection({ myRole, myId }) {
  const myRank = ROLE_RANK[myRole] || 0
  const canManage = (role) => (ROLE_RANK[role] || 0) < 3 && (ROLE_RANK[role] || 0) <= myRank
  const [team, setTeam] = useState([])
  const [email, setEmail] = useState('')
  const [role, setRole] = useState('support')
  const [msg, setMsg] = useState({ ok: '', err: '' })
  const [removeTarget, setRemoveTarget] = useState(null)
  const [invites, setInvites] = useState([])
  const load = () => Promise.all([
    listStaff().then(setTeam),
    listInvites().then(setInvites),
  ]).catch((e) => setMsg({ ok: '', err: e.message }))
  useEffect(() => { load() }, [])

  const save = async (e) => {
    e.preventDefault()
    setMsg({ ok: '', err: '' })
    try {
      const r = await inviteStaff(email, role)
      setMsg({ ok: r === 'invited'
        ? `${email} is invited as ${ROLE_LABEL[role]}. Tell them to sign up at ${window.location.origin}/signup with this email and confirm it. They choose their own name and password, then turn on two-step verification.`
        : `${email} already had an account and is now ${ROLE_LABEL[role]}. They must sign out and in again, and turn on two-step verification.`, err: '' })
      setEmail('')
      load()
    } catch (err) { setMsg({ ok: '', err: err.message }) }
  }
  const remove = async () => {
    const t = removeTarget
    setRemoveTarget(null)
    try { await setStaffRole(t.email, 'none'); load() } catch (err) { setMsg({ ok: '', err: err.message }) }
  }
  const [deleteTarget, setDeleteTarget] = useState(null)
  const del = async () => {
    const t = deleteTarget
    setDeleteTarget(null)
    try {
      await trashAccount(t.userId)
      setMsg({ ok: `${t.email} was moved to the Trash. You can restore them there for 7 days.`, err: '' })
      load()
    } catch (err) { setMsg({ ok: '', err: err.message }) }
  }

  return (
    <section className="space-y-3">
      <h2 className="text-xl font-bold">Team</h2>
      <p className="text-sm text-neutral-600">
        Owner and super admin: everything. Admin: everything except changing owners and super admins; can add, change or remove admin and support. Support: the People side (people, parents, payments and refunds), but cannot delete, give or end plans, or use this page. Anyone given admin or above triggers an email to the owner and super admins.
      </p>
      <ConfirmDialog
        open={!!removeTarget}
        title="Remove this person from the team?"
        text={removeTarget ? `${removeTarget.email} will become a normal student account again.` : ''}
        confirmLabel="Remove"
        onConfirm={remove}
        onCancel={() => setRemoveTarget(null)}
      />
      <ConfirmDialog
        open={!!deleteTarget}
        title="Delete this staff account?"
        text={deleteTarget ? `${deleteTarget.email} will lose access and move to the Trash. You can restore them for 7 days, then they are erased for good.` : ''}
        confirmLabel="Delete"
        onConfirm={del}
        onCancel={() => setDeleteTarget(null)}
      />
      <div className="card !p-4 space-y-2">
        <p className="font-semibold">Support team page</p>
        <p className="text-sm text-neutral-600">Give this link to your support staff. They sign in with their own account, finish two-step verification, and land on it.</p>
        <input className="input text-sm" readOnly value={`${window.location.origin}${SUPPORT_PATH}`} onFocus={(e) => e.target.select()} aria-label="Support page link" />
        <button className="btn btn-outline !min-h-11 !py-1" onClick={() => navigator.clipboard?.writeText(`${window.location.origin}${SUPPORT_PATH}`)}>Copy link</button>
      </div>
      <ul className="space-y-2" aria-label="Team">
        {team.map((m) => (
          <li key={m.userId} className="card !p-4 flex flex-wrap items-center justify-between gap-3 text-sm">
            <div className="min-w-0">
              <p className="font-semibold break-words">{m.fullName || m.email}</p>
              <p className="break-all text-neutral-600">{m.email}</p>
            </div>
            <div className="flex items-center gap-3">
              <Badge tone={(ROLE_RANK[m.role] || 0) === 3 ? 'orange' : 'green'}>{ROLE_LABEL[m.role] || m.role}</Badge>
              {m.userId !== myId && canManage(m.role) && <button className="btn btn-outline !min-h-11 !py-1" onClick={() => setRemoveTarget(m)}>Remove role</button>}
              {m.userId !== myId && canManage(m.role) && <button className="btn btn-outline !min-h-11 !py-1" onClick={() => setDeleteTarget(m)}>Delete</button>}
            </div>
          </li>
        ))}
      </ul>
      {invites.length > 0 && (
        <div className="card !p-4 space-y-2">
          <p className="font-semibold">Invited, waiting to sign up ({invites.length})</p>
          <ul className="space-y-2">
            {invites.map((i) => (
              <li key={i.email} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <span className="break-all">{i.email} <Badge tone="orange">{ROLE_LABEL[i.role]}</Badge></span>
                {(ROLE_RANK[i.role] || 0) <= myRank && <button className="btn btn-outline !min-h-11 !py-1" onClick={async () => { try { await cancelInvite(i.email); load() } catch (e) { setMsg({ ok: '', err: e.message }) } }}>Cancel invite</button>}
              </li>
            ))}
          </ul>
        </div>
      )}
      <form onSubmit={save} className="card space-y-3 max-w-xl">
        <h3 className="font-bold">Add or change a team member</h3>
        <p className="text-sm text-neutral-600">Type their email. If they have no account yet, they are invited: they sign up on the normal sign-up page with this email, choose their own name and password, and get the role when their email is confirmed.</p>
        <Field label="Their email"><input className="input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
        <Field label="Role">
          <select className="input" value={role} onChange={(e) => setRole(e.target.value)}>
            <option value="support">Support</option>
            <option value="admin">Admin</option>
            {myRank >= 3 && <option value="super_admin">Super admin</option>}
          </select>
        </Field>
        {msg.err && <p className="text-red-700 text-sm" role="alert">{msg.err}</p>}
        {msg.ok && <p className="text-sm font-semibold text-green-800" role="status">{msg.ok}</p>}
        <button className="btn btn-orange">Add or update</button>
      </form>
    </section>
  )
}
