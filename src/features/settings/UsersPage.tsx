import { Check, Minus, UserPlus } from 'lucide-react'
import { Page } from '@/components/layout/AppShell'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader } from '@/components/ui/Card'
import { Notice, PageHeader } from '@/components/ui/misc'
import { useAppData } from '@/store/demoStore'

const PERMISSIONS: { label: string; owner: boolean; cashier: boolean | string }[] = [
  { label: 'Take orders & payments (POS)', owner: true, cashier: true },
  { label: 'Print receipts', owner: true, cashier: true },
  { label: 'View sales history', owner: true, cashier: 'Today only' },
  { label: 'Owner dashboard & reports', owner: true, cashier: false },
  { label: 'Export CSV', owner: true, cashier: false },
  { label: 'Manage products & prices', owner: true, cashier: false },
  { label: 'Manage inventory', owner: true, cashier: false },
  { label: 'Business & user settings', owner: true, cashier: false },
]

function Cell({ value }: { value: boolean | string }) {
  if (typeof value === 'string') return <span className="text-xs font-medium text-warning-ink">{value}</span>
  return value ? <Check className="mx-auto size-4 text-success" aria-label="Allowed" /> : <Minus className="mx-auto size-4 text-subtle" aria-label="Not allowed" />
}

export function UsersPage() {
  const users = useAppData((s) => s.users)
  return (
    <Page className="max-w-3xl space-y-5">
      <PageHeader
        title="Users & Permissions"
        subtitle="One owner and the cashier account(s) for your POS tablet."
        actions={
          <Button icon={<UserPlus className="size-4" />} disabled>
            Add cashier
          </Button>
        }
      />
      <Notice>
        These are sample accounts. Real sign-in accounts, and permissions enforced by the database (not just hidden
        buttons), are set up in Phase 2.
      </Notice>

      <Card className="divide-y divide-line overflow-hidden">
        {users.map((u) => (
          <div key={u.id} className="flex items-center gap-3 px-4 py-3.5 sm:px-5">
            <div className="flex size-10 items-center justify-center rounded-full bg-raised text-sm font-bold text-text">{u.name.slice(0, 1)}</div>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold text-text">{u.name}</div>
              <div className="truncate text-xs text-muted">{u.email}</div>
            </div>
            <Badge tone={u.role === 'owner' ? 'violet' : 'brand'}>{u.role === 'owner' ? 'Owner' : 'Cashier'}</Badge>
            <Badge tone={u.active ? 'success' : 'neutral'}>{u.active ? 'Active' : 'Disabled'}</Badge>
          </div>
        ))}
      </Card>

      <Card className="overflow-hidden">
        <CardHeader title="What each role can do" />
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-y border-line text-[11px] font-semibold tracking-wide text-subtle uppercase">
                <th className="px-5 py-2.5 text-left">Feature</th>
                <th className="w-24 px-2 py-2.5 text-center">Owner</th>
                <th className="w-28 px-5 py-2.5 text-center">Cashier</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {PERMISSIONS.map((p) => (
                <tr key={p.label}>
                  <td className="px-5 py-2.5 text-text">{p.label}</td>
                  <td className="px-2 py-2.5 text-center">
                    <Cell value={p.owner} />
                  </td>
                  <td className="px-5 py-2.5 text-center">
                    <Cell value={p.cashier} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </Page>
  )
}
