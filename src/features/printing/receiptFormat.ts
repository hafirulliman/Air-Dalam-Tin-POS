/**
 * Receipt layout — printer-independent.
 *
 * Turns a transaction into a list of plain-text lines sized for 58mm or 80mm
 * thermal paper. The on-screen preview renders these lines, and the ESC/POS
 * encoder (escpos.ts) turns the very same lines into printer commands, so
 * what you preview is what prints.
 */
import type { BusinessSettings, PaperWidth, Refund, Transaction } from '@/types'
import { PAYMENT_LABELS, paymentParts } from '@/lib/format'

/** Extra dots between double-height letters on the printer (a letter is 12 dots wide) */
export const TALL_LETTER_GAP = 2

export interface ReceiptLine {
  text: string
  align?: 'left' | 'center' | 'right'
  bold?: boolean
  /** Double-height/width text on the printer */
  large?: boolean
  /** Double-height, normal-width text: bigger but still a full line of characters */
  tall?: boolean
  /** Medium text: the printer's smaller font (B) at double width and height. Between normal and large. */
  medium?: boolean
  /** A little extra paper after this line (between drinks on the order slip) */
  gapAfter?: boolean
  kind?: 'text' | 'divider' | 'logo' | 'feed'
}

/** Characters per line in the printer's standard font */
export const CHARS_PER_LINE: Record<PaperWidth, number> = { 58: 32, 80: 48 }

/** Characters per line in medium text (font B, 9 dots, at double width) */
export const MEDIUM_CHARS_PER_LINE: Record<PaperWidth, number> = { 58: 21, 80: 32 }

export const money = (sen: number) => (sen / 100).toFixed(2)

export function wrap(text: string, width: number): string[] {
  const words = text.split(/\s+/).filter(Boolean)
  const lines: string[] = []
  let current = ''
  for (const w of words) {
    if (!current) current = w.slice(0, width)
    else if (current.length + 1 + w.length <= width) current += ` ${w}`
    else {
      lines.push(current)
      current = w.slice(0, width)
    }
  }
  if (current) lines.push(current)
  return lines.length ? lines : ['']
}

/** "Subtotal" ............. "16.00" */
export function columns(left: string, right: string, width: number): string {
  const space = width - left.length - right.length
  if (space >= 1) return left + ' '.repeat(space) + right
  return `${left.slice(0, Math.max(0, width - right.length - 1))} ${right}`
}

export function buildReceipt(
  tx: Transaction,
  business: BusinessSettings,
  opts: { paperWidth: PaperWidth; showLogo: boolean; reprint?: boolean },
): ReceiptLine[] {
  const w = CHARS_PER_LINE[opts.paperWidth]
  const lines: ReceiptLine[] = []
  const divider = (): ReceiptLine => ({ text: '-'.repeat(w), kind: 'divider' })
  const center = (text: string, extra: Partial<ReceiptLine> = {}) =>
    wrap(text, extra.large ? Math.floor(w / 2) : w).forEach((t) => lines.push({ text: t, align: 'center', ...extra }))
  const row = (l: string, r: string, extra: Partial<ReceiptLine> = {}) => lines.push({ text: columns(l, r, w), ...extra })

  if (opts.showLogo) lines.push({ text: '', kind: 'logo', align: 'center' })
  center(business.name.toUpperCase(), { bold: true, large: true })
  if (business.tagline) center(business.tagline)
  if (business.address) center(business.address)
  if (business.phone) center(`Tel: ${business.phone}`)
  lines.push(divider())

  const d = new Date(tx.createdAt)
  const date = d.toLocaleDateString('en-MY', { day: '2-digit', month: '2-digit', year: 'numeric' })
  const time = d.toLocaleTimeString('en-MY', { hour: '2-digit', minute: '2-digit', hour12: false })
  row('Receipt', tx.receiptNo, { bold: true })
  row('Date', `${date} ${time}`)
  row('Cashier', tx.cashierName)
  if (opts.reprint) center('*** REPRINT ***', { bold: true })
  if (tx.status === 'voided') center('*** VOIDED ***', { bold: true })
  if (tx.isSample) center('*** TRAINING - NOT A SALE ***', { bold: true })
  if (tx.pending) center('(offline - not uploaded yet)')
  lines.push(divider())

  for (const item of tx.items) {
    wrap(item.name, w).forEach((t) => lines.push({ text: t }))
    row(`  ${item.quantity} x ${money(item.unitPrice)}`, money(item.lineTotal))
  }
  lines.push(divider())

  row('Subtotal', money(tx.subtotal))
  if (tx.discount > 0) row('Discount', `-${money(tx.discount)}`)
  row('TOTAL', `RM${money(tx.total)}`, { bold: true })
  row('Payment', PAYMENT_LABELS[tx.paymentMethod])
  if (tx.paymentMethod === 'split') {
    const parts = paymentParts(tx)
    row('  QR Pay', money(parts.qr ?? 0))
    row('  Cash', money(parts.cash ?? 0))
  }
  if ((tx.paymentMethod === 'cash' || tx.paymentMethod === 'split') && tx.cashReceived !== undefined) {
    row(tx.paymentMethod === 'split' ? 'Cash received' : 'Cash', money(tx.cashReceived))
    row('Change', money(tx.change ?? 0))
  }
  if (tx.refunds?.length) {
    lines.push(divider())
    for (const r of tx.refunds) row(`Refund ${r.refundNo}`, `-${money(r.amount)}`)
    row('NET AFTER REFUNDS', `RM${money(tx.total - (tx.refundedTotal ?? 0))}`, { bold: true })
  }
  lines.push(divider())
  if (business.receiptFooter) center(business.receiptFooter)
  return lines
}

