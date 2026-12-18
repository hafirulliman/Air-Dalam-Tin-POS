import { useEffect, useState, type ReactNode } from 'react'
import { Outlet } from 'react-router-dom'
import { cn } from '@/lib/cn'
import { pinViewport } from '@/lib/pinViewport'
import { BottomNav } from './BottomNav'
import { Sidebar } from './Sidebar'
import { TopBar } from './TopBar'

const COLLAPSE_KEY = 'adt.sidebarCollapsed'

export function AppShell() {
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(COLLAPSE_KEY) === '1')
  const toggle = () =>
    setCollapsed((c) => {
      localStorage.setItem(COLLAPSE_KEY, c ? '0' : '1')
      return !c
    })

  useEffect(() => pinViewport(), [])

  // fixed inset-0: always exactly the visible screen, even when Android hides or shows its bars
  return (
    <div className="fixed inset-x-0 top-0 bottom-0 flex overflow-hidden bg-canvas [.app-fit_&]:bottom-auto [.app-fit_&]:h-(--app-h)">
      <Sidebar collapsed={collapsed} />
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar onToggleSidebar={toggle} />
        <main className="scrollbar-thin relative min-h-0 flex-1 overflow-y-auto overscroll-contain bg-canvas">
          <Outlet />
        </main>
        <BottomNav />
      </div>
    </div>
  )
}

/** Standard padded, width-limited page body */
export function Page({ children, className, wide }: { children: ReactNode; className?: string; wide?: boolean }) {
  return (
    <div className={cn('mx-auto w-full px-4 py-5 sm:px-6 sm:py-6', wide ? 'max-w-[1400px]' : 'max-w-6xl', className)}>
      {children}
    </div>
  )
}
