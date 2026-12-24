// DATA LAYER.
// Auth, profile, results and documents now talk to Supabase.
// The catalogue and the eligibility check both live in Supabase.
// Payments are not wired yet (step 6): the browser can never write subscriptions.

import { supabase } from './supabase'
import { CONFIRM_BY_CODE, CORE_SUBJECTS } from './constants'
import { logoFor } from './logos'
import { Sentry } from './sentry.js'
import { subjectKeys } from './subjectNeeds'

export const PASSWORD_RULE = 'Use at least 8 characters with upper case, lower case and numbers.'
export const passwordProblem = (pw) =>
  pw.length >= 8 && /[a-z]/.test(pw) && /[A-Z]/.test(pw) && /[0-9]/.test(pw) ? '' : PASSWORD_RULE

// Errors from our own server or database (timeouts, 5xx, broken functions) go to Sentry so they are not silent.
// Normal user mistakes (wrong password, a rule message we raise on purpose) are not reported. No grades or personal data are sent.
const isServerFault = (e) => /^(57|58|XX|42P|42883|53|54)/.test(e.code || '') || /timeout|bad gateway|failed to fetch|internal server/i.test(e.message || '') || Number(e.status) >= 500
const fail = (error, fallback) => {
  if (!error) return
  if (isServerFault(error)) Sentry.captureException(new Error(`Supabase: ${error.message || fallback}`), { extra: { code: error.code, fallback } })
  throw new Error(friendly(error) || fallback)
}

function friendly(error) {
  const m = (error.message || '').toLowerCase()
  const code = error.code || ''
  if (m.includes('invalid login')) return 'Wrong email or password.'
  if (m.includes('email not confirmed')) return CONFIRM_BY_CODE ? 'Please confirm your email first. Enter the code we sent to your inbox.' : 'Please confirm your email first. Check your inbox for the link.'
  // The email limit is shared by the whole site, not by one account, so say that plainly.
  if (code === 'over_email_send_rate_limit' || m.includes('email rate limit')) {
    return 'We cannot send an email or reset link right now because the email service has its limits. Please try again in an hour.'
  }
  if (m.includes('failed to fetch') || m.includes('networkerror') || m.includes('network request failed') || error.name === 'AuthRetryableFetchError') {
    return 'Could not reach the server. Check your internet connection and try again. If you were creating an account, check your email first, it may have gone through.'
  }
  if (code === 'over_request_rate_limit' || m.includes('rate limit') || m.includes('too many')) return 'Too many attempts from this connection. Please wait a few minutes and try again.'
  if (m.includes('banned')) return 'This account is closed or disabled. Contact support if you think this is a mistake.'
  if (m.includes('token has expired') || m.includes('otp_expired') || m.includes('otp expired') || code === 'otp_expired') return 'That code is wrong or has expired. Ask for a new code and use only the newest email.'
  if (m.includes('at least one character of each')) return PASSWORD_RULE
  if (m.includes('password') && m.includes('characters')) return 'Password is too short. ' + PASSWORD_RULE
  if (m.includes('should be different')) return 'Your new password must be different from the old one.'
  return error.message
}

export function isMinorFromDob(dob) {
  if (!dob) return false
  const d = new Date(dob)
  const now = new Date()
  let age = now.getFullYear() - d.getFullYear()
  const m = now.getMonth() - d.getMonth()
  if (m < 0 || (m === 0 && now.getDate() < d.getDate())) age--
  return age < 18
}

// ---------- Auth ----------

// Returns { needsConfirm: true } when the project requires email confirmation.
export async function signUp(form) {
  const meta = {
    full_name: form.fullName,
    first_name: (form.fullName || '').trim().split(/\s+/)[0] || '', // lets the confirmation email say "Hey Edward"
    phone: form.phone,
    date_of_birth: form.dateOfBirth,
  }
  if (form.gender === 'female' || form.gender === 'male') meta.gender = form.gender
  if (isMinorFromDob(form.dateOfBirth)) {
    meta.parent_name = form.parentName
    meta.parent_phone = form.parentPhone
    meta.parent_email = form.parentEmail
  }
  // A sign-up that was started but never confirmed would keep its first details, so it is cleared first (step176). Confirmed accounts are never touched.
  // Since step298 only one at least 30 minutes old is cleared. A newer one is kept and the answer is the time a fresh start is allowed.
  const { data: keptUntil } = await supabase.rpc('discard_unconfirmed_signup', { p_email: form.email })
  const { data, error } = await supabase.auth.signUp({
    email: form.email,
    password: form.password,
    options: CONFIRM_BY_CODE ? { data: meta } : { data: meta, emailRedirectTo: `${window.location.origin}/login` },
  })
  fail(error, 'Could not create your account.')
  // For an address that already has a confirmed account, Supabase answers success but returns a user with no identities and sends nothing.
  const alreadyRegistered = Array.isArray(data.user?.identities) && data.user.identities.length === 0
  return { needsConfirm: !data.session && !alreadyRegistered, alreadyRegistered, keptUntil: keptUntil || null }
}

// The confirmation email carries a code. Typing it here confirms the address and signs the person in.
export async function verifySignupCode(email, code) {
  const { error } = await supabase.auth.verifyOtp({ email: email.trim(), token: code.replace(/\s+/g, ''), type: 'signup' })
  fail(error, 'Could not check that code.')
  // Welcome email. Sent once by the server; never blocks or breaks sign-up if it fails.
  supabase.functions.invoke('welcome-email').catch(() => {})
  // Under 18: email the parent or guardian a confirmation link. The server checks the age and sends it only once.
  supabase.functions.invoke('parent-confirm/auto').catch(() => {})
}

// Confirm by SMS instead of email (D6, 30 Nov 2026). Offered only when the server says Hubtel is set up.
export async function phoneConfirmEnabled() {
  const { data, error } = await supabase.functions.invoke('contact-confirm/status')
  return !error && !!data?.enabled
}
async function phoneCall(path, body) {
  const { data, error } = await supabase.functions.invoke(`contact-confirm/${path}`, { body })
  if (error) {
    let msg = ''
    try { msg = (await error.context.json()).error } catch { /* no body */ }
    throw new Error(msg || 'Could not reach the server. Please try again.')
  }
  return data
}
export async function sendPhoneCode(email) {
  return phoneCall('send', { email: email.trim() })
}
// A right code confirms the account on the server, which hands back a one-time sign-in token; trading it here signs the person in.
export async function checkPhoneCode(email, code) {
  const r = await phoneCall('check', { email: email.trim(), code: code.replace(/\s+/g, '') })
  if (!r?.tokenHash) throw new Error('Your account is confirmed. Please sign in.')
  const { error } = await supabase.auth.verifyOtp({ token_hash: r.tokenHash, type: 'email' })
  fail(error, 'Your account is confirmed. Please sign in.')
  supabase.functions.invoke('welcome-email').catch(() => {})
  supabase.functions.invoke('parent-confirm/auto').catch(() => {})
}

// Later, from Profile: confirm whichever of email or phone is still open (owner's rule 30 Nov 2026: one is enough to sign up).
export async function sendContactCode(channel) {
  return phoneCall('verify-send', { channel })
}
export async function checkContactCode(channel, code) {
  await phoneCall('verify-check', { channel, code: code.replace(/\s+/g, '') })
  // The email flag lives in the sign-in token, so get a fresh one.
  if (channel === 'email') await supabase.auth.refreshSession()
}

export async function resendConfirmation(email) {
  const { error } = await supabase.auth.resend(CONFIRM_BY_CODE ? { type: 'signup', email } : { type: 'signup', email, options: { emailRedirectTo: `${window.location.origin}/login` } })
  fail(error, 'Could not send the email. Please wait a minute and try again.')
}

