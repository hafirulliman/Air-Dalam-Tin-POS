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

/** Font size in dots for a line */
export function px(line: ReceiptLine, base: number) {
  if (line.large) return Math.round(base * 1.9)
  if (line.medium) return Math.round(base * 1.45)
  if (line.tall) return Math.round(base * 1.3)
  return base
}

/** Height of a text line in dots: big lines and drinks get extra room, like a kitchen ticket */
export function lineHeight(line: ReceiptLine, base: number) {
  const size = px(line, base)
  if (line.large) return Math.round(size * 1.7)
  if (line.medium) return Math.round(size * (line.gapAfter ? 1.75 : 1.3))
  if (line.tall) return Math.round(size * 1.75)
  return Math.round(size * 1.3)
}

export async function encodeReceiptImage(
  lines: ReceiptLine[],
  opts: { paperWidth: PaperWidth; copies?: number; cut?: boolean },
): Promise<Uint8Array> {
  const body = await pictureBody(lines, opts.paperWidth)
  const out: number[] = []
  const copies = Math.max(1, Math.min(3, opts.copies ?? 1))
  for (let c = 0; c < copies; c++) {
    out.push(ESC, 0x40, ...body)
    if (opts.cut) out.push(GS, 0x56, 66, 3)
    else out.push(ESC, 0x64, 2)
  }
  return new Uint8Array(out)
}

/**
 * The lines drawn as one picture, as printer commands (no start or end
 * commands), so a picture can also sit between lines in the printer's font.
 */
export async function pictureBody(lines: ReceiptLine[], paperWidth: PaperWidth): Promise<number[]> {
  const opts = { paperWidth }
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
    if (l.kind === 'divider') return Math.round(base * 1.1)
    return lineHeight(l, base)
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

  // Picture bands of up to 96 rows. Each band is cut off after its last black
  // dot on the right, and white rows are sent 1 byte wide: much less data,
  // and the paper still moves exactly one row per row (no feed commands).
  const rowEnd = (r: number) => {
    for (let x = widthBytes - 1; x >= 0; x--) if (bits[r * widthBytes + x]) return x + 1
    return 0
  }
  const body: number[] = [ESC, 0x61, 0]
  let r = 0
  while (r < height) {
    const top = r
    const blank = !rowEnd(r)
    let wb = 1
    while (r < height && !rowEnd(r) === blank && r - top < 96) wb = Math.max(wb, rowEnd(r++))
    const rows = r - top
    body.push(GS, 0x76, 0x30, 0, wb & 0xff, wb >> 8, rows & 0xff, rows >> 8)
    for (let y = top; y < r; y++) for (let x = 0; x < wb; x++) body.push(blank ? 0 : bits[y * widthBytes + x])
  }
  return body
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
