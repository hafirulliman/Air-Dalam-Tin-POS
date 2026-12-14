import { useState, type ReactNode } from 'react'
import { Outlet } from 'react-router-dom'
import { cn } from '@/lib/cn'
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

  return (
    <div className="flex h-dvh overflow-hidden">
      <Sidebar collapsed={collapsed} />
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar onToggleSidebar={toggle} />
        <main className="scrollbar-thin relative min-h-0 flex-1 overflow-y-auto bg-canvas">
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
