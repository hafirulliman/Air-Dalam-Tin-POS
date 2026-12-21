import type { Transaction } from '@/types'
import { downloadCSV, toCSV } from '@/lib/csv'
import { PAYMENT_LABELS, paymentParts } from '@/lib/format'

const money = (sen: number | undefined) => (sen === undefined ? '' : (sen / 100).toFixed(2))

export function exportTransactionsCSV(list: Transaction[], label: string) {
  const csv = toCSV(
    ['Receipt No', 'Date', 'Time', 'Status', 'Payment Method', 'Items', 'Units', 'Subtotal (RM)', 'Discount (RM)', 'Total (RM)', 'Cash Part (RM)', 'QR Part (RM)', 'Refunded (RM)', 'Net (RM)', 'Cash Received (RM)', 'Change (RM)', 'Cashier'],
    list.map((t) => {
      const d = new Date(t.createdAt)
      return [
        t.receiptNo,
        d.toLocaleDateString('en-CA'), // YYYY-MM-DD, sorts correctly in spreadsheets
        d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
        t.status,
        PAYMENT_LABELS[t.paymentMethod],
        t.items.map((i) => `${i.name} x${i.quantity}`).join('; '),
        t.items.reduce((s, i) => s + i.quantity, 0),
        money(t.subtotal),
        money(t.discount),
        money(t.total),
        money(paymentParts(t).cash ?? 0),
        money(paymentParts(t).qr ?? 0),
        money(t.refundedTotal ?? 0),
        money(t.total - (t.refundedTotal ?? 0)),
        money(t.cashReceived),
        money(t.change),
        t.cashierName,
      ]
    }),
  )
  const slug = label.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')
  downloadCSV(`air-dalam-tin-sales-${slug}-${new Date().toISOString().slice(0, 10)}.csv`, csv)
}
