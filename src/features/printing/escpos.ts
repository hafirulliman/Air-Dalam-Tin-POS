/**
 * ESC/POS encoder — turns receipt lines into the byte commands understood by
 * most thermal receipt printers (58mm / 80mm). Pure functions, no hardware.
 *
 * Reference commands (Epson ESC/POS, widely cloned):
 *   ESC @        initialise
 *   ESC a n      align (0 left, 1 centre, 2 right)
 *   ESC E n      bold on/off
 *   GS ! n       character size (0x11 = double width + height)
 *   GS v 0       raster bit image (logo)
 *   GS V 66 n    feed and partial cut
 */
import type { PaperWidth } from '@/types'
import { TALL_LETTER_GAP, type ReceiptLine } from './receiptFormat'

const ESC = 0x1b
const GS = 0x1d
const LF = 0x0a

/** Printable width in dots at 203 dpi */
export const PRINT_DOTS: Record<PaperWidth, number> = { 58: 384, 80: 576 }

export interface Raster {
  widthBytes: number
  height: number
  data: Uint8Array
}

/** Most printers use code page 437 / PC850; stick to plain ASCII to be safe */
function ascii(text: string): number[] {
  const out: number[] = []
  for (const ch of text.normalize('NFKD')) {
    const c = ch.charCodeAt(0)
    if (c >= 0x20 && c < 0x7f) out.push(c)
    else if (/[̀-ͯ]/.test(ch)) continue // drop accents
    else if (ch === '×') out.push(0x78) // x
    else if (ch === '–' || ch === '—') out.push(0x2d)
    else if (ch === '’' || ch === '‘') out.push(0x27)
    else if (ch === '“' || ch === '”') out.push(0x22)
    else if (ch === '•') out.push(0x2a)
    else out.push(0x3f) // ?
  }
  return out
}

export function encodeReceipt(
  lines: ReceiptLine[],
  opts: {
    copies?: number
    cut?: boolean
    logo?: Raster | null
    /** Lines printed as a ready-made picture instead of in the printer's font (empty = part of the picture before it) */
    pictures?: Map<ReceiptLine, number[]>
  } = {},
): Uint8Array {
  const bytes: number[] = []
  const push = (...b: number[]) => bytes.push(...b)
  const copies = Math.max(1, Math.min(3, opts.copies ?? 1))

  for (let c = 0; c < copies; c++) {
    push(ESC, 0x40) // initialise
    for (const line of lines) {
      const picture = opts.pictures?.get(line)
      if (picture) {
        push(ESC, 0x45, 0, GS, 0x21, 0, ESC, 0x4d, 0, ESC, 0x61, 0)
        for (const b of picture) bytes.push(b)
        continue
      }
      if (line.kind === 'logo') {
        if (opts.logo) {
          push(ESC, 0x61, 1)
          const { widthBytes, height, data } = opts.logo
          push(GS, 0x76, 0x30, 0, widthBytes & 0xff, widthBytes >> 8, height & 0xff, height >> 8)
          for (const b of data) bytes.push(b)
          push(LF)
        }
        continue
      }
      if (line.kind === 'feed') {
        push(ESC, 0x64, 1) // feed 1 line
        continue
      }
      push(ESC, 0x61, line.align === 'center' ? 1 : line.align === 'right' ? 2 : 0)
      push(ESC, 0x45, line.bold ? 1 : 0)
      // Font B (smaller) for medium lines, then doubled: between normal and large
      push(ESC, 0x4d, line.medium ? 1 : 0)
      push(GS, 0x21, line.large || line.medium ? 0x11 : line.tall ? 0x01 : 0x00)
      // Double-height letters look squeezed together: give them a little space
      push(ESC, 0x20, line.tall ? TALL_LETTER_GAP : 0)
      // Line spacing in dots: a gap after the last line of each drink, normal otherwise
      if (line.gapAfter) push(ESC, 0x33, 50)
      push(...ascii(line.text), LF)
      if (line.gapAfter) push(ESC, 0x32)
    }
    push(ESC, 0x45, 0, ESC, 0x4d, 0, GS, 0x21, 0, ESC, 0x20, 0, ESC, 0x32, ESC, 0x61, 0)
    if (opts.cut) push(GS, 0x56, 66, 3) // feed + partial cut
    // Just enough paper to tear below the last line (print head to tear edge)
    else push(ESC, 0x64, 2)
  }
  return new Uint8Array(bytes)
}

/** Converts an image (e.g. the logo) into a 1-bit raster for GS v 0 */
export async function imageToRaster(src: string, widthDots: number): Promise<Raster | null> {
  try {
    const img = new Image()
    img.src = src
    await img.decode()
    const w = Math.ceil(widthDots / 8) * 8
    const h = Math.max(1, Math.round((img.height / img.width) * w))
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')
    if (!ctx) return null
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, w, h)
    ctx.drawImage(img, 0, 0, w, h)
    const px = ctx.getImageData(0, 0, w, h).data
    const widthBytes = w / 8
    const data = new Uint8Array(widthBytes * h)
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4
        const lum = 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2]
        if (px[i + 3] > 128 && lum < 140) data[y * widthBytes + (x >> 3)] |= 0x80 >> (x & 7)
      }
    }
    return { widthBytes, height: h, data }
  } catch {
    return null
  }
}

/** "1B 40 1B 61 01 …" — for the test-mode byte viewer */
export function toHex(bytes: Uint8Array, max = 160): string {
  const shown = Array.from(bytes.slice(0, max), (b) => b.toString(16).padStart(2, '0').toUpperCase()).join(' ')
  return bytes.length > max ? `${shown} … (+${bytes.length - max} bytes)` : shown
}
