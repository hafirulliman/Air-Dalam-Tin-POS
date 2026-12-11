/**
 * Sign-in with Supabase Authentication (email + password).
 *
 * After sign-in we load the user's profile (name + role). The profile is also
 * remembered on the device so the POS can still open if the internet is down
 * when the app starts. What a user may do is enforced by the database
 * (Row Level Security), not by this file.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { AppUser, Role } from '@/types'
import { fetchProfile } from '@/data/api'
import { isNetworkError, supabase } from '@/lib/supabase'
import { loadCatalog, resetAppData } from './dataStore'
import { resetShifts } from './shift'
import { setLiveAuth, startLive, stopLive } from './live'

const PROFILE_KEY = 'adt.profile.v1'

type Status = 'loading' | 'signedOut' | 'signedIn'

interface SessionValue {
  status: Status
  user: AppUser | null
  /** Why the last sign-in attempt or session was refused */
  notice: string | null
  signIn: (email: string, password: string) => Promise<string | null>
  signOut: () => Promise<void>
}

const SessionContext = createContext<SessionValue | null>(null)

function cachedProfile(id: string): AppUser | null {
  try {
    const p = JSON.parse(localStorage.getItem(PROFILE_KEY) ?? 'null') as AppUser | null
    return p && p.id === id ? p : null
  } catch {
    return null
  }
}

/** Explains database setup problems in plain words, keeping the technical detail for support */
function describeSetupError(e: unknown): string {
  const err = e as { code?: string; message?: string }
  const detail = [err?.code, err?.message].filter(Boolean).join(' ')
  if (err?.code === '42501') {
    return `Signed in, but the app is not allowed to read the database tables. Run the database file supabase/migrations/20261212000001_explicit_grants.sql in the Supabase SQL Editor. (${detail})`
  }
  if (err?.code === '42P01' || err?.code === 'PGRST205') {
    return `Signed in, but the database tables are missing. Run the database setup file in the Supabase SQL Editor. (${detail})`
  }
  return `Signed in, but your account could not be loaded: ${detail || 'unknown error'}`
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status>('loading')
  const [user, setUser] = useState<AppUser | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false

    async function enter(userId: string, accessToken: string) {
      let profile: AppUser | null = null
      let loadError: string | null = null
      try {
        profile = await fetchProfile(userId)
      } catch (e) {
        // Offline start: use the profile saved on this device
        if (isNetworkError(e)) profile = cachedProfile(userId)
        else loadError = describeSetupError(e)
      }
      if (cancelled) return
      if (loadError) {
        setNotice(loadError)
        await supabase.auth.signOut()
        return
      }
      if (!profile || !profile.active) {
        setNotice(profile ? 'This account has been disabled by the owner.' : 'This account has no profile yet. Ask the owner to check Users.')
        await supabase.auth.signOut()
        return
      }
      localStorage.setItem(PROFILE_KEY, JSON.stringify(profile))
      setLiveAuth(accessToken)
      setUser(profile)
      setStatus('signedIn')
      void loadCatalog()
      startLive()
    }

    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (session?.user) {
        if (event === 'TOKEN_REFRESHED') {
          setLiveAuth(session.access_token)
          return
        }
        if (event === 'INITIAL_SESSION' || event === 'SIGNED_IN') {
          // Run outside the auth callback (Supabase recommends not awaiting inside it)
          setTimeout(() => void enter(session.user.id, session.access_token), 0)
        }
      } else {
        stopLive()
        resetAppData()
        resetShifts()
        setUser(null)
        setStatus('signedOut')
      }
    })
    return () => {
      cancelled = true
      data.subscription.unsubscribe()
    }
  }, [])

  const signIn = useCallback(async (email: string, password: string) => {
    setNotice(null)
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    if (!error) return null
    if (isNetworkError(error)) return 'No internet connection. Connect and try again.'
    if (/invalid login credentials/i.test(error.message)) return 'Wrong email or password.'
    if (/email not confirmed/i.test(error.message)) return 'This email address has not been confirmed yet.'
    return error.message
  }, [])

  const signOut = useCallback(async () => {
    localStorage.removeItem(PROFILE_KEY)
    // Sign out locally even if the server can't be reached
    await supabase.auth.signOut({ scope: 'local' })
  }, [])

  const value = useMemo(() => ({ status, user, notice, signIn, signOut }), [status, user, notice, signIn, signOut])
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
}

export function useSession(): SessionValue {
  const ctx = useContext(SessionContext)
  if (!ctx) throw new Error('useSession must be used inside SessionProvider')
  return ctx
}

/** The signed-in user. Only use inside screens that require sign-in. */
export function useCurrentUser(): AppUser {
  const { user } = useSession()
  if (!user) throw new Error('Not signed in')
  return user
}

export function homePathFor(role: Role): string {
  return role === 'owner' ? '/dashboard' : '/pos'
}
