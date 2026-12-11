import { useState } from 'react'
import type { BusinessSettings, Transaction } from '@/types'
import { Page } from '@/components/layout/AppShell'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader } from '@/components/ui/Card'
import { Field, Input, Textarea } from '@/components/ui/Field'
import { PageHeader } from '@/components/ui/misc'
import { useToast } from '@/components/ui/Toast'
import { ReceiptPreview } from '@/features/printing/ReceiptPreview'
import { updateBusiness, useAppData } from '@/store/dataStore'
import { usePrinter } from '@/features/printing/printer'
import { errorMessage } from '@/lib/supabase'

const PREVIEW_TX: Transaction = {
  id: 'preview',
  receiptNo: 'INV-000123',
  createdAt: new Date().toISOString(),
  items: [
    { productId: 'a', name: 'Lychee Sparkle', unitPrice: 700, quantity: 2, lineTotal: 1400 },
    { productId: 'b', name: 'Coconut', unitPrice: 900, quantity: 1, lineTotal: 900 },
  ],
  subtotal: 2300,
  discount: 0,
  total: 2300,
  paymentMethod: 'qr',
  cashierId: null,
  cashierName: 'Cashier',
  status: 'completed',
  isSample: false,
}

export function BusinessSettingsPage() {
  const business = useAppData((s) => s.business)
  const { settings: printer } = usePrinter()
  const latest = { ...PREVIEW_TX, receiptNo: `${business.receiptPrefix}-000123` }
  const { toast } = useToast()
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState<BusinessSettings>(business)
  const set = <K extends keyof BusinessSettings>(k: K, v: BusinessSettings[K]) => setForm((f) => ({ ...f, [k]: v }))
  const dirty = JSON.stringify(form) !== JSON.stringify(business)
  const prefixOk = /^[A-Z0-9]{1,6}$/.test(form.receiptPrefix)
  const valid = form.name.trim().length > 0 && prefixOk

  return (
    <Page wide className="space-y-5">
      <PageHeader
        title="Business Settings"
        subtitle="Shown on receipts and around the app."
        actions={
          <>
            <Button variant="ghost" disabled={!dirty} onClick={() => setForm(business)}>
              Reset
            </Button>
            <Button
              disabled={!dirty || !valid}
              loading={saving}
              onClick={async () => {
                setSaving(true)
                try {
                  await updateBusiness({ ...form, name: form.name.trim() })
                  toast({ tone: 'success', title: 'Business settings saved', description: 'New receipts use these details.' })
                } catch (e) {
                  toast({ tone: 'error', title: 'Not saved', description: errorMessage(e) })
                } finally {
                  setSaving(false)
                }
              }}
            >
              Save changes
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 lg:grid-cols-[minmax(0,1fr)_auto]">
        <div className="space-y-4">
          <Card>
            <CardHeader title="Shop details" />
            <div className="grid gap-4 p-5 sm:grid-cols-2">
              <Field label="Business name" htmlFor="b-name" error={!form.name.trim() ? 'Required' : undefined}>
                <Input id="b-name" value={form.name} maxLength={32} onChange={(e) => set('name', e.target.value)} />
              </Field>
              <Field label="Tagline" htmlFor="b-tag">
                <Input id="b-tag" value={form.tagline} maxLength={40} onChange={(e) => set('tagline', e.target.value)} />
              </Field>
              <Field label="Address / event location" htmlFor="b-addr" className="sm:col-span-2">
                <Input id="b-addr" value={form.address} maxLength={80} onChange={(e) => set('address', e.target.value)} />
              </Field>
              <Field label="Phone" htmlFor="b-phone">
                <Input id="b-phone" inputMode="tel" value={form.phone} maxLength={20} onChange={(e) => set('phone', e.target.value)} />
              </Field>
              <Field label="Currency">
                <Input value="Malaysian Ringgit (RM)" disabled />
              </Field>
            </div>
          </Card>
          <Card>
            <CardHeader title="Receipts & stock" />
            <div className="grid gap-4 p-5 sm:grid-cols-2">
              <Field
                label="Receipt number prefix"
                htmlFor="b-prefix"
                hint={`Next receipts look like ${form.receiptPrefix || 'INV'}-000123`}
                error={!prefixOk ? '1–6 capital letters or numbers' : undefined}
              >
                <Input id="b-prefix" value={form.receiptPrefix} maxLength={6} onChange={(e) => set('receiptPrefix', e.target.value.toUpperCase())} />
              </Field>
              <Field label="Default low-stock alert" htmlFor="b-low" hint="Used for new products.">
                <Input
                  id="b-low"
                  inputMode="numeric"
                  value={String(form.defaultLowStock)}
                  onChange={(e) => set('defaultLowStock', Number(e.target.value.replace(/\D/g, '')) || 0)}
                />
              </Field>
              <Field label="Receipt footer message" htmlFor="b-footer" className="sm:col-span-2">
                <Textarea id="b-footer" value={form.receiptFooter} maxLength={120} onChange={(e) => set('receiptFooter', e.target.value)} />
              </Field>
            </div>
          </Card>
        </div>
        <Card className="h-fit p-5 lg:w-[400px]">
          <h2 className="mb-4 text-[15px] font-semibold text-text">Receipt preview</h2>
          <div className="rounded-2xl bg-panel p-4">
            <ReceiptPreview
              tx={{ ...latest, receiptNo: `${form.receiptPrefix || 'INV'}-000123` }}
              business={form}
              paperWidth={printer.paperWidth}
              showLogo={printer.showLogo}
            />
          </div>
        </Card>
      </div>
    </Page>
  )
}