export async function signIn(email, password) {
  const { error } = await supabase.auth.signInWithPassword({ email, password })
  fail(error, 'Could not sign in.')
}

export async function signOut() {
  // 'local' ends this browser's session without waiting on other devices.
  await supabase.auth.signOut({ scope: 'local' })
  // Forms saved on this device (eligibility answers) are cleared when the student signs out.
  try { Object.keys(localStorage).filter((k) => k.startsWith('wemk.eligibility.draft.')).forEach((k) => localStorage.removeItem(k)) } catch { /* storage blocked */ }
}

export async function requestPasswordReset(email) {
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${window.location.origin}/reset-password`,
  })
  fail(error, 'Could not send the reset email.')
}

export async function setNewPassword(password) {
  const { error } = await supabase.auth.updateUser({ password })
  fail(error, 'Could not update your password.')
}

// ---------- Two-step verification (authenticator app) ----------
// current = what this session has proven; next = what it could prove. aal1 -> aal2 means a code is still owed.
export async function mfaState() {
  const { data, error } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel()
  if (error) return { current: 'aal1', next: 'aal1' }
  return { current: data.currentLevel, next: data.nextLevel }
}

export async function mfaFactor() {
  const { data, error } = await supabase.auth.mfa.listFactors()
  fail(error, 'Could not read your two-step verification.')
  return (data.totp || []).find((f) => f.status === 'verified') || null
}

export async function mfaStartEnroll() {
  // Remove any half-finished setup first, so repeated tries do not pile up.
  const { data: list } = await supabase.auth.mfa.listFactors()
  for (const f of (list?.all || []).filter((x) => x.status === 'unverified')) await supabase.auth.mfa.unenroll({ factorId: f.id })
  const { data, error } = await supabase.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'Authenticator app' })
  fail(error, 'Could not start setup.')
  return { factorId: data.id, qr: data.totp.qr_code, secret: data.totp.secret }
}

export async function mfaVerifyCode(factorId, code) {
  const ch = await supabase.auth.mfa.challenge({ factorId })
  fail(ch.error, 'Could not check the code.')
  const v = await supabase.auth.mfa.verify({ factorId, challengeId: ch.data.id, code: code.replace(/\s/g, '') })
  if (v.error) throw new Error('That code is not right or has expired. Try the newest code from your app.')
}

export async function mfaRemove(factorId) {
  const { error } = await supabase.auth.mfa.unenroll({ factorId })
  fail(error, 'Could not turn off two-step verification.')
}

// Builds the user object the pages expect, from several tables. Every read is limited by
// row-level security, so a student only ever gets their own rows.
export async function getCurrentUser() {
  const { data: sess } = await supabase.auth.getSession()
  const uid = sess.session?.user?.id
  if (!uid) return null

  // If a super admin invited this email as staff, this gives them the role (needs a confirmed email).
  // Once per signed-in person per tab, after the email is confirmed; it used to run on every account reload.
  const claimKey = `wemk.claimed.${uid}`
  let claimed = false
  try { claimed = sessionStorage.getItem(claimKey) === '1' } catch { /* storage blocked */ }

  // The whole account in one request (step327). It was seven, which overloaded the database when a crowd signed in.
  const { data: acc, error } = await supabase.rpc('my_account', { p_claim: !claimed })
  if (error) throw new Error(error.message)
  if (!claimed && sess.session.user.email_confirmed_at) { try { sessionStorage.setItem(claimKey, '1') } catch { /* storage blocked */ } }
  const p = acc?.profile
  if (!p) {
    // With two-step verification on, the database hides everything until the code is entered.
    const m = await mfaState()
    if (m.current === 'aal1' && m.next === 'aal2') {
      return { id: uid, mfaPending: true, fullName: '', email: sess.session.user.email, phone: '', role: 'student', documents: [], profile: {}, subscription: null, results: null, parent: null }
    }
    return null // profile row is created by the signup trigger; should always exist
  }

  let results = null
  if (acc.results) {
    const grades = {}
    const electives = []
    for (const g of acc.results.result_grades || []) {
      grades[g.subject] = g.grade
      if (g.subject_type === 'elective') electives.push(g.subject)
    }
    results = { mode: acc.results.kind, grades, electives, sat: acc.results.sat_score ?? '' }
  }

  return {
    id: p.id,
    fullName: p.full_name,
    email: p.email,
    phone: p.phone,
    phoneVerified: !!p.phone_verified,
    // false only for accounts opened by SMS whose email address was never proved (contact-confirm sets the flag).
    emailVerified: !sess.session.user.app_metadata?.email_unverified,
    dateOfBirth: p.date_of_birth,
    isMinor: p.is_minor,
    disabled: !!p.disabled_at,
    role: acc.staff_role ? (acc.staff_role === 'support' ? 'support' : 'admin') : 'student',
    staffRole: acc.staff_role || null, // 'owner', 'super_admin', 'admin' or 'support'
    createdAt: p.created_at,
    trialEndsAt: p.trial_ends_at,
    profile: {
      shsAttended: p.shs_attended || '',
      shsProgram: p.shs_program || '',
      fundingType: p.funding_type || '',
      desiredPrograms: p.desired_programs || '',
      studyLevel: p.study_level || '',
      studyField: p.study_field || '',
      gender: p.gender || '',
    },
    parent: acc.parent ? { name: acc.parent.name, phone: acc.parent.phone, email: acc.parent.email, confirmedAt: acc.parent.confirmed_at } : null,
    subscription: acc.subscription ? { plan: acc.subscription.plan, status: acc.subscription.status, expiresAt: acc.subscription.expires_at, autoRenew: acc.subscription.auto_renew } : null,
    documents: (acc.documents || []).map((d) => ({ id: d.id, name: d.file_path.split('/').pop(), path: d.file_path, uploadedAt: d.uploaded_at })),
    results,
  }
}

// ---------- Profile ----------
export async function saveProfile(userId, profile) {
  const base = {
    shs_attended: profile.shsAttended,
    shs_program: profile.shsProgram,
    funding_type: profile.fundingType || null,
    desired_programs: profile.desiredPrograms,
    gender: profile.gender || null,
  }
  let { error } = await supabase.from('profiles').update({ ...base, study_level: profile.studyLevel || null, study_field: profile.studyField || null }).eq('id', userId)
  // If the database does not have the study columns yet, save everything else so the student is not blocked.
  if (error && (/study_(level|field)/.test(error.message || '') || /permission denied/i.test(error.message || ''))) ({ error } = await supabase.from('profiles').update(base).eq('id', userId))
  fail(error, 'Could not save your profile.')
}

export async function saveAccount(userId, { fullName, phone }) {
  const { error } = await supabase.from('profiles').update({ full_name: fullName, phone }).eq('id', userId)
  fail(error, 'Could not save your details.')
}

// Accounts are never deleted. This disables the account and keeps the records.
export async function closeMyAccount() {
  const { error } = await supabase.rpc('close_my_account')
  fail(error, 'Could not delete your account.')
}

export async function setAccountDisabled(userId, disabled, reason) {
  const { error } = await supabase.rpc('admin_set_account_disabled', { p_user: userId, p_disabled: disabled, p_reason: reason || null })
  fail(error, 'Could not update the account.')
}

// ---------- Results ----------
export async function saveResults(userId, { mode, grades, electives, sat }) {
  const { data: row, error } = await supabase
    .from('results')
    .upsert({ student_id: userId, exam: 'WASSCE', kind: mode, sat_score: sat ? Number(sat) : null }, { onConflict: 'student_id,exam' })
    .select('id')
    .single()
  fail(error, 'Could not save your results.')

  const del = await supabase.from('result_grades').delete().eq('result_id', row.id)
  fail(del.error, 'Could not save your results.')

  const rows = Object.entries(grades).map(([subject, grade]) => ({
    result_id: row.id,
    subject,
    subject_type: CORE_SUBJECTS.includes(subject) ? 'core' : 'elective',
    grade,
  }))
  if (rows.length) {
    const ins = await supabase.from('result_grades').insert(rows)
    fail(ins.error, 'Could not save your grades.')
  }
}

// Saves only the SAT score. The WASSCE grades already saved from Local eligibility are left alone.
export async function saveSat(userId, sat) {
  const val = sat === '' || sat == null ? null : Number(sat)
  const { data: row, error } = await supabase.from('results').select('id').eq('student_id', userId).eq('exam', 'WASSCE').maybeSingle()
  fail(error, 'Could not save your SAT score.')
  if (row) fail((await supabase.from('results').update({ sat_score: val }).eq('id', row.id)).error, 'Could not save your SAT score.')
  else fail((await supabase.from('results').insert({ student_id: userId, exam: 'WASSCE', kind: 'final', sat_score: val })).error, 'Could not save your SAT score.')
}

// ---------- Documents (private Storage bucket, one folder per student) ----------
export async function uploadDocument(userId, file) {
  const safe = file.name.replace(/[^\w.\- ]+/g, '_')
  const path = `${userId}/${Date.now()}-${safe}`
  const up = await supabase.storage.from('documents').upload(path, file, { contentType: file.type })
  fail(up.error, 'Upload failed.')
  const ins = await supabase.from('documents').insert({ student_id: userId, file_path: path })
  if (ins.error) {
    await supabase.storage.from('documents').remove([path])
    fail(ins.error, 'Could not record the document.')
  }
}

export async function removeDocument(doc) {
  const a = await supabase.storage.from('documents').remove([doc.path])
  fail(a.error, 'Could not delete the file.')
  const b = await supabase.from('documents').delete().eq('id', doc.id)
  fail(b.error, 'Could not delete the record.')
}

// ---------- Catalog (local starter data until step 5) ----------
// ---------- Catalogue (schools, programs, scholarships) ----------
// Everyone can read the teaser columns through the summary views. People with full access (and admins)
// also read the full tables, so the details come back only for them. Row level security decides, not the browser.
const isLocalCountry = (c) => (c || '').toLowerCase() === 'ghana'

// The API returns at most 1000 rows per request. Read the first page (with the total count), then fetch the rest in parallel.
async function fetchAll(table, columns, filter = (q) => q) {
  // One quick retry: a busy database can answer a 500 once and be fine a second later.
  let first = await filter(supabase.from(table).select(columns, { count: 'exact' })).order('id').range(0, 999)
  if (first.error && /timeout|500|internal|gateway/i.test(`${first.error.message} ${first.error.code}`)) {
    await new Promise((r) => setTimeout(r, 700))
    first = await filter(supabase.from(table).select(columns, { count: 'exact' })).order('id').range(0, 999)
  }
  if (first.error) return { data: [], error: first.error }
  const rows = first.data
  const step = rows.length
  const total = first.count ?? step
  if (step === 0 || total <= step) return { data: rows, error: null }
  const jobs = []
  for (let from = step; from < total; from += step) {
    jobs.push(filter(supabase.from(table).select(columns)).order('id').range(from, from + step - 1))
  }
  const pages = await Promise.all(jobs)
  for (const pg of pages) {
    if (pg.error) return { data: rows, error: pg.error }
    rows.push(...pg.data)
  }
  return { data: rows, error: null }
}

// Public lists and searches go through the site's own endpoints (api/catalog.js, api/rpc.js), which Vercel's CDN
// caches for 10 minutes, so the database is not asked the same thing once per visitor (7 Dec 2026 outage).
// Staff read the database directly, so their own edits show at once.
let freshReads = false
export const setFreshReads = (on) => { freshReads = !!on }
export const freshReadsOn = () => freshReads

// { data, error } from the cached endpoint, or null when it cannot be used (local dev, endpoint missing,
// connection dropped). On null the caller asks Supabase directly. A database error behind the endpoint is
// returned as an error, not retried directly, so a slow database does not get every request twice.
async function viaCdn(path) {
  if (freshReads) return null
  try {
    const r = await fetch(path)
    // Blocked for too many requests, or the endpoint itself failed: do not send the same request to the database instead.
    const json = (r.headers.get('content-type') || '').includes('application/json')
    if (!json && (r.status === 429 || r.status >= 500)) return { data: null, error: { message: r.status === 429 ? 'Too many requests' : 'The site is busy. Please try again in a minute.', code: String(r.status), status: r.status } }
    if (!json) return null
    const body = await r.json()
    if (!r.ok) return { data: null, error: { message: body?.message || `HTTP ${r.status}`, code: body?.code || String(r.status), status: r.status } }
    return { data: body, error: null }
  } catch {
    return null
  }
}

// One of the public search functions, through the cache when possible. Same { data, error } as supabase.rpc.
export async function publicRpc(fn, args) {
  return (await viaCdn(`/api/rpc?fn=${fn}&a=${encodeURIComponent(JSON.stringify(args))}`)) || supabase.rpc(fn, args)
}

// The lists everyone may see. The same for every visitor, so the answer is shared before and after sign-in.
export async function loadPublicCatalog() {
  const cdn = await viaCdn('/api/catalog')
  if (cdn?.error) fail(cdn.error, 'Could not load the catalogue.')
  if (cdn) return cdn.data
  // Both lists are over 1000 rows, so they are read in pages.
  const [sS, sC] = await Promise.all([fetchAll('schools_summary', '*'), fetchAll('scholarships_summary', '*')])
  fail(sS.error || sC.error, 'Could not load the catalogue.')
  return { schools: sS.data, scholarships: sC.data }
}

// The entry rules of every scholarship (level, course, aggregate, SAT, deadline), for people with full access only (step328).
// The long texts are read one scholarship at a time (getScholarshipTexts): sending them all was 0.9 MB on every visit.
export async function loadMemberCatalog() {
  const { data, error } = await supabase.rpc('member_scholarship_rules')
  fail(error, 'Could not load the scholarship details.')
  return data
}

// What the scholarship page shows on top of the list: the award, who can apply and the official link.
export async function getScholarshipTexts(id) {
  const { data, error } = await supabase.from('scholarships').select('award_note, criteria, link').eq('id', id).maybeSingle()
  fail(error, 'Could not load the details of this scholarship.')
  return { awardNote: data?.award_note || '', criteria: data?.criteria || '', link: data?.link || '' }
}

// Programmes are not in the catalogue. Pages search them on the server, a page at a time.
export function buildCatalog(pub, member) {
  const rules = Object.fromEntries((member || []).map((x) => [x.id, x]))

  const schools = pub.schools.map((x) => ({ id: x.id, name: x.name, country: x.country, type: x.type, city: x.city, category: x.category || '', logoUrl: x.logo_url || logoFor(x.name), verified: x.verified, demo: x.demo, programCount: x.program_count ?? 0 }))
  const programs = []

  const scholarships = pub.scholarships.map((x) => {
    const f = rules[x.id] || {}
    return {
      id: x.id, name: x.name, funder: x.funder, country: x.country, fundingType: x.funding_type, verified: x.verified, demo: x.demo,
      schoolId: x.school_id ?? null, field: f.field || '',
      gender: x.gender ?? null, // 'female' or 'male' when only that gender can apply
      level: f.level || '', minAggregate: f.min_aggregate ?? null, minSat: f.min_sat ?? null,
      deadline: f.deadline || '',
    }
  })
  return { schools, programs, scholarships }
}

// ---------- Interested (hearted programs) ----------
export async function listSavedIds() {
  const { data, error } = await supabase.from('saved_programs').select('program_id')
  fail(error, 'Could not load your interested list.')
  return (data || []).map((x) => x.program_id)
}
export async function setSaved(programId, on) {
  const { data: sess } = await supabase.auth.getSession()
  const uid = sess?.session?.user?.id
  if (!uid) throw new Error('Please sign in first.')
  const q = on
    ? supabase.from('saved_programs').upsert({ user_id: uid, program_id: programId }, { onConflict: 'user_id,program_id', ignoreDuplicates: true })
    : supabase.from('saved_programs').delete().eq('user_id', uid).eq('program_id', programId)
  const { error } = await q
  fail(error, 'Could not update your interested list.')
}

// ---------- Admin spreadsheet import (writes to the database; row level security allows admins only) ----------
const CORE = ['English Language', 'Core Mathematics', 'Integrated Science', 'Social Studies']
const clean = (v) => (v === '' || v === undefined ? null : v)

export async function importCatalog(kind, rows) {
  const out = { added: 0, updated: 0, skipped: [] }

  if (kind === 'schools') {
    const { data: existing, error } = await supabase.from('schools').select('id, name')
    fail(error, 'Could not read schools.')
    const byName = Object.fromEntries(existing.map((x) => [x.name.toLowerCase(), x.id]))
    for (const r of rows) {
      if (!r.name || !r.country) { out.skipped.push(r.name || '(no name)'); continue }
      const row = { name: r.name, country: r.country, type: clean(r.type), category: clean(r.category), city: clean(r.city), website: clean(r.website), verified: !!r.verified, ...(r.logoUrl ? { logo_url: clean(r.logoUrl) } : {}) }
      const id = byName[r.name.toLowerCase()]
      const res = id ? await supabase.from('schools').update(row).eq('id', id) : await supabase.from('schools').insert(row)
      fail(res.error, `Could not save ${r.name}.`)
      id ? out.updated++ : out.added++
    }
  }

  if (kind === 'programs') {
    const { data: schools, error } = await supabase.from('schools').select('id, name')
    fail(error, 'Could not read schools.')
    const schoolId = Object.fromEntries(schools.map((x) => [x.name.toLowerCase(), x.id]))
    for (const r of rows) {
      const sid = schoolId[(r.schoolName || '').toLowerCase()]
      if (!sid || !r.name) { out.skipped.push(`${r.name || '(no name)'} (school "${r.schoolName}" not found, import schools first)`); continue }
      const row = {
        school_id: sid, name: r.name, level: clean(r.level), field: clean(r.field), mode: clean(r.mode) || 'Regular', campus: clean(r.campus), fees_usd: r.feesUsd, duration_years: r.durationYears,
        english_test_waiver: !!r.englishTestWaiver, foundation_available: !!r.foundationAvailable, verified: !!r.verified,
        ...(r.satPolicy !== undefined ? { sat_policy: r.satPolicy, min_wassce_grade: r.minWassceGrade, min_ielts: r.minIelts, min_toefl: r.minToefl, min_duolingo: r.minDuolingo, intl_source_url: r.intlSourceUrl } : {}),
        ...(r.entryNote ? { entry_note: r.entryNote } : {}),
      }
      const { data: found, error: e1 } = await supabase.from('programs').select('id').eq('school_id', sid).eq('name', r.name).eq('mode', clean(r.mode) || 'Regular').maybeSingle()
      fail(e1, 'Could not read programs.')
      let pid = found?.id
      if (pid) {
        fail((await supabase.from('programs').update(row).eq('id', pid)).error, `Could not save ${r.name}.`)
        out.updated++
      } else {
        const ins = await supabase.from('programs').insert(row).select('id').single()
        fail(ins.error, `Could not save ${r.name}.`)
        pid = ins.data.id
        out.added++
      }
      // Requirements are replaced by what the sheet says.
      fail((await supabase.from('program_requirements').delete().eq('program_id', pid)).error, 'Could not update requirements.')
      if (r.requirements?.length) {
        const reqs = r.requirements.map((q) => ({ program_id: pid, subject: q.subject, min_grade: q.minGrade, is_core: CORE.includes(q.subject) }))
        fail((await supabase.from('program_requirements').insert(reqs)).error, 'Could not save requirements.')
      }
      // One cut-off row per year, so the history builds up as years are imported.
      if ((r.cutoffAggregate != null || r.satLow != null) && r.cutoffYear != null) {
        const cut = { program_id: pid, year: r.cutoffYear, cutoff_aggregate: r.cutoffAggregate, sat_low: r.satLow, sat_high: r.satHigh }
        fail((await supabase.from('program_cutoffs').delete().eq('program_id', pid).eq('year', r.cutoffYear)).error, 'Could not update cut-offs.')
        fail((await supabase.from('program_cutoffs').insert(cut)).error, 'Could not save the cut-off.')
      } else if (r.cutoffAggregate != null || r.satLow != null) {
        out.skipped.push(`${r.name}: cut-off ignored because cutoff_year is empty`)
      }
    }
  }

  if (kind === 'scholarships') {
    const { data: existing, error } = await supabase.from('scholarships').select('id, name')
    fail(error, 'Could not read scholarships.')
    const byName = Object.fromEntries(existing.map((x) => [x.name.toLowerCase(), x.id]))
    for (const r of rows) {
      if (!r.name) { out.skipped.push('(no name)'); continue }
      const row = {
        name: r.name, funder: clean(r.funder), country: clean(r.country), funding_type: r.fundingType, level: clean(r.level),
        min_aggregate: r.minAggregate, min_sat: r.minSat, criteria: clean(r.criteria), deadline: clean(r.deadline), link: clean(r.link), verified: !!r.verified,
      }
      const id = byName[r.name.toLowerCase()]
      const res = id ? await supabase.from('scholarships').update(row).eq('id', id) : await supabase.from('scholarships').insert(row)
      fail(res.error, `Could not save ${r.name}.`)
      id ? out.updated++ : out.added++
    }
  }
  return out
}

// Removes the made-up sample rows (flagged demo). Real rows are never touched.
export async function deleteDemoData() {
  const { data: progs } = await supabase.from('programs').select('id').eq('demo', true)
  const ids = (progs || []).map((x) => x.id)
  if (ids.length) {
    fail((await supabase.from('program_requirements').delete().in('program_id', ids)).error, 'Could not remove sample data.')
    fail((await supabase.from('program_cutoffs').delete().in('program_id', ids)).error, 'Could not remove sample data.')
    fail((await supabase.from('programs').delete().in('id', ids)).error, 'Could not remove sample data.')
  }
  fail((await supabase.from('schools').delete().eq('demo', true)).error, 'Could not remove sample schools (they may still have real programs).')
  fail((await supabase.from('scholarships').delete().eq('demo', true)).error, 'Could not remove sample scholarships.')
}

// Scholarships that belong to the schools behind a set of programme results, with the school each programme is at.
// Needs a full plan (the database decides). Returns empty if the school link is not set up yet, so eligibility still works.
export async function listSchoolScholarships(programIds) {
  const ids = [...new Set(programIds.filter(Boolean))]
  if (!ids.length) return { bySchool: {}, schoolOf: {} }
  const { data: progs } = await supabase.from('programs_summary').select('id, school_id').in('id', ids)
  const schoolOf = Object.fromEntries((progs || []).map((p) => [p.id, p.school_id]))
  const schoolIds = [...new Set(Object.values(schoolOf))]
  if (!schoolIds.length) return { bySchool: {}, schoolOf }
  const { data, error } = await supabase.from('scholarships').select('id, name, funder, country, funding_type, level, min_aggregate, min_sat, gender, deadline, link, criteria, school_id, field, award_note').in('school_id', schoolIds)
  if (error) return { bySchool: {}, schoolOf }
  const bySchool = {}
  for (const x of data || []) (bySchool[x.school_id] ||= []).push({ id: x.id, name: x.name, funder: x.funder, country: x.country, fundingType: x.funding_type, level: x.level || '', minAggregate: x.min_aggregate, minSat: x.min_sat, gender: x.gender, deadline: x.deadline || '', link: x.link || '', criteria: x.criteria || '', schoolId: x.school_id, field: x.field || '', awardNote: x.award_note || '' })
  return { bySchool, schoolOf }
}

// Program names for the eligibility pickers. Only the teaser columns, which visitors may read.
export async function listEligibilityPrograms() {
  // One quick call (step290). If the database does not have it yet, use the slower page by page read below.
  const quick = await supabase.rpc('eligibility_programs')
  if (!quick.error && Array.isArray(quick.data)) {
    return quick.data.map((p) => ({
      id: p.id, name: p.name, group: p.group_name || p.name, field: p.field, level: p.level, demo: p.demo, mode: p.mode || 'Regular', campus: p.campus || '', entryQualification: p.entry_qualification || '',
      schoolName: p.school_name || '',
      international: (p.school_country || '').toLowerCase() !== 'ghana',
    }))
  }
  // group_name is the common programme name ("Law") shared by every school that offers it. Until the database has it,
  // fall back to the programme's own name so the page keeps working.
  const ghana = (q) => q.ilike('school_country', 'ghana')
  let progsRes = await fetchAll('programs_summary', 'id, school_id, name, level, field, demo, group_name, mode, campus, entry_qualification', ghana)
  if (progsRes.error) progsRes = await fetchAll('programs_summary', 'id, school_id, name, level, field, demo, group_name, mode, campus', ghana)
  if (progsRes.error) progsRes = await fetchAll('programs_summary', 'id, school_id, name, level, field, demo, group_name', ghana)
  if (progsRes.error) progsRes = await fetchAll('programs_summary', 'id, school_id, name, level, field, demo', ghana)
  const { data: progs, error: e1 } = progsRes
  const { data: schools, error: e2 } = await fetchAll('schools_summary', 'id, name, country')
  fail(e1 || e2, 'Could not load programs.')
  const byId = Object.fromEntries(schools.map((x) => [x.id, x]))
  return progs.map((p) => ({
    id: p.id, name: p.name, group: p.group_name || p.name, field: p.field, level: p.level, demo: p.demo, mode: p.mode || 'Regular', campus: p.campus || '', entryQualification: p.entry_qualification || '',
    schoolName: byId[p.school_id]?.name || '',
    international: (byId[p.school_id]?.country || '').toLowerCase() !== 'ghana',
  }))
}

// The eligibility maths and the cut-offs live on the server. The browser only sends grades and gets labels back.
export async function checkEligibility({ programName, scope, mode, grades, electives, sat }) {
  const { data, error } = await supabase.rpc('check_eligibility', {
    p_program_name: programName, p_scope: scope, p_mode: mode,
    p_grades: grades, p_electives: electives, p_sat: sat ? Number(sat) : null,
  })
  fail(error, 'Could not check eligibility.')
  return data
}

// Masters: compares the student's first-degree class with the class each school states. No thresholds are guessed.
export async function checkMastersEligibility({ programName, degreeClass, cgpa, scope = 'local' }) {
  // The CGPA goes along only when the student typed one, so the check works the same for schools that do not ask for it.
  const args = { p_program_name: programName, p_degree_class: degreeClass, p_scope: scope }
  if (cgpa !== '' && cgpa != null) args.p_cgpa = Number(cgpa)
  let { data, error } = await supabase.rpc('check_masters_eligibility_cgpa', args)
  // Until the database has the scope-aware version, fall back to the older call so the check keeps working.
  if (error && (error.code === 'PGRST202' || /could not find the function/i.test(error.message || ''))) {
    const { p_scope, ...older } = args
    ;({ data, error } = await supabase.rpc('check_masters_eligibility_cgpa', older))
  }
  fail(error, 'Could not check masters eligibility.')
  return data
}

// Top-up programmes: compares the qualification the student holds (a diploma or HND) with the one each school asks for.
export async function checkTopupEligibility({ programName, qualification }) {
  const { data, error } = await supabase.rpc('check_topup_eligibility', { p_program_name: programName, p_qualification: qualification })
  fail(error, 'Could not check top-up eligibility.')
  return data
}

// ---------- Payments (Paystack, through the server function) ----------
// Plan prices from a spreadsheet. The sheet has the price in normal money (for example 49.50); the database keeps
// the smallest unit (pesewas), so we convert here. Existing plans are updated by id, new ids are added.
export async function importPlans(rows) {
  const out = { added: 0, updated: 0, skipped: [] }
  const { data: existing, error } = await supabase.from('plans').select('id')
  fail(error, 'Could not read plans.')
  const have = new Set(existing.map((x) => x.id))
  for (const r of rows) {
    const id = String(r.id || '').trim()
    const price = Number(r.price)
    const months = Number(r.months)
    const currency = String(r.currency || 'GHS').trim().toUpperCase()
    if (!id) { out.skipped.push('(row without id)'); continue }
    if (!Number.isFinite(price) || price <= 0) { out.skipped.push(`${id}: price must be a number above 0`); continue }
    if (!Number.isInteger(months) || months < 1) { out.skipped.push(`${id}: months must be a whole number`); continue }
    if (!/^[A-Z]{3}$/.test(currency)) { out.skipped.push(`${id}: currency must be 3 letters such as GHS`); continue }
    const row = { id, label: (r.label || '').trim() || `${months} months`, months, price_minor: Math.round(price * 100), currency }
    const res = have.has(id)
      ? await supabase.from('plans').update({ label: row.label, months, price_minor: row.price_minor, currency }).eq('id', id)
      : await supabase.from('plans').insert({ ...row, sort: months })
    fail(res.error, `Could not save plan ${id}.`)
    have.has(id) ? out.updated++ : out.added++
  }
  return out
}

export async function listPlans() {
  let res = await supabase.from('plans').select('id, label, months, price_minor, currency, price_usd_cents').order('sort')
  if (res.error) res = await supabase.from('plans').select('id, label, months, price_minor, currency').order('sort') // USD column not added yet
  fail(res.error, 'Could not load plans.')
  return res.data
}

// The GHS per USD rate used to turn USD prices into the amount charged. Null until the database has it.
export async function getRate() {
  const { data } = await supabase.from('fx_rates').select('per_usd, updated_at, source').eq('currency', 'GHS').maybeSingle()
  return data ? { perUsd: Number(data.per_usd), updatedAt: data.updated_at, source: data.source || '' } : null
}

// Owner only. The database refuses anyone else.
export async function ownerGrantPlan(userId, plan, reason) {
  const { data, error } = await supabase.rpc('admin_grant_plan', { p_user: userId, p_plan: plan, p_reason: reason || null })
  fail(error, 'Could not give the plan.')
  return data
}
export async function ownerEndPlan(userId, reason) {
  fail((await supabase.rpc('admin_end_plan', { p_user: userId, p_reason: reason || null })).error, 'Could not end the plan.')
}
// D10. Any staff: everything the person page shows (step219 admin_get_person). payments is null for support.
export async function getPerson(userId) {
  const { data, error } = await supabase.rpc('admin_get_person', { p_user: userId })
  fail(error, 'Could not load this person.')
  return data
}
// D10. Owner or admin: record a refund already made in the Paystack dashboard. Moves no money.
// Returns 'recorded_plan_ended' or 'recorded_plan_kept'.
export async function recordRefund(paymentId, amountMinor, reason, reference) {
  const { data, error } = await supabase.rpc('admin_record_refund', { p_payment: paymentId, p_amount_minor: amountMinor, p_reason: reason, p_reference: reference || null })
  fail(error, 'Could not record the refund.')
  return data
}
// D10. Owner or admin: email the person that their recorded refund was made. Sends once per payment.
export async function sendRefundEmail(paymentId) {
  const { data, error } = await supabase.functions.invoke('staff-users/refund-email', { body: { paymentId } })
  if (error) {
    let msg = ''
    try { msg = (await error.context.json()).error } catch { /* none */ }
    throw new Error(msg || 'Could not send the refund email.')
  }
  return data // { ok: true, already?: true }
}
// Admin or owner: a short-lived link to open a person's uploaded file.
export async function staffDocumentUrl(path) {
  const { data, error } = await supabase.storage.from('documents').createSignedUrl(path, 60)
  fail(error, 'Could not open this file.')
  return data.signedUrl
}
export async function ownerSetRate(rate) {
  fail((await supabase.rpc('admin_set_rate', { p_rate: rate })).error, 'Could not save the rate.')
}
export async function getAccessBreakdown() {
  const { data, error } = await supabase.rpc('admin_access_breakdown')
  fail(error, 'Could not load the access numbers.')
  return data
}
// Staff: accounts by age group and by gender. Throws if step307 is not in the database yet.
export async function getAgeGender() {
  const { data, error } = await supabase.rpc('admin_age_gender')
  fail(error, 'Could not load the age and gender numbers.')
  return data
}
export async function getStudyInterest() {
  const { data, error } = await supabase.rpc('admin_study_interest')
  fail(error, 'Could not load what students want to study.')
  return data || { byLevel: [], byField: [] }
}

// The server looks up the price itself. The browser only says which plan.
export async function startCheckout(plan) {
  const { data, error } = await supabase.functions.invoke('paystack/init', { body: { plan } })
  if (error) {
    let msg = ''
    try { msg = (await error.context.json()).error } catch { /* not JSON */ }
    throw new Error(msg || 'Could not start the payment. Please try again.')
  }
  return data // { url, reference }
}

export async function verifyPayment(reference) {
  const { data, error } = await supabase.functions.invoke('paystack/verify', { body: { reference } })
  if (error) throw new Error('Could not confirm the payment yet. If you were charged, it will appear shortly.')
  return data.status // activated | already_activated | not_paid | rejected
}

// ---------- Admin ----------
// Row-level security lets only admins read every profile and subscription.
// ---------- Parent confirmation ----------
export async function previewParentLink(token) {
  const { data, error } = await supabase.functions.invoke('parent-confirm/preview', { body: { token } })
  if (error) throw new Error('Could not check this link. Please try again.')
  return data // { state: ok | invalid | used | expired, studentFirstName, parentName }
}
export async function confirmParentLink(token) {
  const { data, error } = await supabase.functions.invoke('parent-confirm/confirm', { body: { token } })
  if (error) throw new Error('Could not record your confirmation. Please try again.')
  return data.state // confirmed | invalid | used | expired
}
// Staff only. Emails the parent a new one-time link from Jamba's address (any older link stops working).
export async function emailParentLink(studentId) {
  const { data, error } = await supabase.functions.invoke('parent-confirm/email', { body: { studentId } })
  if (error) {
    let msg = ''
    try { msg = (await error.context.json()).error } catch { /* not JSON */ }
    throw new Error(msg || 'Could not send the email.')
  }
  return data.to
}
// Staff only. Returns a one-time link to give to the parent after checking who they are.
export async function createParentLink(studentId) {
  const { data, error } = await supabase.functions.invoke('parent-confirm/issue', { body: { studentId } })
  if (error) {
    let msg = ''
    try { msg = (await error.context.json()).error } catch { /* not JSON */ }
    throw new Error(msg || 'Could not create the link.')
  }
  return data.url
}
export async function listPendingParents() {
  // Column grants: staff can read only listed columns (select('*') is refused). rejected_at needs step226's grant;
  // until then, fall back to the list without it so the page never goes empty.
  const cols = 'student_id, name, phone, email, confirmed_at'
  const [c0, p] = await Promise.all([
    supabase.from('parent_contacts').select(cols + ', rejected_at').is('confirmed_at', null),
    supabase.from('profiles').select('id, full_name, email'),
  ])
  const c = c0.error ? await supabase.from('parent_contacts').select(cols).is('confirmed_at', null) : c0
  fail(c.error, 'Could not load parent confirmations.')
  const byId = Object.fromEntries((p.data || []).map((x) => [x.id, x]))
  // rejected_at comes from step224; rows staff rejected leave the waiting list.
  return (c.data || []).filter((x) => !x.rejected_at).map((x) => ({ studentId: x.student_id, parentName: x.name, parentPhone: x.phone, parentEmail: x.email, studentName: byId[x.student_id]?.full_name || '', studentEmail: byId[x.student_id]?.email || '' }))
}

// Admin or super admin: takes a request off the waiting list. The student's account stays limited and open links stop working.
export async function rejectParent(studentId) {
  const { error } = await supabase.rpc('admin_reject_parent', { p_student: studentId })
  fail(error, 'Could not reject this request.')
}
// Admin or super admin, after speaking to the parent: opens the student's account without the link.
export async function acceptParent(studentId) {
  const { error } = await supabase.rpc('admin_accept_parent', { p_student: studentId })
  fail(error, 'Could not accept this confirmation.')
}
// Super admin only.
export async function listStaff() {
  const { data, error } = await supabase.rpc('admin_list_staff')
  fail(error, 'Could not load the team.')
  return (data || []).map((x) => ({ userId: x.user_id, email: x.email, fullName: x.full_name, role: x.role, createdAt: x.created_at }))
}
export async function setStaffRole(email, role) {
  const { error } = await supabase.rpc('admin_set_staff_role', { p_email: email, p_role: role })
  fail(error, 'Could not change the role.')
}
// Super admin: removes a student or staff account for good (a private copy goes to the archive). Needs the database function admin_delete_account.
export async function deleteAccount(userId) {
  // Goes through an edge function so the person's uploaded files are removed from storage too.
  const { data, error } = await supabase.functions.invoke('staff-users/delete-account', { body: { userId } })
  if (error) {
    let msg = ''
    try { msg = (await error.context.json()).error } catch { /* none */ }
    throw new Error(msg || 'Could not delete this account.')
  }
  return data
}
// Super admin: move an account to the trash (step223). It is blocked and hidden, and erased for good after 7 days.
export async function trashAccount(userId) {
  const { error } = await supabase.rpc('admin_trash_account', { p_user: userId })
  fail(error, 'Could not delete this account.')
}
export async function restoreAccount(userId) {
  const { error } = await supabase.rpc('admin_restore_account', { p_user: userId })
  fail(error, 'Could not restore this account.')
}
export async function listTrash() {
  const { data, error } = await supabase.rpc('admin_list_trash')
  fail(error, 'Could not load the trash.')
  return (data || []).map((x) => ({ userId: x.user_id, email: x.email, fullName: x.full_name, phone: x.phone, staffRole: x.staff_role, trashedAt: x.trashed_at, trashedBy: x.trashed_by_name, purgeAfter: x.purge_after }))
}
export async function activateAccount(userId) {
  // Staff confirm the email for someone whose confirmation link failed. Goes through an edge function.
  const { data, error } = await supabase.functions.invoke('staff-users/activate-account', { body: { userId } })
  if (error) {
    let msg = ''
    try { msg = (await error.context.json()).error } catch { /* none */ }
    throw new Error(msg || 'Could not activate this account.')
  }
  return data
}
export async function listArchive() {
  const { data, error } = await supabase.rpc('admin_list_archive')
  fail(error, 'Could not load the archive.')
  return (data || []).map((x) => ({ id: x.id, userId: x.original_user_id, email: x.email, fullName: x.full_name, phone: x.phone, staffRole: x.staff_role, deletedAt: x.deleted_at, deletedBy: x.deleted_by, snapshot: x.snapshot || {} }))
}
// Owner and super admin only (step293): clears the personal data from an Archive entry and removes any leftover files.
// Payment records are never touched. Goes through an edge function so the files in storage are removed too.
export async function purgeArchived(archiveId, reason) {
  const { data, error } = await supabase.functions.invoke('staff-users/purge-archived', { body: { archiveId, reason } })
  if (error) {
    let msg = ''
    try { msg = (await error.context.json()).error } catch { /* none */ }
    throw new Error(msg || 'Could not delete this archive entry.')
  }
  return data
}
export async function deleteStaff(userId) {
  const { data, error } = await supabase.rpc('admin_delete_staff', { p_user: userId })
  fail(error, 'Could not delete this staff account.')
  return data
}
// Any staff: edit a student's name and phone.
export async function staffUpdateProfile(userId, fullName, phone) {
  const { error } = await supabase.rpc('staff_update_profile', { p_user: userId, p_full_name: fullName, p_phone: phone })
  fail(error, 'Could not save the changes.')
}
// Any staff: create a student account on the student's behalf. Returns { email, password } once. No subscription is created.
export async function staffCreateStudent(form) {
  const { data, error } = await supabase.functions.invoke('staff-users/create-student', { body: form })
  if (error) {
    let msg = ''
    try { msg = (await error.context.json()).error } catch { /* none */ }
    throw new Error(msg || 'Could not create the account.')
  }
  return data
}
export async function inviteStaff(email, role) {
  const { data, error } = await supabase.rpc('admin_invite_staff', { p_email: email, p_role: role })
  fail(error, 'Could not add this person.')
  return data // 'invited' (no account yet) or 'role_set' (already had an account)
}
export async function listInvites() {
  const { data, error } = await supabase.rpc('admin_list_invites')
  fail(error, 'Could not load invites.')
  return data || []
}
export async function cancelInvite(email) {
  const { error } = await supabase.rpc('admin_cancel_invite', { p_email: email })
  fail(error, 'Could not cancel the invite.')
}
export async function getAdminStats() {
  const { data, error } = await supabase.rpc('admin_stats')
  fail(error, 'Could not load the numbers.')
  return data
}

export async function getAdminChart(metric, days) {
  const { data, error } = await supabase.rpc('admin_chart', { p_metric: metric, p_days: days })
  fail(error, 'Could not load the chart.')
  return data || []
}

export async function getAdminInterest(days) {
  const { data, error } = await supabase.rpc('admin_interest', { p_days: days })
  fail(error, 'Could not load what students are looking at.')
  return data || { byLevel: [], byField: [] }
}

export async function listAuditLog(limit = 200) {
  const { data, error } = await supabase.from('audit_log').select('id, at, actor_id, actor_role, action, target_user, detail').order('id', { ascending: false }).limit(limit)
  fail(error, 'Could not load the activity log.')
  return data || []
}

export async function listUsers() {
  const [p, s, r, un] = await Promise.all([
    supabase.from('profiles').select('id, full_name, email, phone, is_minor, trial_ends_at, created_at, profile_complete, disabled_at').is('trashed_at', null).order('created_at', { ascending: false }),
    supabase.from('subscriptions').select('user_id, plan, status, expires_at'),
    supabase.rpc('list_staff_roles'),
    supabase.rpc('list_unconfirmed_users'),
  ])
  const roles = Object.fromEntries((r.data || []).map((x) => [x.user_id, x.role]))
  const unconfirmed = new Set((un.data || []).map((x) => x.user_id)) // empty if the database function is not installed yet
  fail(p.error, 'Could not load users.')
  const subs = Object.fromEntries((s.data || []).map((x) => [x.user_id, x]))
  return (p.data || []).map((u) => ({
    id: u.id,
    fullName: u.full_name,
    email: u.email,
    phone: u.phone,
    isMinor: u.is_minor,
    role: 'student',
    staffRole: roles[u.id] || null,
    createdAt: u.created_at,
    trialEndsAt: u.trial_ends_at,
    profileComplete: u.profile_complete,
    disabled: !!u.disabled_at,
    unconfirmed: unconfirmed.has(u.id),
    subscription: subs[u.id] ? { plan: subs[u.id].plan, status: subs[u.id].status, expiresAt: subs[u.id].expires_at } : null,
  }))
}


// ---------- Server-side browsing (programmes abroad are too many to download, so each page asks for what it shows) ----------
const toScope = (scope) => (scope === 'all' ? 'all' : scope === 'international' || scope === 'intl' ? 'intl' : 'local')

function mapFull(f, school) {
  const latest = [...(f?.program_cutoffs || [])].sort((a, b) => b.year - a.year)[0]
  return {
    id: f.id, schoolId: f.school_id, schoolName: school?.name || '', schoolCountry: school?.country || '', name: f.name, level: f.level, field: f.field, demo: f.demo, mode: f.mode || 'Regular', campus: f.campus || '',
    international: school ? !isLocalCountry(school.country) : false,
    feesUsd: f.fees_usd ?? null, feesGhs: f.fees_ghs ?? null, feeAmount: f.fee_amount != null ? Number(f.fee_amount) : null, feeCurrency: f.fee_currency || '', entryNote: f.entry_note || '', mastersFormat: f.masters_format || '', entryQualification: f.entry_qualification || '', minDegreeClass: f.min_degree_class || '', minGpa: f.min_gpa != null ? Number(f.min_gpa) : null, grePolicy: f.gre_policy || '', minGre: f.min_gre ?? null, credentialEval: f.credential_eval || '', durationYears: f.duration_years ?? null,
    satPolicy: f.sat_policy || '', minWassceGrade: f.min_wassce_grade || '', wassceAlone: f.wassce_alone ?? null, wassceCounts: f.wassce_counts || null, wassceAverage: f.wassce_average || null, minWassceEnglish: f.min_wassce_english || '', subjectNeeds: f.subject_needs ?? null, minIelts: f.min_ielts != null ? Number(f.min_ielts) : null, minToefl: f.min_toefl ?? null, minDuolingo: f.min_duolingo ?? null,
    schoolUg: school?.admission_ug || '', schoolPg: school?.admission_pg || '', schoolEnglish: school?.admission_english || '',
    englishTestWaiver: !!f.english_test_waiver, foundationAvailable: !!f.foundation_available, verified: !!f.verified,
    requirements: (f.program_requirements || []).map((r) => ({ subject: r.subject, minGrade: r.min_grade })),
    cutoffAggregate: latest?.cutoff_aggregate ?? null, cutoffYear: latest?.year ?? null,
    satLow: latest?.sat_low ?? null, satHigh: latest?.sat_high ?? null,
  }
}

const mapSchool = (x) => x && ({ id: x.id, name: x.name, country: x.country, type: x.type, city: x.city, website: x.website || '', category: x.category || '', logoUrl: x.logo_url || logoFor(x.name), verified: x.verified, demo: x.demo, programCount: x.program_count ?? 0, imageUrl: x.image_url || '', imageCredit: x.image_credit || '', logoCredit: x.logo_credit || '', description: x.description || '', descriptionCredit: x.description_credit || '', admission: x.admission_info || null, admissionLink: x.admission_link || '', admissionChecked: x.admission_checked || '' })

// One page of programmes (grouped by school, name and level). Returns { rows, total }.
async function searchProgramsRaw({ scope, q = '', field = '', level = '', school = null, country = '', limit = 24, offset = 0 }) {
  const { data, error } = await publicRpc('search_programs_c', { p_scope: toScope(scope), p_q: q, p_field: field, p_level: level, p_school: school, p_country: country, p_limit: limit, p_offset: offset })
  fail(error, 'Could not load programs.')
  const rows = (data || []).map((r) => ({
    id: r.id, schoolId: r.school_id, name: r.name, level: r.level, field: r.field, variantCount: r.variants, modes: r.modes || [],
    schoolName: r.school_name, schoolCity: r.school_city, schoolCountry: r.school_country, schoolLogo: r.school_logo || logoFor(r.school_name),
  }))
  return { rows, total: data?.[0] ? Number(data[0].total) : 0 }
}

// Results are remembered for the visit, so going back to a list does not search again. Failures are not kept.
// A search can fail for a moment (slow database, weak connection). Try once more before giving up, so visitors do not see a blank list.
// Only once, after a random 1 to 2.5 seconds: on 7 Dec 2026 three quick tries from every visitor tripled the load on a database that was already slow.
export async function retrying(fn, tries = 2) {
  let last
  for (let i = 0; i < tries; i++) {
    try { return await fn() } catch (e) { last = e; if (i < tries - 1) await new Promise((r) => setTimeout(r, 1000 + Math.random() * 1500)) }
  }
  throw last
}
const SEARCH_TTL = 10 * 60 * 1000
const searchCache = new Map()
function remember(name, fn) {
  return (args) => {
    const key = `${name}|${JSON.stringify(args)}`
    const hit = searchCache.get(key)
    if (hit && Date.now() - hit.at < SEARCH_TTL) return hit.promise
    const promise = retrying(() => fn(args))
    searchCache.set(key, { at: Date.now(), promise })
    promise.catch(() => searchCache.delete(key))
    if (searchCache.size > 300) searchCache.delete(searchCache.keys().next().value)
    return promise
  }
}
export const clearSearchCache = () => searchCache.clear()

// One page of schools from the server. Each comes with how many of its programs match the search and filters.
async function searchSchoolsRaw({ scope, q = '', field = '', level = '', kind = '', country = '', limit = 12, offset = 0 }) {
  const { data, error } = await publicRpc('search_schools', { p_scope: toScope(scope), p_q: q, p_field: field, p_level: level, p_kind: kind, p_country: country, p_limit: limit, p_offset: offset })
  fail(error, 'Could not load schools.')
  const rows = (data || []).map((r) => ({
    school: { id: r.id, name: r.name, country: r.country, city: r.city, type: r.type, category: r.category || '', logoUrl: r.logo_url || logoFor(r.name), verified: r.verified, programCount: r.program_count },
    count: r.program_count, matched: r.matched || 0, matches: r.matches || [],
  }))
  return { rows, total: data?.[0] ? Number(data[0].total) : 0 }
}

// One school with its website (website needs full access, the summary view does not carry it).
export async function getSchool(id) {
  // Visitors who are not signed in are always refused the full table, so do not ask (8 Dec 2026: one wasted 401 per page).
  const { data: sess } = await supabase.auth.getSession()
  const [s, f] = await Promise.all([
    supabase.from('schools_summary').select('*').eq('id', id).maybeSingle(),
    sess.session ? supabase.from('schools').select('website, image_url, image_credit, logo_credit, description, description_credit, admission_info, admission_link, admission_checked').eq('id', id).maybeSingle() : { data: null },
  ])
  fail(s.error, 'Could not load the school.')
  return s.data ? mapSchool({ ...s.data, ...(f.data || {}) }) : null
}

// Every way of studying one programme (all rows with the same school, name and level), with requirements and cut-offs.
// PostgREST reads a value that starts with a double quote as a quoted string, so wrap and escape such names.
const eqVal = (v) => (/["\\]/.test(v) ? `"${v.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"` : v)
export async function getProgramGroup(id) {
  const head = await supabase.from('programs_summary').select('id, school_id, name, level').eq('id', id).maybeSingle()
  fail(head.error, 'Could not load the program.')
  if (!head.data) return null
  const school = await getSchool(head.data.school_id)
  let q = supabase.from('programs').select('*, program_requirements(subject, min_grade), program_cutoffs(year, cutoff_aggregate, sat_low, sat_high)').eq('school_id', head.data.school_id).eq('name', eqVal(head.data.name))
  q = head.data.level ? q.eq('level', head.data.level) : q.is('level', null)
  const { data, error } = await q
  fail(error, 'Could not load the program details.')
  let rows = data || []
  // Summary-only accounts (trial ended, no plan) cannot read the full table, so show the summary facts and let the page lock the rest.
  if (!rows.length) {
    let s = supabase.from('programs_summary').select('id, school_id, name, level, field, demo, mode, campus').eq('school_id', head.data.school_id).eq('name', eqVal(head.data.name))
    s = head.data.level ? s.eq('level', head.data.level) : s.is('level', null)
    const sum = await s
    fail(sum.error, 'Could not load the program details.')
    rows = sum.data || []
  }
  return { school, variants: rows.map((f) => mapFull(f, school)) }
}

// Full details for a list of programme ids (used by Interested and the eligibility checks).
export async function getProgramsFull(ids) {
  if (!ids.length) return []
  // The parts are fetched at the same time, not one after another.
  const parts = []
  for (let i = 0; i < ids.length; i += 80) parts.push(ids.slice(i, i + 80))
  const results = await Promise.all(parts.map((part) => supabase.from('programs').select('*, schools(id, name, country, type, city, category, logo_url, demo, verified, admission_ug:admission_info->>ug, admission_pg:admission_info->>pg, admission_english:admission_info->>english), program_requirements(subject, min_grade), program_cutoffs(year, cutoff_aggregate, sat_low, sat_high)').in('id', part)))
  const out = []
  for (const { data, error } of results) {
    fail(error, 'Could not load the programs.')
    for (const f of data || []) out.push(mapFull(f, f.schools))
  }
  return out
}

// Details already downloaded in this visit, so changing a grade or a score fetches only the programmes that are new to the list.
const eligibleDetails = new Map()
// Abroad programmes ranked against the student's answers by the database, best chance first (step329). Returns { items, total }.
export async function eligiblePrograms({ level, q = '', countries = [], grades = [], subjects = [], sat = 0, test = 'none', score = '', cls = '', gpa = '' }) {
  const num = (v) => (v !== '' && Number.isFinite(Number(v)) ? Number(v) : null)
  const { data, error } = await supabase.rpc('intl_eligibility', { p_level: level, p_q: q, p_countries: countries, p_grades: grades, p_sat: sat, p_test: test, p_score: num(score), p_class: cls, p_gpa: num(gpa), p_subjects: subjectKeys(subjects) })
  fail(error, 'Could not check your eligibility.')
  const ids = (data || []).map((x) => x.id)
  for (const p of await getProgramsFull(ids.filter((id) => !eligibleDetails.has(id)))) eligibleDetails.set(p.id, p)
  return { items: ids.map((id) => eligibleDetails.get(id)).filter(Boolean), total: data?.[0] ? Number(data[0].total) : 0 }
}
export const searchPrograms = remember('p', searchProgramsRaw)
export const searchSchools = remember('s', searchSchoolsRaw)
