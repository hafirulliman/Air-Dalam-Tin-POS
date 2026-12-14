/**
 * Prints a receipt as a picture, so it can use a normal sans-serif font
 * instead of the printer's built-in font (the printer cannot change fonts).
 *
 * The same receipt lines are drawn on a canvas as wide as the paper, turned
 * into black-and-white dots and sent with ESC/POS raster commands. This sends
 * more data than text, so it prints a little slower.
 */
import type { PaperWidth } from '@/types'
import { PRINT_DOTS } from './escpos'
import type { ReceiptLine } from './receiptFormat'

const ESC = 0x1b
const GS = 0x1d

export const SANS_STACK = 'Roboto, "Helvetica Neue", Arial, sans-serif'

/** Left part and right part of a "Subtotal ....... 25.00" row, or null */
export function splitColumns(text: string): { indent: number; left: string; right: string } | null {
  const m = /^( *)(\S.*?\S|\S) {2,}(\S.*)$/.exec(text)
  return m ? { indent: m[1].length, left: m[2], right: m[3] } : null
}

function px(line: ReceiptLine, base: number) {
  if (line.large) return Math.round(base * 1.8)
  if (line.tall) return Math.round(base * 1.4)
  return base
}

export async function encodeReceiptImage(
  lines: ReceiptLine[],
  opts: { paperWidth: PaperWidth; copies?: number; cut?: boolean },
): Promise<Uint8Array> {
  const width = PRINT_DOTS[opts.paperWidth]
  const base = opts.paperWidth === 58 ? 22 : 24
  const pad = 4
  const logo = lines.some((l) => l.kind === 'logo') ? await loadImage('/receipt-logo.png') : null
  const logoW = Math.round(width * 0.3)
  const logoH = logo ? Math.round((logo.height / logo.width) * logoW) : 0

  // Measure the height first
  const heights = lines.map((l) => {
    if (l.kind === 'logo') return logo ? logoH + 6 : 0
    if (l.kind === 'feed') return Math.round(base * 0.6)
    if (l.kind === 'divider') return Math.round(base * 1.0)
    return Math.round(px(l, base) * 1.28)
  })
  const height = heights.reduce((a, b) => a + b, 0) + 4

  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('This device cannot draw the receipt.')
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, width, height)
  ctx.fillStyle = '#000'
  ctx.textBaseline = 'middle'

  let y = 2
  lines.forEach((l, i) => {
    const h = heights[i]
    const mid = y + h / 2
    if (l.kind === 'logo' && logo) {
      ctx.drawImage(logo, (width - logoW) / 2, y, logoW, logoH)
    } else if (l.kind === 'divider') {
      const dotted = l.text.startsWith('.')
      if (dotted) for (let x = pad; x < width - pad; x += 7) ctx.fillRect(x, Math.round(mid), 2, 2)
      else ctx.fillRect(pad, Math.round(mid), width - pad * 2, 1)
    } else if (l.kind !== 'feed') {
      const size = px(l, base)
      ctx.font = `${l.bold || l.large ? 700 : 400} ${size}px ${SANS_STACK}`
      const cols = l.align && l.align !== 'left' ? null : splitColumns(l.text)
      if (cols) {
        const indent = cols.indent * size * 0.3
        ctx.textAlign = 'left'
        ctx.fillText(cols.left, pad + indent, mid)
        ctx.textAlign = 'right'
        ctx.fillText(cols.right, width - pad, mid)
      } else if (l.align === 'center') {
        ctx.textAlign = 'center'
        ctx.fillText(l.text.trim(), width / 2, mid, width - pad * 2)
      } else if (l.align === 'right') {
        ctx.textAlign = 'right'
        ctx.fillText(l.text.trim(), width - pad, mid)
      } else {
        const lead = /^ */.exec(l.text)![0].length
        ctx.textAlign = 'left'
        ctx.fillText(l.text.trimStart(), pad + lead * size * 0.3, mid, width - pad * 2)
      }
    }
    y += h
  })

  // 1 bit per dot, black where the drawing is dark
  const data = ctx.getImageData(0, 0, width, height).data
  const widthBytes = width / 8
  const bits = new Uint8Array(widthBytes * height)
  for (let yy = 0; yy < height; yy++) {
    for (let x = 0; x < width; x++) {
      const k = (yy * width + x) * 4
      if (0.299 * data[k] + 0.587 * data[k + 1] + 0.114 * data[k + 2] < 150) bits[yy * widthBytes + (x >> 3)] |= 0x80 >> (x & 7)
    }
  }

  // Only rows with ink are sent as picture data; white gaps become paper feeds,
  // and each band stops at its last black dot on the right. Much less data.
  const rowEnd = (r: number) => {
    for (let x = widthBytes - 1; x >= 0; x--) if (bits[r * widthBytes + x]) return x + 1
    return 0
  }
  const body: number[] = [ESC, 0x61, 0]
  let r = 0
  while (r < height) {
    if (!rowEnd(r)) {
      let n = 0
      while (r < height && !rowEnd(r) && n < 255) {
        r++
        n++
      }
      body.push(ESC, 0x4a, n) // feed n dots
      continue
    }
    const top = r
    let wb = 0
    while (r < height && rowEnd(r) && r - top < 96) wb = Math.max(wb, rowEnd(r++))
    const rows = r - top
    body.push(GS, 0x76, 0x30, 0, wb & 0xff, wb >> 8, rows & 0xff, rows >> 8)
    for (let y = top; y < r; y++) for (let x = 0; x < wb; x++) body.push(bits[y * widthBytes + x])
  }

  const out: number[] = []
  const copies = Math.max(1, Math.min(3, opts.copies ?? 1))
  for (let c = 0; c < copies; c++) {
    out.push(ESC, 0x40, ...body)
    if (opts.cut) out.push(GS, 0x56, 66, 3)
    else out.push(ESC, 0x64, 2)
  }
  return new Uint8Array(out)
}

async function loadImage(src: string): Promise<HTMLImageElement | null> {
  try {
    const img = new Image()
    img.src = src
    await img.decode()
    return img
  } catch {
    return null
  }
}
