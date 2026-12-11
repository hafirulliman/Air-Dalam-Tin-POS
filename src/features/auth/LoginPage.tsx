import { ChevronRight, LayoutDashboard, ShoppingCart } from 'lucide-react'
import type { Role } from '@/types'
import { Logo } from '@/components/brand/Logo'
import { Field, Input } from '@/components/ui/Field'
import { Button } from '@/components/ui/Button'
import { Notice } from '@/components/ui/misc'
import { useSession } from '@/store/session'

export function LoginPage() {
  const { signInDemo } = useSession()

  const roles: { role: Role; title: string; text: string; icon: typeof ShoppingCart }[] = [
    { role: 'cashier', title: 'Cashier', text: 'POS on the Android tablet', icon: ShoppingCart },
    { role: 'owner', title: 'Owner', text: 'Live dashboard on your phone', icon: LayoutDashboard },
  ]

  return (
    <div className="relative flex min-h-dvh items-center justify-center overflow-hidden px-4 py-10">
      <div
        aria-hidden
        className="pointer-events-none absolute -top-40 left-1/2 h-[520px] w-[820px] -translate-x-1/2 rounded-full opacity-50 blur-3xl"
        style={{ background: 'radial-gradient(closest-side, rgb(47 123 246 / 0.35), transparent)' }}
      />
      <div className="relative w-full max-w-md animate-pop">
        <div className="mb-8 flex justify-center">
          <Logo className="scale-125" />
        </div>
        <div className="card p-6 sm:p-8">
          <h1 className="text-xl font-bold text-text">Welcome back</h1>
          <p className="mt-1 text-sm text-muted">Sign in to start selling or check today’s sales.</p>

          <form className="mt-6 space-y-4" onSubmit={(e) => e.preventDefault()}>
            <fieldset disabled className="space-y-4">
              <Field label="Email" htmlFor="email">
                <Input id="email" type="email" autoComplete="email" placeholder="you@example.com" />
              </Field>
              <Field label="Password" htmlFor="password">
                <Input id="password" type="password" autoComplete="current-password" placeholder="••••••••" />
              </Field>
              <Button type="submit" block size="lg">
                Sign in
              </Button>
            </fieldset>
            <p className="text-center text-[11px] text-subtle">Email sign-in is switched on in Phase 2 (Supabase Authentication).</p>
          </form>

          <div className="my-6 flex items-center gap-3 text-[11px] font-semibold tracking-wide text-subtle uppercase">
            <span className="h-px flex-1 bg-line" /> Preview the app as <span className="h-px flex-1 bg-line" />
          </div>

          <div className="grid gap-3">
            {roles.map(({ role, title, text, icon: Icon }) => (
              <button
                key={role}
                type="button"
                onClick={() => signInDemo(role)}
                className="group flex items-center gap-4 rounded-2xl border border-line bg-raised/50 p-4 text-left transition-colors hover:border-brand/60 hover:bg-raised"
              >
                <span className="flex size-11 items-center justify-center rounded-xl bg-brand/15 text-brand-ink">
                  <Icon className="size-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-text">{title}</span>
                  <span className="block text-xs text-muted">{text}</span>
                </span>
                <ChevronRight className="size-5 text-subtle transition-transform group-hover:translate-x-0.5" />
              </button>
            ))}
          </div>
        </div>
        <Notice className="mt-4">Phase 1 design preview — all sales and products are sample data kept in this browser only.</Notice>
      </div>
    </div>
  )
}
