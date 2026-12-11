/**
 * Tiny CSV builder + browser download. Works fully offline, no library needed.
 */

type Cell = string | number | null | undefined

function escapeCell(value: Cell): string {
  if (value === null || value === undefined) return ''
  let s = String(value)
  // Stop spreadsheet apps from treating cells as formulas (CSV injection)
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`
  if (/[",\n\r]/.test(s)) s = `"${s.replace(/"/g, '""')}"`
  return s
}

export function toCSV(headers: string[], rows: Cell[][]): string {
  return [headers, ...rows].map((r) => r.map(escapeCell).join(',')).join('\r\n')
}

export function downloadCSV(filename: string, csv: string): void {
  // BOM so Excel opens UTF-8 correctly
  const blob = new Blob(['﻿', csv], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
