import { NavLink } from 'react-router-dom'
import { cn } from '@/lib/cn'
import { useCurrentUser } from '@/store/session'
import { BOTTOM_NAV } from './navigation'

/** Bottom tab bar for phones (hidden from 768px up, where the sidebar shows) */
export function BottomNav() {
  const user = useCurrentUser()
  const items = BOTTOM_NAV[user.role]
  return (
    <nav
      aria-label="Main"
      className="safe-bottom shrink-0 border-t border-line bg-panel/95 backdrop-blur md:hidden"
    >
      <div className="mx-auto flex max-w-lg">
        {items.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              cn(
                'flex h-16 flex-1 flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-colors',
                isActive ? 'text-brand-ink' : 'text-subtle hover:text-muted',
              )
            }
          >
            {({ isActive }) => (
              <>
                <span
                  className={cn(
                    'flex h-7 w-12 items-center justify-center rounded-full transition-colors',
                    isActive && 'bg-brand/15',
                  )}
                >
                  <Icon className="size-5" aria-hidden />
                </span>
                {label}
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  )
}
