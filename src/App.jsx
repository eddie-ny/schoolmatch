import { lazy as reactLazy, Suspense, useEffect, useState } from 'react'
import { ADMIN_PATH, SUPPORT_PATH } from './lib/staffPaths'
import { Routes, Route, useLocation, Navigate } from 'react-router-dom'
import { Analytics } from '@vercel/analytics/react'
import Layout from './components/Layout'
import { analyticsAllowed, CHOICE_EVENT } from './components/CookieBanner'
import Home from './pages/Home'
import Landing from './pages/Landing'
import { SHOW_INTERNATIONAL } from './lib/constants'
import { RouteSeo } from './lib/seo'
function ToLocal() {
  const { pathname, search } = useLocation()
  return <Navigate to={`/local${pathname}${search}`} replace />
}

// After a new version goes live, an open tab can ask for a page file that no longer exists. Reload once to get the new files.
const lazy = (load) => reactLazy(() => load().then(
  (m) => { try { sessionStorage.removeItem('chunk-reloaded') } catch { /* ignore */ } return m },
  (err) => {
    if (window.__chunkReloading) return new Promise(() => {})
    let done = true
    try { done = sessionStorage.getItem('chunk-reloaded') === '1'; if (!done) sessionStorage.setItem('chunk-reloaded', '1') } catch { /* ignore */ }
    if (done) throw err
    window.location.reload()
    return new Promise(() => {})
  },
))
const Schools = lazy(() => import('./pages/Schools').then((m) => ({ default: m.Schools })))
const SchoolDetail = lazy(() => import('./pages/SchoolDetail'))
const Abroad = lazy(() => import('./pages/Abroad'))
const International = lazy(() => import('./pages/International'))
const InternationalEligibility = lazy(() => import('./pages/InternationalEligibility'))
const SatClasses = lazy(() => import('./pages/SatClasses'))
const SatTest = lazy(() => import('./pages/SatTest'))
const Scholarships = lazy(() => import('./pages/Scholarships'))
const ScholarshipDetail = lazy(() => import('./pages/ScholarshipDetail'))
const Eligibility = lazy(() => import('./pages/Eligibility'))
const Login = lazy(() => import('./pages/Auth').then((m) => ({ default: m.Login })))
const Signup = lazy(() => import('./pages/Auth').then((m) => ({ default: m.Signup })))
const ForgotPassword = lazy(() => import('./pages/Auth').then((m) => ({ default: m.ForgotPassword })))
const ResetPassword = lazy(() => import('./pages/Auth').then((m) => ({ default: m.ResetPassword })))
const Profile = lazy(() => import('./pages/Profile'))
const Pricing = lazy(() => import('./pages/Pricing'))
const Admin = lazy(() => import('./pages/Admin'))
const Support = lazy(() => import('./pages/Support'))
const Complaints = lazy(() => import('./pages/Complaints'))
const Contact = lazy(() => import('./pages/Contact'))
const Interested = lazy(() => import('./pages/Interested'))
const Invite = lazy(() => import('./pages/Invite'))
const ProgramDetail = lazy(() => import('./pages/ProgramDetail'))
const Programs = lazy(() => import('./pages/Programs'))
const Privacy = lazy(() => import('./pages/Privacy'))
const DeleteAccount = lazy(() => import('./pages/DeleteAccount'))
const GetApp = lazy(() => import('./pages/GetApp'))
const Settings = lazy(() => import('./pages/Settings'))
const Legal = lazy(() => import('./pages/Legal'))
const ParentConfirm = lazy(() => import('./pages/ParentConfirm'))
const NotFound = lazy(() => import('./pages/NotFound'))

// Visitor counts for the Vercel dashboard. Staff pages and the parent link page (which carries a token) are not counted.
const skipAnalytics = (event) => {
  const path = new URL(event.url, window.location.origin).pathname
  if (path.startsWith(ADMIN_PATH) || path.startsWith(SUPPORT_PATH)) return null
  return /\/(parent-confirm|reset-password)(\/|\?|$)/.test(event.url) ? null : event
}

