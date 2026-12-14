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
/**
 * Accepts the project URL in the forms people commonly copy from the Supabase
 * dashboard and reduces it to what the client needs (`https://<ref>.supabase.co`):
 * - with a path such as `/rest/v1/` or a trailing slash
 * - without `https://`
 * - the dashboard address `https://supabase.com/dashboard/project/<ref>`
 */
export function normalizeSupabaseUrl(raw: string | undefined): string | undefined {
  const value = raw?.trim().replace(/^['"]|['"]$/g, '')
  if (!value) return undefined
  const dashboard = value.match(/supabase\.com\/dashboard\/project\/([a-z0-9]+)/i)
  if (dashboard) return `https://${dashboard[1].toLowerCase()}.supabase.co`
  try {
    return new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`).origin
  } catch {
    return value
  }
}

const url = normalizeSupabaseUrl(import.meta.env.VITE_SUPABASE_URL)
const key = (import.meta.env.VITE_SUPABASE_ANON_KEY ?? import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY)
  ?.trim()
  .replace(/^['"]|['"]$/g, '')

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
    // Our own database checks explain the reason; show it. Generic Postgres refusals get a plain sentence.
    const own = e?.message && !/row-level security|permission denied|violates/i.test(e.message)
    return own ? e.message! : 'Your account is not allowed to do this.'
  }
  if (e?.code === '23505') return 'This already exists.'
  if (e?.code === '23503') return 'This is still used somewhere else.'
  return e?.message || fallback
}
