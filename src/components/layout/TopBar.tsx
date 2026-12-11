import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ChevronLeft, FlaskConical, LayoutDashboard, LogOut, Maximize, Minimize, PanelLeft, ShoppingCart } from 'lucide-react'
import { LogoMark } from '@/components/brand/Logo'
import { IconButton } from '@/components/ui/Button'
import { cn } from '@/lib/cn'
import { useTrainingMode } from '@/store/mode'
import { useCurrentUser, useSession } from '@/store/session'
import { ConnectionStatus } from './ConnectionStatus'
import { titleForPath } from './navigation'

function useClock() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 15_000)
    return () => clearInterval(id)
  }, [])
  return now
}

function useFullscreen() {
  const supported = typeof document !== 'undefined' && !!document.documentElement.requestFullscreen
  const [active, setActive] = useState(() => typeof document !== 'undefined' && !!document.fullscreenElement)
  useEffect(() => {
    const on = () => setActive(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', on)
    return () => document.removeEventListener('fullscreenchange', on)
  }, [])
  const toggle = () => {
    if (document.fullscreenElement) void document.exitFullscreen()
    else void document.documentElement.requestFullscreen().catch(() => undefined)
  }
  return { supported, active, toggle }
}

/** Pages that are reached from a parent page get a back button on phones */
function backTarget(pathname: string): string | null {
  if (/^\/sales\/.+/.test(pathname)) return '/sales'
  if (/^\/settings\/.+/.test(pathname)) return '/settings'
  if (['/categories', '/inventory', '/sync'].includes(pathname)) return '/settings'
  return null
}

export function TopBar({ onToggleSidebar }: { onToggleSidebar: () => void }) {
  const user = useCurrentUser()
  const { signOut } = useSession()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const now = useClock()
  const fs = useFullscreen()
  const title = titleForPath(pathname)
  const back = backTarget(pathname)
  const training = useTrainingMode()
  const isOwner = user.role === 'owner'
  const inPos = pathname.startsWith('/pos')
  const mode = !isOwner ? 'Cashier Mode' : inPos ? 'Cashier Mode' : 'Owner Mode'

  return (
    <header className="safe-top shrink-0 border-b border-line bg-canvas/80 backdrop-blur">
      <div className="flex h-14 items-center gap-2 px-3 sm:px-4 md:h-[72px] md:px-6">
        {/* Phone: back button or logo mark */}
        {back && user.role === 'owner' ? (
          <IconButton label="Back" onClick={() => navigate(back)} className="-ml-1 md:hidden">
            <ChevronLeft className="size-5" />
          </IconButton>
        ) : (
          <div className="flex size-9 items-center justify-center rounded-xl bg-brand/15 text-brand-ink md:hidden">
            <LogoMark className="size-6" />
          </div>
        )}

        <IconButton label="Toggle sidebar" onClick={onToggleSidebar} className="hidden -ml-2 xl:inline-flex">
          <PanelLeft className="size-5" />
        </IconButton>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-3">
            <h1 className="truncate text-base font-semibold text-text md:hidden">{title}</h1>
            <span className="hidden items-center gap-3 md:flex">
              <ConnectionStatus />
              <span className="h-4 w-px bg-line" />
              {isOwner ? <ModeSwitch inPos={inPos} /> : <span className="text-sm font-medium text-text">{mode}</span>}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-1 sm:gap-2">
          <span className="md:hidden">
            <ConnectionStatus compact />
          </span>
          <span className="hidden text-sm font-medium text-muted tabular lg:block">
            {now.toLocaleDateString('en-MY', { day: 'numeric', month: 'short', year: 'numeric' })} •{' '}
            {now.toLocaleTimeString('en-MY', { hour: '2-digit', minute: '2-digit', hour12: false })}
          </span>
          {fs.supported && (
            <IconButton label={fs.active ? 'Exit full screen' : 'Full screen'} onClick={fs.toggle} className="hidden md:inline-flex">
              {fs.active ? <Minimize className="size-5" /> : <Maximize className="size-5" />}
            </IconButton>
          )}
          <div className="ml-1 hidden items-center gap-2 rounded-xl border border-line bg-card py-1 pr-1 pl-3 md:flex">
            <div className="text-right leading-tight">
              <div className="text-xs font-semibold text-text">{user.name}</div>
              <div className="text-[10px] text-subtle capitalize">{user.role}</div>
            </div>
            <IconButton label="Sign out" size="sm" onClick={() => void signOut()}>
              <LogOut className="size-4" />
            </IconButton>
          </div>
        </div>
      </div>
      {training && (
        <div className="flex items-center justify-center gap-2 bg-warning px-3 py-1.5 text-center text-xs font-semibold text-canvas">
          <FlaskConical className="size-3.5 shrink-0" aria-hidden />
          <span>
            TRAINING MODE — sales are TEST sales, not real.{' '}
            <Link to={isOwner ? '/settings/sample-data' : '/settings'} className="underline">
              Turn off
            </Link>
          </span>
        </div>
      )}
    </header>
  )
}

/** Owner: one tap between the dashboard and the cashier screen */
function ModeSwitch({ inPos }: { inPos: boolean }) {
  const item = (active: boolean) =>
    cn(
      'inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold transition-colors',
      active ? 'bg-brand text-white' : 'text-muted hover:text-text',
    )
  return (
    <div className="inline-flex rounded-xl border border-line bg-card p-0.5" role="group" aria-label="Mode">
      <Link to="/dashboard" className={item(!inPos)} aria-current={!inPos ? 'page' : undefined}>
        <LayoutDashboard className="size-3.5" /> Owner
      </Link>
      <Link to="/pos" className={item(inPos)} aria-current={inPos ? 'page' : undefined}>
        <ShoppingCart className="size-3.5" /> Cashier
      </Link>
    </div>
  )
}
