import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { ChevronLeft, LogOut, Maximize, Minimize, PanelLeft } from 'lucide-react'
import { LogoMark } from '@/components/brand/Logo'
import { Badge } from '@/components/ui/Badge'
import { IconButton } from '@/components/ui/Button'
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
  if (['/categories', '/inventory', '/reports', '/pos'].includes(pathname)) return '/settings'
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
  const mode = user.role === 'cashier' ? 'Cashier Mode' : pathname.startsWith('/pos') ? 'Cashier Mode · Owner' : 'Owner'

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
              <span className="text-sm font-medium text-text">{mode}</span>
            </span>
            <Badge tone="warning" className="hidden sm:inline-flex">
              Sample data
            </Badge>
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
            <IconButton label="Sign out" size="sm" onClick={signOut}>
              <LogOut className="size-4" />
            </IconButton>
          </div>
        </div>
      </div>
    </header>
  )
}