/** Slip printed when money is given back for some or all drinks of a sale */
export function buildRefundReceipt(
  refund: Refund,
  business: BusinessSettings,
  opts: { paperWidth: PaperWidth; showLogo: boolean; reprint?: boolean },
): ReceiptLine[] {
  const w = CHARS_PER_LINE[opts.paperWidth]
  const lines: ReceiptLine[] = []
  const divider = (): ReceiptLine => ({ text: '-'.repeat(w), kind: 'divider' })
  const center = (text: string, extra: Partial<ReceiptLine> = {}) =>
    wrap(text, extra.large ? Math.floor(w / 2) : w).forEach((t) => lines.push({ text: t, align: 'center', ...extra }))
  const row = (l: string, r: string, extra: Partial<ReceiptLine> = {}) => lines.push({ text: columns(l, r, w), ...extra })

  if (opts.showLogo) lines.push({ text: '', kind: 'logo', align: 'center' })
  center(business.name.toUpperCase(), { bold: true, large: true })
  if (business.phone) center(`Tel: ${business.phone}`)
  center('REFUND', { bold: true, large: true })
  if (opts.reprint) center('*** REPRINT ***', { bold: true })
  if (refund.isSample) center('*** TRAINING - NOT REAL ***', { bold: true })
  lines.push(divider())

  const d = new Date(refund.createdAt)
  const date = d.toLocaleDateString('en-MY', { day: '2-digit', month: '2-digit', year: 'numeric' })
  const time = d.toLocaleTimeString('en-MY', { hour: '2-digit', minute: '2-digit', hour12: false })
  row('Refund', refund.refundNo, { bold: true })
  row('For receipt', refund.receiptNo)
  row('Date', `${date} ${time}`)
  row('By', refund.byName)
  lines.push(divider())

  for (const item of refund.items) {
    wrap(item.name, w).forEach((t) => lines.push({ text: t }))
    row(`  ${item.quantity} x`, `-${money(item.amount)}`)
  }
  lines.push(divider())
  row('TOTAL REFUND', `RM${money(refund.amount)}`, { bold: true })
  row('Refunded by', refund.method === 'cash' ? 'Cash' : 'QR Pay')
  if (refund.reason) wrap(`Reason: ${refund.reason}`, w).forEach((t) => lines.push({ text: t }))
  lines.push(divider())
  return lines
}

/**
 * Order slip: what to make, for whoever prepares the drinks. A simple ticket:
 * big order number, time and cashier, then the drinks. No prices.
 */
export function buildOrderSlip(
  tx: Transaction,
  _business: BusinessSettings,
  opts: { paperWidth: PaperWidth; reprint?: boolean },
): ReceiptLine[] {
  const w = CHARS_PER_LINE[opts.paperWidth]
  const lines: ReceiptLine[] = []
  const dots = (): ReceiptLine => ({ text: '.'.repeat(w), kind: 'divider' })
  const center = (text: string, extra: Partial<ReceiptLine> = {}) =>
    wrap(text, extra.large ? Math.floor(w / 2) : w).forEach((t) => lines.push({ text: t, align: 'center', ...extra }))

  // No blank line above or below: less paper. The printer still feeds just
  // enough at the end to tear below the last line.
  center(`#${tx.receiptNo}`, { bold: true, large: true })
  if (opts.reprint) center('REPRINT')
  if (tx.status === 'voided') center('*** VOIDED - DO NOT MAKE ***', { bold: true })
  if (tx.isSample) center('TRAINING - NOT A SALE')

  const d = new Date(tx.createdAt)
  const date = d.toLocaleDateString('en-MY', { day: '2-digit', month: '2-digit', year: 'numeric' })
  const time = d.toLocaleTimeString('en-MY', { hour: 'numeric', minute: '2-digit', hour12: true }).toLowerCase()
  lines.push({ text: `${date} ${time}` })
  wrap(tx.cashierName, w).forEach((t) => lines.push({ text: t }))
  lines.push(dots())

  tx.items.forEach((item, n) => {
    // Drinks in medium letters with normal shapes, a small gap after each
    // drink. A long name continues on the next line, lined up.
    const prefix = `${item.quantity}x `
    const parts = wrap(item.name, MEDIUM_CHARS_PER_LINE[opts.paperWidth] - prefix.length)
    parts.forEach((t, i) =>
      lines.push({ text: (i ? ' '.repeat(prefix.length) : prefix) + t, bold: true, medium: true, gapAfter: i === parts.length - 1 && n < tx.items.length - 1 }),
    )
    const refunded = item.refundedQty ?? 0
    if (refunded > 0) lines.push({ text: `    (${refunded} refunded)` })
  })
  lines.push(dots())
  return lines
}
