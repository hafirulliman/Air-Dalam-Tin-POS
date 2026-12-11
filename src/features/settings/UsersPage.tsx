import { useCallback, useEffect, useState } from 'react'
import { Check, Minus, Pencil, UserPlus } from 'lucide-react'
import type { AppUser, Role } from '@/types'
import { Page } from '@/components/layout/AppShell'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader } from '@/components/ui/Card'
import { Notice, PageHeader } from '@/components/ui/misc'
import { Field, Input, Toggle } from '@/components/ui/Field'
import { Modal } from '@/components/ui/Modal'
import { Segmented } from '@/components/ui/Segmented'
import { useToast } from '@/components/ui/Toast'
import { LoadError, LoadingLine } from '@/components/domain/DataNotices'
import { fetchProfiles, updateProfile } from '@/data/api'
import { errorMessage } from '@/lib/supabase'
import { useCurrentUser } from '@/store/session'

const PERMISSIONS: { label: string; owner: boolean; cashier: boolean | string }[] = [
  { label: 'Take orders & payments (POS)', owner: true, cashier: true },
  { label: 'Print receipts', owner: true, cashier: true },
  { label: 'Training mode on their device', owner: true, cashier: true },
  { label: 'View sales history', owner: true, cashier: 'Today only' },
  { label: 'Owner dashboard & reports', owner: true, cashier: false },
  { label: 'Export CSV', owner: true, cashier: false },
  { label: 'Manage products & prices', owner: true, cashier: false },
  { label: 'Manage inventory', owner: true, cashier: false },
  { label: 'Business & user settings', owner: true, cashier: false },
  { label: 'Void sales, reset sample data', owner: true, cashier: false },
]

function Cell({ value }: { value: boolean | string }) {
  if (typeof value === 'string') return <span className="text-xs font-medium text-warning-ink">{value}</span>
  return value ? <Check className="mx-auto size-4 text-success" aria-label="Allowed" /> : <Minus className="mx-auto size-4 text-subtle" aria-label="Not allowed" />
}

export function UsersPage() {
  const me = useCurrentUser()
  const { toast } = useToast()
  const [users, setUsers] = useState<AppUser[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [editing, setEditing] = useState<AppUser | null>(null)
  const [help, setHelp] = useState(false)

  const load = useCallback(() => {
    fetchProfiles()
      .then((u) => {
        setUsers(u)
        setError(null)
      })
      .catch((e) => setError(errorMessage(e)))
  }, [])
  useEffect(load, [load])

  return (
    <Page className="max-w-3xl space-y-5">
      <PageHeader
        title="Users & Permissions"
        subtitle="Your owner account and the cashier account(s) for the POS."
        actions={
          <Button icon={<UserPlus className="size-4" />} onClick={() => setHelp(true)}>
            Add user
          </Button>
        }
      />
      <Notice>
        Permissions are enforced by the database (Row Level Security), not only by hiding buttons. A cashier account cannot
        read older sales, change prices or see reports, even with technical tricks.
      </Notice>

      {error && <LoadError message={error} onRetry={load} />}
      {!users && !error && <LoadingLine />}
      {users && (
        <Card className="divide-y divide-line overflow-hidden">
          {users.map((u) => (
            <button
              key={u.id}
              type="button"
              onClick={() => setEditing(u)}
              className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-raised/60 sm:px-5"
            >
              <div className="flex size-10 items-center justify-center rounded-full bg-raised text-sm font-bold text-text">{u.name.slice(0, 1).toUpperCase()}</div>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-semibold text-text">
                  {u.name}
                  {u.id === me.id && <span className="ml-1.5 text-xs font-normal text-muted">(you)</span>}
                </div>
                <div className="truncate text-xs text-muted">{u.email}</div>
              </div>
              <Badge tone={u.role === 'owner' ? 'violet' : 'brand'}>{u.role === 'owner' ? 'Owner' : 'Cashier'}</Badge>
              <Badge tone={u.active ? 'success' : 'neutral'}>{u.active ? 'Active' : 'Disabled'}</Badge>
              <Pencil className="size-4 text-subtle" />
            </button>
          ))}
        </Card>
      )}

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

      {editing && (
        <EditUserDialog
          key={editing.id}
          user={editing}
          isSelf={editing.id === me.id}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null)
            load()
            toast({ tone: 'success', title: 'User updated' })
          }}
        />
      )}

      <Modal open={help} onClose={() => setHelp(false)} title="Add a user" size="md">
        <div className="space-y-4 text-sm text-muted">
          <p>For security, accounts are created in your Supabase dashboard (public sign-up is switched off).</p>
          <ol className="list-decimal space-y-2 pl-5">
            <li>
              Open <b className="text-text">supabase.com</b> → your project → <b className="text-text">Authentication</b> →{' '}
              <b className="text-text">Users</b>.
            </li>
            <li>
              Tap <b className="text-text">Add user</b> → <b className="text-text">Create new user</b>. Enter an email and a
              password, and tick <b className="text-text">Auto Confirm User</b>.
            </li>
            <li>Come back here and refresh. The new account appears as a <b className="text-text">Cashier</b>.</li>
            <li>Tap it to set the display name, or make it an owner.</li>
          </ol>
          <p className="text-xs">To disable someone, tap their account and switch off “Active”. They are signed out the next time the app checks.</p>
        </div>
      </Modal>
    </Page>
  )
}

function EditUserDialog({ user, isSelf, onClose, onSaved }: { user: AppUser; isSelf: boolean; onClose: () => void; onSaved: () => void }) {
  const { toast } = useToast()
  const [name, setName] = useState(user.name)
  const [role, setRole] = useState<Role>(user.role)
  const [active, setActive] = useState(user.active)
  const [saving, setSaving] = useState(false)

  const save = async () => {
    setSaving(true)
    try {
      await updateProfile(user.id, { full_name: name.trim(), role, active })
      onSaved()
    } catch (e) {
      toast({ tone: 'error', title: 'Not saved', description: errorMessage(e) })
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title="Edit user"
      description={user.email}
      size="sm"
      footer={
        <Button block loading={saving} disabled={!name.trim()} onClick={() => void save()}>
          Save
        </Button>
      }
    >
      <div className="space-y-4 pt-1">
        <Field label="Display name" htmlFor="u-name" hint="Shown on receipts as the cashier.">
          <Input id="u-name" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label="Role">
          <Segmented
            className="w-full"
            ariaLabel="Role"
            value={role}
            onChange={setRole}
            options={[
              { value: 'cashier', label: 'Cashier' },
              { value: 'owner', label: 'Owner' },
            ]}
          />
        </Field>
        <Toggle checked={active} onChange={setActive} label="Active" description="Disabled accounts cannot use the app." />
        {isSelf && <p className="text-xs text-warning-ink">This is your own account. The database will not let you remove the last owner.</p>}
      </div>
    </Modal>
  )
}
