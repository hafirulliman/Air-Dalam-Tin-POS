import { useEffect, useRef, useState } from 'react'
import { Archive, ArchiveRestore, ImagePlus, Trash2, X } from 'lucide-react'
import type { Category, Product } from '@/types'
import { ProductImage } from '@/components/brand/DrinkCup'
import { Button } from '@/components/ui/Button'
import { Field, Input, Select, Toggle } from '@/components/ui/Field'
import { ConfirmDialog, Modal } from '@/components/ui/Modal'
import { useToast } from '@/components/ui/Toast'
import { cn } from '@/lib/cn'
import { parseRM } from '@/lib/format'
import { deleteProduct, getAppData, productHasSales, saveProduct, setProductArchived } from '@/store/dataStore'
import { uploadProductImage } from '@/data/api'
import { resizeImage } from '@/lib/image'
import { errorMessage } from '@/lib/supabase'

const TINTS = ['#c9b36a', '#d9a441', '#8a5a3b', '#5b3420', '#ef9aa8', '#f3b3c2', '#d7d3f2', '#b6d97a', '#5fa8e8', '#e9dcc4', '#f2c14e', '#f1ead8']
const MAX_IMAGE_MB = 15 // before shrinking; uploads are resized to ~640px

interface FormState {
  name: string
  categoryId: string
  price: string
  tint: string
  imageUrl?: string
  active: boolean
  trackStock: boolean
  stock: string
  lowStockThreshold: string
}

function toForm(p: Product | null, categories: Category[]): FormState {
  const { business } = getAppData()
  return {
    name: p?.name ?? '',
    categoryId: p?.categoryId ?? categories[0]?.id ?? '',
    price: p ? (p.price / 100).toFixed(2) : '',
    tint: p?.tint ?? TINTS[0],
    imageUrl: p?.imageUrl,
    active: p?.active ?? true,
    trackStock: p?.trackStock ?? false,
    stock: p ? String(p.stock) : '0',
    lowStockThreshold: String(p?.lowStockThreshold ?? business.defaultLowStock),
  }
}

