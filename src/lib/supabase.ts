import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/types/database'

/**
 * Supabase connection.
 *
 * The URL and the anon/publishable key come from environment variables
 * (see .env.example). The anon key is designed to be public: the database
 * security rules (Row Level Security) decide what each signed-in user can do.
 * NEVER put the service_role / secret key in this app.
 */
const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = (import.meta.env.VITE_SUPABASE_ANON_KEY ?? import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY) as string | undefined

export const supabaseConfigured = Boolean(url && key)

export const supabase: SupabaseClient<Database> = supabaseConfigured
  ? createClient<Database>(url!, key!, {
      auth: { persistSession: true, autoRefreshToken: true, storageKey: 'adt.auth' },
      realtime: { params: { eventsPerSecond: 10 } },
    })
  : (null as unknown as SupabaseClient<Database>)

/** True when a failure was caused by the network rather than by the database saying "no" */
export function isNetworkError(error: unknown): boolean {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return true
  const msg = String((error as { message?: string })?.message ?? error ?? '')
  return /Failed to fetch|NetworkError|Load failed|fetch failed|Network request failed|AbortError|aborted|timed? ?out/i.test(msg)
}

/** Turns a Supabase/Postgres error into a sentence for the user */
export function errorMessage(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (isNetworkError(error)) return 'No connection to the server. Check the internet and try again.'
  const e = error as { message?: string; code?: string }
  if (e?.code === '42501' || /row-level security|permission denied/i.test(e?.message ?? '')) {
    return 'Your account is not allowed to do this.'
  }
  if (e?.code === '23505') return 'This already exists.'
  if (e?.code === '23503') return 'This is still used somewhere else.'
  return e?.message || fallback
}
