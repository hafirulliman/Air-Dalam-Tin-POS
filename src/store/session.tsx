/**
 * PHASE 1 DEMO SESSION — not real security.
 *
 * Lets you preview the app as the Owner or the Cashier. The choice is kept
 * on this device only. Real sign-in with Supabase Authentication and
 * database-enforced permissions arrives in Phase 2.
 */
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import type { AppUser, Role } from '@/types'
import { SAMPLE_USERS } from '@/data/sampleData'

const STORAGE_KEY = 'adt.demoSession.v1'

interface SessionValue {
  user: AppUser | null
  signInDemo: (role: Role) => void
  signOut: () => void
}

const SessionContext = createContext<SessionValue | null>(null)

function loadUser(): AppUser | null {
  try {
    const role = localStorage.getItem(STORAGE_KEY)
    return SAMPLE_USERS.find((u) => u.role === role) ?? null
  } catch {
    return null
  }
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AppUser | null>(loadUser)

  const signInDemo = useCallback((role: Role) => {
    localStorage.setItem(STORAGE_KEY, role)
    setUser(SAMPLE_USERS.find((u) => u.role === role) ?? null)
  }, [])

  const signOut = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY)
    setUser(null)
  }, [])

  const value = useMemo(() => ({ user, signInDemo, signOut }), [user, signInDemo, signOut])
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