export function ProductFormDialog({
  open,
  onClose,
  product,
  categories,
}: {
  open: boolean
  onClose: () => void
  product: Product | null
  categories: Category[]
}) {
  const { toast } = useToast()
  const [saving, setSaving] = useState(false)
  // A new photo picked but not uploaded yet (uploaded when Save is pressed)
  const [photo, setPhoto] = useState<Blob | null>(null)
  const [hasSales, setHasSales] = useState(true)
  useEffect(() => {
    if (!product) return
    let alive = true
    productHasSales(product.id)
      .then((v) => alive && setHasSales(v))
      .catch(() => alive && setHasSales(true))
    return () => {
      alive = false
    }
  }, [product])
  const [form, setForm] = useState<FormState>(() => toForm(product, categories))
  const [touched, setTouched] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => setForm((f) => ({ ...f, [key]: value }))

  const price = parseRM(form.price)
  const stock = Number(form.stock)
  const low = Number(form.lowStockThreshold)
  const errors = {
    name: !form.name.trim() ? 'Enter a product name.' : undefined,
    categoryId: !form.categoryId ? 'Choose a category.' : undefined,
    price: !(price > 0) ? 'Enter a price above RM0.' : price > 100000 ? 'Price looks too high.' : undefined,
    stock: form.trackStock && !(Number.isInteger(stock) && stock >= 0) ? 'Whole number, 0 or more.' : undefined,
    low: form.trackStock && !(Number.isInteger(low) && low >= 0) ? 'Whole number, 0 or more.' : undefined,
  }
  const valid = !Object.values(errors).some(Boolean)

  const onFile = (file: File | undefined) => {
    if (!file) return
    if (!file.type.startsWith('image/')) {
      toast({ tone: 'error', title: 'Please choose an image file' })
      return
    }
    if (file.size > MAX_IMAGE_MB * 1024 * 1024) {
      toast({ tone: 'error', title: `Image is larger than ${MAX_IMAGE_MB} MB` })
      return
    }
    resizeImage(file)
      .then((blob) => {
        setPhoto(blob)
        set('imageUrl', URL.createObjectURL(blob))
      })
      .catch(() => toast({ tone: 'error', title: 'This image could not be read', description: 'Try a JPG or PNG photo.' }))
  }

  const run = async (label: string, fn: () => Promise<unknown>, success: () => void) => {
    if (saving) return
    setSaving(true)
    try {
      await fn()
      success()
      onClose()
    } catch (e) {
      toast({ tone: 'error', title: label, description: errorMessage(e) })
    } finally {
      setSaving(false)
    }
  }

  const submit = () => {
    setTouched(true)
    if (!valid) return
    void run(
      'Product not saved',
      async () => {
        const imageUrl = photo ? await uploadProductImage(photo) : form.imageUrl
        await saveProduct({
        id: product?.id,
        name: form.name.trim(),
        categoryId: form.categoryId,
        price,
        tint: form.tint,
        topping: product?.topping,
        imageUrl,
        active: form.active,
        archived: product?.archived ?? false,
        trackStock: form.trackStock,
        stock: form.trackStock ? stock : (product?.stock ?? 0),
        lowStockThreshold: form.trackStock ? low : (product?.lowStockThreshold ?? 10),
        })
      },
      () => toast({ tone: 'success', title: product ? 'Product updated' : 'Product added', description: form.name.trim() }),
    )
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={product ? 'Edit product' : 'Add product'}
      size="lg"
      footer={
        // Phone: two neat rows (Archive/Delete, then Cancel/Save at the bottom).
        // Tablet and up: one row, main actions on the right.
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          {product && (
            <div className="grid auto-cols-fr grid-flow-col gap-2 sm:flex">
              {!product.archived && (
                <Button
                  variant="outline"
                  icon={<Archive className="size-4" />}
                  disabled={saving}
                  onClick={() =>
                    void run('Not archived', () => setProductArchived(product.id, true), () =>
                      toast({ tone: 'info', title: 'Product archived', description: 'Hidden from the POS. Sales history is kept.' }),
                    )
                  }
                >
                  Archive
                </Button>
              )}
              {product.archived && (
                <Button
                  variant="outline"
                  icon={<ArchiveRestore className="size-4" />}
                  disabled={saving}
                  onClick={() =>
                    void run('Not restored', () => setProductArchived(product.id, false), () =>
                      toast({ tone: 'success', title: 'Product restored', description: 'Enable it to show it on the POS again.' }),
                    )
                  }
                >
                  Restore
                </Button>
              )}
              {!hasSales && (
                <Button variant="danger" icon={<Trash2 className="size-4" />} onClick={() => setConfirmDelete(true)}>
                  Delete
                </Button>
              )}
            </div>
          )}
          <div className="grid grid-cols-2 gap-2 sm:ml-auto sm:flex">
            <Button variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button onClick={submit} loading={saving} disabled={touched && !valid}>
              {product ? 'Save changes' : 'Add product'}
            </Button>
          </div>
        </div>
      }
    >
      <div className="grid gap-5 pt-1 sm:grid-cols-[180px_1fr]">
        {/* Photo */}
        <div className="flex flex-col items-center gap-3">
          <div className="flex aspect-square w-40 items-center justify-center overflow-hidden rounded-2xl border border-line bg-panel">
            <ProductImage
              product={{ name: form.name, categoryId: form.categoryId, tint: form.tint, topping: product?.topping, imageUrl: form.imageUrl }}
              className={form.imageUrl ? 'size-full' : 'h-32 w-auto'}
            />
          </div>
          <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
          <div className="flex gap-2">
            <Button size="sm" variant="secondary" icon={<ImagePlus className="size-4" />} onClick={() => fileRef.current?.click()}>
              {form.imageUrl ? 'Change' : 'Upload photo'}
            </Button>
            {form.imageUrl && (
              <Button size="sm" variant="ghost" icon={<X className="size-4" />} onClick={() => {
                  setPhoto(null)
                  set('imageUrl', undefined)
                }}>
                Remove
              </Button>
            )}
          </div>
          <p className="text-center text-[11px] leading-snug text-subtle">
            Photos are shrunk and uploaded to your Supabase storage when you save.
          </p>
        </div>

        <div className="space-y-4">
          <Field label="Product name" htmlFor="p-name" error={touched ? errors.name : undefined}>
            <Input id="p-name" data-autofocus value={form.name} onChange={(e) => set('name', e.target.value)} placeholder="e.g. Tea Sparkle" maxLength={40} />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Category" htmlFor="p-cat" error={touched ? errors.categoryId : undefined}>
              <Select id="p-cat" value={form.categoryId} onChange={(e) => set('categoryId', e.target.value)}>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                    {!c.active ? ' (hidden)' : ''}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Price" htmlFor="p-price" error={touched ? errors.price : undefined}>
              <Input id="p-price" inputMode="decimal" prefix="RM" value={form.price} onChange={(e) => set('price', e.target.value)} placeholder="0.00" />
            </Field>
          </div>

          {!form.imageUrl && (
            <Field label="Illustration colour" hint="The picture takes its colour from the flavour in the name (e.g. Strawberry, Mango). This colour is used only when the name has no known flavour.">
              <div className="flex flex-wrap gap-2">
                {TINTS.map((t) => (
                  <button
                    key={t}
                    type="button"
                    aria-label={`Colour ${t}`}
                    onClick={() => set('tint', t)}
                    className={cn('size-8 rounded-full border-2 transition-transform', form.tint === t ? 'scale-110 border-white' : 'border-transparent')}
                    style={{ background: t }}
                  />
                ))}
                <label className="relative flex size-8 cursor-pointer items-center justify-center overflow-hidden rounded-full border border-dashed border-line-strong text-[10px] text-muted">
                  +
                  <input type="color" value={form.tint} onChange={(e) => set('tint', e.target.value)} className="absolute inset-0 cursor-pointer opacity-0" />
                </label>
              </div>
            </Field>
          )}

          <div className="space-y-4 rounded-2xl border border-line bg-panel/60 p-4">
            <Toggle checked={form.active} onChange={(v) => set('active', v)} label="Available for sale" description="Disabled products are hidden from the POS." />
            <Toggle
              checked={form.trackStock}
              onChange={(v) => set('trackStock', v)}
              label="Track stock"
              description="Deduct stock automatically on every sale."
            />
            {form.trackStock && (
              <div className="grid animate-fade-in grid-cols-2 gap-3">
                <Field label="Units in stock" htmlFor="p-stock" error={touched ? errors.stock : undefined}>
                  <Input id="p-stock" inputMode="numeric" value={form.stock} onChange={(e) => set('stock', e.target.value.replace(/\D/g, ''))} />
                </Field>
                <Field label="Low-stock alert at" htmlFor="p-low" error={touched ? errors.low : undefined}>
                  <Input id="p-low" inputMode="numeric" value={form.lowStockThreshold} onChange={(e) => set('lowStockThreshold', e.target.value.replace(/\D/g, ''))} />
                </Field>
              </div>
            )}
          </div>
          {product && hasSales && (
            <p className="text-xs text-subtle">
              This product has sales history, so it can be archived but not deleted. Past receipts keep the name and price used at the time.
            </p>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title="Delete product?"
        message={`“${product?.name}” will be removed permanently. It has never been sold.`}
        confirmLabel="Delete"
        onConfirm={() => {
          if (!product) return
          setConfirmDelete(false)
          void run('Not deleted', () => deleteProduct(product.id), () => toast({ tone: 'info', title: 'Product deleted' }))
        }}
      />
    </Modal>
  )
}
