import { useMemo, useState } from 'react'
import { ArrowDown, ArrowUp, FolderTree, Pencil, Plus, Trash2 } from 'lucide-react'
import type { Category } from '@/types'
import { Page } from '@/components/layout/AppShell'
import { Badge } from '@/components/ui/Badge'
import { Button, IconButton } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Field, Input, Toggle } from '@/components/ui/Field'
import { ConfirmDialog, Modal } from '@/components/ui/Modal'
import { EmptyState, PageHeader } from '@/components/ui/misc'
import { useToast } from '@/components/ui/Toast'
import { deleteCategory, moveCategory, saveCategory, useAppData } from '@/store/dataStore'
import { errorMessage } from '@/lib/supabase'

export function CategoriesPage() {
  const categories = useAppData((s) => s.categories)
  const products = useAppData((s) => s.products)
  const { toast } = useToast()
  const [editing, setEditing] = useState<Category | null>(null)
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const [toDelete, setToDelete] = useState<Category | null>(null)

  const sorted = useMemo(() => [...categories].sort((a, b) => a.sortOrder - b.sortOrder), [categories])
  const countFor = (id: string) => products.filter((p) => p.categoryId === id && !p.archived).length

  const openForm = (c: Category | null) => {
    setEditing(c)
    setName(c?.name ?? '')
    setError('')
    setOpen(true)
  }

  const [saving, setSaving] = useState(false)
  const fail = (title: string) => (e: unknown) => toast({ tone: 'error', title, description: errorMessage(e) })

  const save = async () => {
    if (saving) return
    setSaving(true)
    try {
      await saveCategory({ id: editing?.id, name })
      toast({ tone: 'success', title: editing ? 'Category renamed' : 'Category added', description: name.trim() })
      setOpen(false)
    } catch (e) {
      setError(errorMessage(e, 'Could not save.'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Page className="space-y-5">
      <PageHeader
        title="Categories"
        subtitle="The order here is the order of the tabs on the POS."
        actions={
          <Button icon={<Plus className="size-4" />} onClick={() => openForm(null)}>
            Add category
          </Button>
        }
      />
      <Card className="overflow-hidden">
        {sorted.length === 0 ? (
          <EmptyState icon={<FolderTree />} title="No categories" description="Add your first category to group products." />
        ) : (
          <ul className="divide-y divide-line">
            {sorted.map((c, i) => {
              const count = countFor(c.id)
              return (
                <li key={c.id} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                  <div className="flex flex-col">
                    <IconButton size="sm" label={`Move ${c.name} up`} disabled={i === 0} onClick={() => moveCategory(c.id, -1).catch(fail('Not moved'))}>
                      <ArrowUp className="size-4" />
                    </IconButton>
                    <IconButton size="sm" label={`Move ${c.name} down`} disabled={i === sorted.length - 1} onClick={() => moveCategory(c.id, 1).catch(fail('Not moved'))}>
                      <ArrowDown className="size-4" />
                    </IconButton>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm font-semibold text-text">{c.name}</span>
                      {!c.active && <Badge>Hidden</Badge>}
                    </div>
                    <div className="text-xs text-muted">
                      {count} product{count === 1 ? '' : 's'}
                    </div>
                  </div>
                  <Toggle
                    checked={c.active}
                    onChange={(v) => {
                      saveCategory({ id: c.id, name: c.name, active: v }).then(
                        () => toast({ tone: 'info', title: v ? `${c.name} shown on POS` : `${c.name} hidden from POS` }),
                        fail('Not changed'),
                      )
                    }}
                  />
                  <IconButton label={`Rename ${c.name}`} onClick={() => openForm(c)}>
                    <Pencil className="size-4" />
                  </IconButton>
                  <IconButton label={`Delete ${c.name}`} variant="danger" onClick={() => setToDelete(c)}>
                    <Trash2 className="size-4" />
                  </IconButton>
                </li>
              )
            })}
          </ul>
        )}
      </Card>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={editing ? 'Rename category' : 'Add category'}
        size="sm"
        footer={
          <div className="flex gap-3">
            <Button variant="secondary" block onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button block onClick={() => void save()} loading={saving} disabled={!name.trim()}>
              Save
            </Button>
          </div>
        }
      >
        <form
          onSubmit={(e) => {
            e.preventDefault()
            save()
          }}
          className="pt-1"
        >
          <Field label="Category name" htmlFor="cat-name" error={error || undefined}>
            <Input id="cat-name" data-autofocus value={name} maxLength={24} onChange={(e) => setName(e.target.value)} placeholder="e.g. Seasonal" />
          </Field>
        </form>
      </Modal>

      <ConfirmDialog
        open={!!toDelete}
        onClose={() => setToDelete(null)}
        title="Delete category?"
        message={
          toDelete && products.some((p) => p.categoryId === toDelete.id)
            ? `“${toDelete.name}” still has products. Move them to another category first, or hide the category instead.`
            : `“${toDelete?.name}” will be removed.`
        }
        confirmLabel="Delete"
        onConfirm={() => {
          if (!toDelete) return
          const c = toDelete
          setToDelete(null)
          deleteCategory(c.id).then(() => toast({ tone: 'info', title: 'Category deleted' }), fail('Cannot delete'))
        }}
      />
    </Page>
  )
}
