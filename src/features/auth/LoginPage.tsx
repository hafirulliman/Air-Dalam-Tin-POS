import { useState, type FormEvent } from 'react'
import { LogIn, TriangleAlert } from 'lucide-react'
import { Mascot } from '@/components/brand/Logo'
import { Field, Input } from '@/components/ui/Field'
import { Button } from '@/components/ui/Button'
import { Notice } from '@/components/ui/misc'
import { supabaseConfigured } from '@/lib/supabase'
import { useBrowserOnline } from '@/store/connection'
import { useSession } from '@/store/session'

function Backdrop({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative flex min-h-dvh items-center justify-center overflow-hidden px-4 py-10">
      <div
        aria-hidden
        className="pointer-events-none absolute -top-40 left-1/2 h-[520px] w-[820px] -translate-x-1/2 rounded-full opacity-50 blur-3xl"
        style={{ background: 'radial-gradient(closest-side, rgb(47 123 246 / 0.35), transparent)' }}
      />
      <div className="relative w-full max-w-md animate-pop">
        <div className="mb-6 flex flex-col items-center gap-3">
          <Mascot className="h-36 drop-shadow-[0_12px_24px_rgb(0_0_0/0.45)] sm:h-44" />
          <div className="text-center leading-none">
            <div className="text-2xl font-extrabold tracking-tight text-text italic">
              Air Dalam <span className="text-brand-ink">Tin</span>
            </div>
            <div className="mt-1.5 text-[11px] font-semibold tracking-[0.18em] text-subtle uppercase">Point of Sale</div>
          </div>
        </div>
        {children}
      </div>
    </div>
  )
}

/** Shown when the deployment is missing its Supabase settings */
function SetupRequired() {
  return (
    <Backdrop>
      <div className="card space-y-4 p-6 sm:p-8">
        <div className="flex items-center gap-2 text-warning-ink">
          <TriangleAlert className="size-5" />
          <h1 className="text-lg font-bold">Setup required</h1>
        </div>
        <p className="text-sm text-muted">
          This copy of the app is not connected to a database yet. Add these two environment variables (in Vercel:
          Project → Settings → Environment Variables), then redeploy:
        </p>
        <ul className="space-y-1 rounded-xl bg-panel p-3 font-mono text-xs text-text">
          <li>VITE_SUPABASE_URL</li>
          <li>VITE_SUPABASE_ANON_KEY</li>
        </ul>
        <p className="text-xs text-subtle">
          Both are in Supabase → Project Settings → API. Use the <b>anon / publishable</b> key only — never the service_role
          (secret) key.
        </p>
      </div>
    </Backdrop>
  )
}

export function LoginPage() {
  const { signIn, notice } = useSession()
  const online = useBrowserOnline()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  if (!supabaseConfigured) return <SetupRequired />

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    setError(null)
    const err = await signIn(email.trim(), password)
    setBusy(false)
    if (err) setError(err)
  }

  const message = error ?? notice

  return (
    <Backdrop>
      <div className="card p-6 sm:p-8">
        <h1 className="text-xl font-bold text-text">Welcome back</h1>
        <p className="mt-1 text-sm text-muted">Sign in to start selling or check today’s sales.</p>

        <form className="mt-6 space-y-4" onSubmit={(e) => void submit(e)}>
          <Field label="Email" htmlFor="email">
            <Input
              id="email"
              type="email"
              autoComplete="username"
              inputMode="email"
              placeholder="you@example.com"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </Field>
          <Field label="Password" htmlFor="password">
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              placeholder="••••••••"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </Field>
          {message && (
            <p role="alert" className="rounded-xl bg-danger/10 px-3 py-2 text-sm text-danger-ink">
              {message}
            </p>
          )}
          <Button type="submit" block size="lg" loading={busy} disabled={!online} icon={<LogIn className="size-4" />}>
            Sign in
          </Button>
          {!online && <p className="text-center text-xs text-warning-ink">No internet. Signing in needs a connection.</p>}
        </form>
      </div>
      <Notice className="mt-4">
        Accounts are created by the owner in the Supabase dashboard. There is no public sign-up. Forgot your password? Ask the
        owner to reset it.
      </Notice>
    </Backdrop>
  )
}
