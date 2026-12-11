/**
 * Close-shift report layout for 58mm / 80mm thermal paper. The same lines
 * are shown on screen and sent to the printer.
 */
import type { BusinessSettings, PaperWidth, ShiftReport } from '@/types'
import { CHARS_PER_LINE, columns, money, wrap, type ReceiptLine } from '@/features/printing/receiptFormat'

function dateTime(iso: string): string {
  const d = new Date(iso)
  const date = d.toLocaleDateString('en-MY', { day: '2-digit', month: '2-digit', year: 'numeric' })
  const time = d.toLocaleTimeString('en-MY', { hour: '2-digit', minute: '2-digit', hour12: false })
  return `${date} ${time}`
}

const signed = (sen: number) => (sen > 0 ? `+${money(sen)}` : money(sen))

export function shiftTitle(report: ShiftReport): string {
  return `${report.shift.isSample ? 'Training shift' : 'Shift'} #${report.shift.shiftNo}`
}

export function buildShiftReport(
  report: ShiftReport,
  business: BusinessSettings,
  opts: { paperWidth: PaperWidth; showLogo: boolean; reprint?: boolean; printedAt?: Date },
): ReceiptLine[] {
  const w = CHARS_PER_LINE[opts.paperWidth]
  const lines: ReceiptLine[] = []
  const { shift, sales, cash } = report
  const divider = () => lines.push({ text: '-'.repeat(w), kind: 'divider' })
  const center = (text: string, extra: Partial<ReceiptLine> = {}) =>
    wrap(text, extra.large ? Math.floor(w / 2) : w).forEach((t) => lines.push({ text: t, align: 'center', ...extra }))
  const row = (l: string, r: string, extra: Partial<ReceiptLine> = {}) => lines.push({ text: columns(l, r, w), ...extra })
  const heading = (text: string) => lines.push({ text, bold: true })

  if (opts.showLogo) lines.push({ text: '', kind: 'logo', align: 'center' })
  center(business.name.toUpperCase(), { bold: true, large: true })
  center(shift.status === 'open' ? 'SHIFT REPORT (STILL OPEN)' : 'CLOSE SHIFT REPORT', { bold: true })
  if (opts.reprint) center('*** REPRINT ***', { bold: true })
  if (shift.isSample) center('*** TRAINING - NOT REAL SALES ***', { bold: true })
  divider()

  row('Shift', `#${shift.shiftNo}`, { bold: true })
  row('Opened', dateTime(shift.openedAt))
  row('Opened by', shift.openedByName)
  if (shift.closedAt) {
    row('Closed', dateTime(shift.closedAt))
    row('Closed by', shift.closedByName ?? '')
  }
  divider()

  heading('SALES')
  row('Orders', String(sales.orders))
  row('Drinks sold', String(sales.itemsSold))
  row('Gross sales', money(sales.gross))
  if (sales.discount > 0) row('Discounts', `-${money(sales.discount)}`)
  row('NET SALES', `RM${money(sales.net)}`, { bold: true })
  if (sales.voidedOrders > 0) row(`Voided (${sales.voidedOrders})`, money(sales.voidedTotal))
  if (report.refunds.count > 0) {
    row(`Refunds (${report.refunds.count})`, `-${money(report.refunds.total)}`)
    row('NET AFTER REFUNDS', `RM${money(sales.net - report.refunds.total)}`, { bold: true })
  }
  divider()

  heading('PAYMENTS')
  for (const p of report.payments) row(`${p.label} (${p.orders})`, money(p.total))
  divider()

  heading('CASH DRAWER')
  row('Opening cash', money(cash.opening))
  row('Cash sales', money(cash.cashSales))
  if (cash.cashRefunds > 0) row('Cash refunds', `-${money(cash.cashRefunds)}`)
  if (cash.payIn > 0) row('Pay in', `+${money(cash.payIn)}`)
  if (cash.payOut > 0) row('Pay out', `-${money(cash.payOut)}`)
  row('Expected cash', `RM${money(cash.expected)}`, { bold: true })
  if (cash.counted !== undefined) {
    row('Counted cash', money(cash.counted))
    const diff = cash.difference ?? 0
    row(diff === 0 ? 'Difference' : diff > 0 ? 'Difference (over)' : 'Difference (short)', signed(diff), { bold: true })
  } else if (shift.status === 'closed') {
    row('Counted cash', 'not counted')
  }
  if (shift.note) {
    wrap(`Note: ${shift.note}`, w).forEach((t) => lines.push({ text: t }))
  }
  divider()

  if (report.refunds.list.length) {
    heading('REFUNDS')
    for (const r of report.refunds.list) {
      row(`${r.refundNo} ${r.method === 'cash' ? 'Cash' : 'QR'}`, `-${money(r.amount)}`)
      lines.push({ text: `  for ${r.receiptNo}` })
      if (r.reason) wrap(r.reason, w - 2).forEach((t) => lines.push({ text: `  ${t}` }))
    }
    divider()
  }

  if (report.movements.length) {
    heading('PAY IN / PAY OUT')
    for (const m of report.movements) {
      const time = new Date(m.createdAt).toLocaleTimeString('en-MY', { hour: '2-digit', minute: '2-digit', hour12: false })
      row(`${time} ${m.type === 'pay_in' ? 'In ' : 'Out'}`, `${m.type === 'pay_in' ? '+' : '-'}${money(m.amount)}`)
      if (m.comment) wrap(m.comment, w - 2).forEach((t) => lines.push({ text: `  ${t}` }))
    }
    divider()
  }

  if (report.items.length) {
    heading('DRINKS SOLD')
    for (const item of report.items) {
      const right = `${String(item.quantity).padStart(3)} x ${money(item.total).padStart(8)}`
      const nameWidth = Math.max(8, w - right.length - 1)
      const parts = wrap(item.name, nameWidth)
      parts.slice(0, -1).forEach((t) => lines.push({ text: t }))
      row(parts[parts.length - 1], right)
    }
    divider()
  }

  if (sales.lateUploads > 0) {
    center(`Includes ${sales.lateUploads} offline sale(s) uploaded after closing`)
    divider()
  }
  center(`Printed ${dateTime((opts.printedAt ?? new Date()).toISOString())}`)
  lines.push({ text: '', kind: 'feed' })
  return lines
}
