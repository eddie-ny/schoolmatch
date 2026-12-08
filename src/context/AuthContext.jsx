import { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react'
import * as api from '../lib/api'
import { supabase } from '../lib/supabase'
import { getAccess } from '../lib/access'
import { Sentry } from '../lib/sentry'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [recovering, setRecovering] = useState(false)
  const [notice, setNotice] = useState('')
  const [mfa, setMfa] = useState({ current: 'aal1', next: 'aal1' })
  // Bumped on sign out so a slow in-flight refresh can never put the old user back.
  const generation = useRef(0)

  const refresh = useCallback(async () => {
    const gen = generation.current
    try {
      const u = await api.getCurrentUser()
      if (u?.disabled) {
        // A disabled account is signed out straight away.
        generation.current += 1
        setUser(null)
        api.signOut().catch(() => {})
        return
      }
      if (u && !u.mfaPending) { const m = await api.mfaState(); if (gen === generation.current) setMfa(m) }
      if (gen === generation.current) { setUser(u); api.setFreshReads(!!u && u.role !== 'student') }
    } catch (e) {
      console.error(e)
      if (gen === generation.current) setUser(null)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') {
        setRecovering(true)
        // If the email link landed anywhere else (for example the home page), take the person to the reset form.
        if (window.location.pathname !== '/reset-password') window.location.replace('/reset-password')
      }
      if (!session) {
        setUser(null)
        api.setFreshReads(false)
        setLoading(false)
        return
      }
      // A token refresh (about once an hour, and when a tab wakes up) does not change the account, so do not reload it (7 requests each time).
      if (event === 'TOKEN_REFRESHED') return
      // Do not call Supabase directly inside this callback; defer to avoid a deadlock.
      setTimeout(refresh, 0)
    })
    return () => data.subscription.unsubscribe()
  }, [refresh])

  // Crash reports carry the account id only (no name, email or grades), so Sentry can count how many people an error hits.
  useEffect(() => { Sentry.setUser(user?.id ? { id: user.id } : null) }, [user?.id])

  // Sign out after 30 minutes with no activity. This runs in the browser only (the server-side
  // inactivity timeout is a paid Supabase feature), so it protects shared computers, not stolen tokens.
  useEffect(() => {
    if (!user) return
    let t
    const reset = () => { clearTimeout(t); t = setTimeout(() => { generation.current += 1; setUser(null); setNotice('You were signed out after 30 minutes of inactivity.'); api.signOut().catch(() => {}) }, 30 * 60 * 1000) }
    const evts = ['pointerdown', 'keydown', 'scroll', 'touchstart']
    evts.forEach((e) => window.addEventListener(e, reset, { passive: true }))
    reset()
    return () => { clearTimeout(t); evts.forEach((e) => window.removeEventListener(e, reset)) }
  }, [user])

  const signUp = useCallback((form) => api.signUp(form), [])
  const signIn = useCallback((e, p) => api.signIn(e, p), [])
  const signOut = useCallback(async () => {
    generation.current += 1
    setUser(null) // the screen updates at once; the server call finishes in the background
    setNotice('You have been signed out.')
    try {
      await api.signOut()
    } catch (e) {
      console.error(e)
    }
  }, [])
  const saveProfile = useCallback(async (p) => { await api.saveProfile(user.id, p); await refresh() }, [user, refresh])
  const saveResults = useCallback(async (r) => { await api.saveResults(user.id, r); await refresh() }, [user, refresh])
  const saveSat = useCallback(async (v) => { await api.saveSat(user.id, v); await refresh() }, [user, refresh])
  const addDocument = useCallback(async (f) => { await api.uploadDocument(user.id, f); await refresh() }, [user, refresh])
  const removeDocument = useCallback(async (d) => { await api.removeDocument(d); await refresh() }, [refresh])

  const access = getAccess(user)
  const profileComplete = !!(user?.profile?.shsAttended && user?.profile?.shsProgram)
  const parentPending = !!(user?.isMinor && !user?.parent?.confirmedAt)

  return (
    <AuthContext.Provider
      value={{
        user, loading, notice, clearNotice: () => setNotice(''), access, mfa, mfaNeeded: !!user?.mfaPending, profileComplete, parentPending, recovering,
        signUp, signIn, signOut, saveProfile, saveResults, saveSat, addDocument, removeDocument, refresh,
        requestPasswordReset: api.requestPasswordReset,
        resendConfirmation: api.resendConfirmation,
        verifySignupCode: api.verifySignupCode,
        phoneConfirmEnabled: api.phoneConfirmEnabled,
        sendPhoneCode: api.sendPhoneCode,
        checkPhoneCode: api.checkPhoneCode,
        sendContactCode: api.sendContactCode,
        checkContactCode: async (ch, code) => { await api.checkContactCode(ch, code); await refresh() },
        setNewPassword: async (pw) => { await api.setNewPassword(pw); setRecovering(false) },
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export const useAuth = () => useContext(AuthContext)
