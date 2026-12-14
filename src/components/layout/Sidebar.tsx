import { NavLink } from 'react-router-dom'
import { Logo } from '@/components/brand/Logo'
import { cn } from '@/lib/cn'
import { useCurrentUser } from '@/store/session'
import { ConnectionStatus } from './ConnectionStatus'
import { SIDEBAR_NAV } from './navigation'

/**
 * Left navigation for tablets and larger.
 * - 768–1279px: icon rail (more room for the POS catalogue)
 * - 1280px+: full width with labels, unless collapsed with the menu button
 */
export function Sidebar({ collapsed }: { collapsed: boolean }) {
  const user = useCurrentUser()
  const items = SIDEBAR_NAV.filter((i) => i.roles.includes(user.role))
  const wide = !collapsed

  return (
    <aside
      className={cn(
        'hidden shrink-0 flex-col border-r border-line bg-panel transition-[width] duration-200 md:flex',
        'md:w-[84px]',
        wide && 'xl:w-60',
      )}
    >
      <div className={cn('flex h-[72px] items-center px-5', wide ? 'xl:px-5' : 'justify-center px-0')}>
        <Logo compact className={cn('h-11', wide && 'xl:hidden')} />
        {wide && <Logo className="hidden xl:flex" />}
      </div>

      <nav className="flex flex-1 flex-col gap-1.5 px-3 pt-4" aria-label="Main">
        {items.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            title={label}
            className={({ isActive }) =>
              cn(
                'group flex items-center gap-3 rounded-xl text-sm font-semibold transition-colors duration-150',
                'h-14 flex-col justify-center gap-1 text-[11px]',
                wide && 'xl:h-12 xl:flex-row xl:justify-start xl:gap-3 xl:px-4 xl:text-sm',
                isActive
                  ? 'bg-brand text-white shadow-[0_10px_28px_-12px] shadow-brand'
                  : 'text-muted hover:bg-raised hover:text-text',
              )
            }
          >
            <Icon className="size-5 shrink-0" aria-hidden />
            <span className={cn('leading-none', wide && 'xl:leading-normal')}>{label}</span>
          </NavLink>
        ))}
      </nav>

      <div className={cn('flex flex-col gap-1 px-5 py-5', !wide && 'items-center px-0')}>
        <ConnectionStatus compact={!wide} />
        {wide && <span className="hidden text-[11px] text-subtle xl:block">v{__APP_VERSION__} · {__APP_BUILD__}</span>}
      </div>
    </aside>
  )
}
