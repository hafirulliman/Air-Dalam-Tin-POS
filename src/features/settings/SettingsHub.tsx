import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import {
  Boxes,
  ChartColumnBig,
  ChevronRight,
  CloudUpload,
  FolderTree,
  Info,
  LogOut,
  Package,
  Printer,
  ShoppingCart,
  Store,
  Users,
  type LucideIcon,
} from 'lucide-react'
import { Page } from '@/components/layout/AppShell'
import { Logo } from '@/components/brand/Logo'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { useAppData } from '@/store/demoStore'
import { useCurrentUser, useSession } from '@/store/session'

interface Item {
  to?: string
  label: string
  description?: string
  icon: LucideIcon
  badge?: ReactNode
}

function Group({ title, items }: { title: string; items: Item[] }) {
  return (
    <section>
      <h2 className="mb-2 px-1 text-xs font-semibold tracking-wide text-subtle uppercase">{title}</h2>
      <Card className="divide-y divide-line overflow-hidden">
        {items.map(({ to, label, description, icon: Icon, badge }) => {
          const body = (
            <>
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-raised text-muted">
                <Icon className="size-[18px]" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium text-text">{label}</span>
                {description && <span className="block truncate text-xs text-muted">{description}</span>}
              </span>
              {badge}
              {to && <ChevronRight className="size-4 text-subtle" />}
            </>
          )
          return to ? (
            <Link key={label} to={to} className="flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-raised/60">
              {body}
            </Link>
          ) : (
            <div key={label} className="flex items-center gap-3 px-4 py-3.5 opacity-70">
              {body}
            </div>
          )
        })}
      </Card>
    </section>
  )
}

export function SettingsHub() {
  const user = useCurrentUser()
  const { signOut } = useSession()
  const business = useAppData((s) => s.business)
  const owner = user.role === 'owner'
  const later = (phase: number) => <Badge>Phase {phase}</Badge>

  return (
    <Page className="max-w-2xl space-y-6">
      <Card className="flex items-center gap-4 p-5">
        <Logo compact className="size-14" />
        <div className="min-w-0 flex-1">
          <div className="truncate text-base font-semibold text-text">{business.name}</div>
          <div className="text-xs text-muted">POS System · v0.1.0</div>
          <div className="mt-1.5 flex items-center gap-2 text-xs text-muted">
            Signed in as <b className="text-text">{user.name}</b>
            <Badge tone={owner ? 'violet' : 'brand'}>{owner ? 'Owner' : 'Cashier'}</Badge>
          </div>
        </div>
      </Card>

      {owner && (
        <Group
          title="Business"
          items={[
            { to: '/settings/business', label: 'Shop info', description: 'Name, address, receipt text', icon: Store },
            { to: '/products', label: 'Products', description: 'Menu, prices, photos', icon: Package },
            { to: '/categories', label: 'Categories', description: 'POS tabs and their order', icon: FolderTree },
            { to: '/inventory', label: 'Inventory', description: 'Stock levels and movements', icon: Boxes },
            { to: '/reports', label: 'Sales reports', description: 'Trends, best-sellers, busiest hours', icon: ChartColumnBig },
            { to: '/pos', label: 'Open POS', description: 'Take an order from this device', icon: ShoppingCart },
          ]}
        />
      )}

      <Group
        title="Devices"
        items={[{ to: '/settings/printer', label: 'Printer settings', description: 'Bluetooth thermal printer, 58/80mm', icon: Printer }]}
      />

      {owner && (
        <Group
          title="Access & data"
          items={[
            { to: '/settings/users', label: 'Users & permissions', description: 'Owner and cashier accounts', icon: Users },
            { label: 'Backup & sync', description: 'Cloud database and offline queue', icon: CloudUpload, badge: later(4) },
          ]}
        />
      )}

      <Group title="About" items={[{ label: 'Air Dalam Tin POS', description: 'Version 0.1.0 · Phase 1 design preview with sample data', icon: Info }]} />

      <Button variant="danger" block size="lg" icon={<LogOut className="size-4" />} onClick={signOut}>
        Log out
      </Button>
    </Page>
  )
}
