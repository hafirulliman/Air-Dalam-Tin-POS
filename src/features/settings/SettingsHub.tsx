import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import {
  Boxes,
  ChartColumnBig,
  ChevronRight,
  Clock,
  CloudUpload,
  Download,
  FlaskConical,
  LayoutDashboard,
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
import { Modal } from '@/components/ui/Modal'
import { Toggle } from '@/components/ui/Field'
import { useAppData } from '@/store/dataStore'
import { isIOS, promptInstall, useInstallState } from '@/store/install'
import { setTrainingMode, useTrainingMode } from '@/store/mode'
import { useConnectionState } from '@/store/connection'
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
      {title && <h2 className="mb-2 px-1 text-xs font-semibold tracking-wide text-subtle uppercase">{title}</h2>}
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
  const training = useTrainingMode()
  const install = useInstallState()
  const { pending, failed } = useConnectionState()
  const [iosHelp, setIosHelp] = useState(false)
  const queued = pending + failed

  return (
    <Page className="max-w-2xl space-y-6">
      <Card className="flex items-center gap-4 p-5">
        <Logo compact className="h-20" />
        <div className="min-w-0 flex-1">
          <div className="truncate text-base font-semibold text-text">{business.name}</div>
          <div className="text-xs text-muted">POS System · v{__APP_VERSION__}</div>
          <div className="mt-1.5 flex items-center gap-2 text-xs text-muted">
            Signed in as <b className="text-text">{user.name}</b>
            <Badge tone={owner ? 'violet' : 'brand'}>{owner ? 'Owner' : 'Cashier'}</Badge>
          </div>
        </div>
      </Card>

      {!install.installed && (
        <Card className="flex items-center gap-4 p-4">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand/15 text-brand-ink">
            <Download className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="text-sm font-semibold text-text">Install the app</div>
            <div className="text-xs text-muted">Opens full-screen from your home screen, like a normal app.</div>
          </div>
          {install.canPrompt ? (
            <Button size="sm" onClick={() => void promptInstall()}>
              Install
            </Button>
          ) : (
            <Button size="sm" variant="secondary" onClick={() => setIosHelp(true)}>
              How?
            </Button>
          )}
        </Card>
      )}

      {owner && (
        <Group
          title="Switch mode"
          items={[
            { to: '/pos', label: 'Cashier mode (POS)', description: 'Take orders on this phone', icon: ShoppingCart },
            { to: '/dashboard', label: 'Owner dashboard', description: 'Live sales overview', icon: LayoutDashboard },
          ]}
        />
      )}

      {owner && (
        <Group
          title="Business"
          items={[
            { to: '/shifts', label: 'Shifts', description: 'Open / close shift, close-shift reports', icon: Clock },
            { to: '/settings/business', label: 'Shop info', description: 'Name, address, receipt text', icon: Store },
            { to: '/products', label: 'Products', description: 'Menu, prices, photos', icon: Package },
            { to: '/categories', label: 'Categories', description: 'POS tabs and their order', icon: FolderTree },
            { to: '/inventory', label: 'Inventory', description: 'Stock levels and movements', icon: Boxes },
            { to: '/reports', label: 'Sales reports', description: 'Trends, best-sellers, busiest hours', icon: ChartColumnBig },
          ]}
        />
      )}

      <section>
        <h2 className="mb-2 px-1 text-xs font-semibold tracking-wide text-subtle uppercase">This device</h2>
        <Card className="mb-3 p-4">
          <Toggle
            checked={training}
            onChange={setTrainingMode}
            label="Training mode"
            description="Practice sales are saved as TEST sales and kept apart from real sales."
          />
        </Card>
        <Group
          title=""
          items={[
            { to: '/settings/printer', label: 'Printer settings', description: 'Test mode or Bluetooth printer, 58/80mm', icon: Printer },
            {
              to: '/sync',
              label: 'Connection & upload queue',
              description: queued ? `${queued} sale(s) waiting on this device` : 'All sales uploaded',
              icon: CloudUpload,
              badge: queued ? <Badge tone={failed ? 'danger' : 'warning'}>{queued}</Badge> : undefined,
            },
          ]}
        />
      </section>

      {owner && (
        <Group
          title="Access & data"
          items={[
            { to: '/settings/users', label: 'Users & permissions', description: 'Owner and cashier accounts', icon: Users },
            { to: '/settings/sample-data', label: 'Sample data & training', description: 'Generate or reset test sales', icon: FlaskConical },
          ]}
        />
      )}

      <Group title="About" items={[{ label: 'Air Dalam Tin POS', description: `Version ${__APP_VERSION__} · data stored in your Supabase database`, icon: Info }]} />

      <Button variant="danger" block size="lg" icon={<LogOut className="size-4" />} onClick={() => void signOut()}>
        Log out
      </Button>
      {queued > 0 && (
        <p className="-mt-3 text-center text-xs text-warning-ink">
          {queued} sale(s) are still waiting to upload. They stay on this device after logging out and upload when someone logs in again.
        </p>
      )}

      <Modal open={iosHelp} onClose={() => setIosHelp(false)} title="Install on your phone" size="sm">
        <div className="space-y-4 text-sm text-muted">
          {isIOS() ? (
            <ol className="list-decimal space-y-2 pl-5">
              <li>Open this page in <b className="text-text">Safari</b>.</li>
              <li>Tap the <b className="text-text">Share</b> button (square with an arrow).</li>
              <li>Choose <b className="text-text">Add to Home Screen</b>, then <b className="text-text">Add</b>.</li>
            </ol>
          ) : (
            <ol className="list-decimal space-y-2 pl-5">
              <li>Open this page in <b className="text-text">Chrome</b>.</li>
              <li>Tap the <b className="text-text">⋮</b> menu at the top right.</li>
              <li>Choose <b className="text-text">Install app</b> or <b className="text-text">Add to Home screen</b>.</li>
            </ol>
          )}
          <p className="text-xs">Installing needs the app to be opened over https (your Vercel address).</p>
        </div>
      </Modal>
    </Page>
  )
}