// Every move to another page starts at the top. Changing a filter on the same page does not scroll.
// The next page loads in pieces (the page code, then the catalogue), and the page grows as it fills in, so the top is
// held for a moment after the move. It lets go as soon as the visitor scrolls or touches the screen.
function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    if ('scrollRestoration' in window.history) window.history.scrollRestoration = 'manual'
    window.scrollTo(0, 0)
    let holding = true
    const top = () => { if (holding && window.scrollY > 0) window.scrollTo(0, 0) }
    const stop = () => { holding = false }
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(top) : null
    ro?.observe(document.body)
    const timer = setTimeout(stop, 1500)
    window.addEventListener('wheel', stop, { passive: true, once: true })
    window.addEventListener('touchstart', stop, { passive: true, once: true })
    window.addEventListener('keydown', stop, { once: true })
    return () => { stop(); clearTimeout(timer); ro?.disconnect(); window.removeEventListener('wheel', stop); window.removeEventListener('touchstart', stop); window.removeEventListener('keydown', stop) }
  }, [pathname])
  return null
}

export default function App() {
  // Visit counting runs only after the person accepts the cookie notice.
  const [counting, setCounting] = useState(analyticsAllowed)
  useEffect(() => {
    const update = () => setCounting(analyticsAllowed())
    window.addEventListener(CHOICE_EVENT, update)
    return () => window.removeEventListener(CHOICE_EVENT, update)
  }, [])
  return (
    <>
    <ScrollToTop />
    <RouteSeo />
    {counting && <Analytics beforeSend={skipAnalytics} />}
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<Landing />} />
        <Route path="/local" element={<Home />} />
        <Route path="/local/schools" element={<Schools />} />
        <Route path="/local/schools/:id" element={<SchoolDetail />} />
        <Route path="/local/programs" element={<Programs />} />
        <Route path="/local/programs/:id" element={<ProgramDetail />} />
        <Route path="/local/scholarships" element={<Scholarships />} />
        <Route path="/local/scholarships/:id" element={<ScholarshipDetail />} />
        <Route path="/local/eligibility" element={<Eligibility />} />
        <Route path="/international" element={<International />} />
        <Route path="/international/schools" element={<Schools />} />
        <Route path="/international/schools/:id" element={<SchoolDetail />} />
        <Route path="/international/programs" element={<Programs />} />
        <Route path="/international/programs/:id" element={<ProgramDetail />} />
        <Route path="/international/scholarships" element={<Scholarships />} />
        <Route path="/international/scholarships/:id" element={<ScholarshipDetail />} />
        <Route path="/international/eligibility" element={<InternationalEligibility />} />
        <Route path="/international/sat" element={<SatTest />} />
        <Route path="/international/sat-classes" element={<SatClasses />} />
        {/* Old addresses still work and go to the Local side. */}
        <Route path="/schools" element={<ToLocal />} />
        <Route path="/schools/:id" element={<ToLocal />} />
        <Route path="/programs" element={<ToLocal />} />
        <Route path="/programs/:id" element={<ToLocal />} />
        <Route path="/scholarships" element={<ToLocal />} />
        <Route path="/eligibility" element={<ToLocal />} />
        {SHOW_INTERNATIONAL && <Route path="/abroad" element={<Abroad />} />}
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="/profile" element={<Profile />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/pricing" element={<Pricing />} />
        <Route path={`${ADMIN_PATH}/*`} element={<Admin />} />
        <Route path={`${SUPPORT_PATH}/*`} element={<Support />} />
        <Route path="/complaints" element={<Complaints />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/interested" element={<Interested />} />
        <Route path="/invite" element={<Invite />} />
        <Route path="/privacy" element={<Privacy />} />
        <Route path="/delete-account" element={<DeleteAccount />} />
        <Route path="/app" element={<GetApp />} />
        <Route path="/parent-confirm" element={<ParentConfirm />} />
        <Route path="/terms" element={<Legal page="terms" />} />
        <Route path="/acceptable-use" element={<Legal page="acceptable-use" />} />
        <Route path="/refunds" element={<Legal page="refunds" />} />
        <Route path="/cookies" element={<Legal page="cookies" />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
    </>
  )
}
