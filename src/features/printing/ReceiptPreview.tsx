import type { BusinessSettings, PaperWidth, Transaction } from '@/types'
import { cn } from '@/lib/cn'
import { buildReceipt, type ReceiptLine } from './receiptFormat'
import { SANS_STACK, lineHeight, px, splitColumns } from './imageReceipt'
import { usePrinter } from './printer'

/**
 * On-screen thermal receipt. Paper is drawn at roughly real proportions
 * (58mm ≈ 32 characters, 80mm ≈ 48 characters per line).
 */
export function ReceiptPreview({
  tx,
  business,
  paperWidth,
  showLogo,
  reprint,
  className,
}: {
  tx: Transaction
  business: BusinessSettings
  paperWidth: PaperWidth
  showLogo: boolean
  reprint?: boolean
  className?: string
}) {
  const lines = buildReceipt(tx, business, { paperWidth, showLogo, reprint })
  return <ReceiptPaper lines={lines} paperWidth={paperWidth} label={`Receipt ${tx.receiptNo}`} className={className} />
}

/** Draws any list of printer lines (sales receipt, close-shift report…) on paper */
export function ReceiptPaper({
  lines,
  paperWidth,
  label,
  className,
  font,
}: {
  lines: ReceiptLine[]
  paperWidth: PaperWidth
  label: string
  className?: string
  /** Defaults to the receipt font setting */
  font?: 'sans' | 'printer'
}) {
  const { settings } = usePrinter()
  const sans = (font ?? settings.font) === 'sans'
  return (
    <div className={cn('mx-auto w-fit max-w-full overflow-x-auto', className)}>
      <div
        className="relative rounded-sm bg-[#f7f6f2] px-4 pt-5 pb-7 font-mono text-[#1d1d1f] shadow-pop"
        style={{
          // zig-zag torn edge at the bottom
          maskImage:
            'linear-gradient(#000 0 0) top/100% calc(100% - 8px) no-repeat, conic-gradient(from -45deg at bottom, #0000, #000 1deg 89deg, #0000 90deg) bottom/12px 8px repeat-x',
        }}
      >
        {sans ? (
          <SansLines lines={lines} paperWidth={paperWidth} label={label} />
        ) : (
        <pre
          className="m-0 leading-[1.35] whitespace-pre"
          style={{ fontSize: paperWidth === 58 ? 11.5 : 10.5 }}
          aria-label={label}
        >
          {lines.map((l, i) => {
            if (l.kind === 'logo') {
              return (
                <div key={i} className="mb-1 flex justify-center">
                  {/* The same black-and-white image the printer receives */}
                  <img src="/receipt-logo.png" alt="" className="w-[30%] mix-blend-multiply [image-rendering:pixelated]" />
                </div>
              )
            }
            if (l.kind === 'feed') return <div key={i} className="h-2" />
            if (l.tall) {
              // Printer: double height, normal width
              return (
                <div key={i} className={cn('h-[2.7em]', l.bold && 'font-bold')} style={{ textAlign: l.align ?? 'left' }}>
                  <span className="inline-block origin-top scale-y-200 tracking-[0.17em]">{l.text || ' '}</span>
                </div>
              )
            }
            return (
              <div
                key={i}
                className={cn(l.bold && 'font-bold', l.large && 'text-[1.45em] leading-tight tracking-wide', l.medium && 'font-sans text-[1.2em] leading-tight', l.gapAfter && 'pb-1.5', l.kind === 'divider' && 'text-[#9a9a9a]')}
                style={{ textAlign: l.align ?? 'left' }}
              >
                {l.text || ' '}
              </div>
            )
          })}
        </pre>
        )}
      </div>
    </div>
  )
}

/** Sans-serif receipt: the same layout the picture sent to the printer uses */
function SansLines({ lines, paperWidth, label }: { lines: ReceiptLine[]; paperWidth: PaperWidth; label: string }) {
  const base = paperWidth === 58 ? 13 : 12
  return (
    <div aria-label={label} style={{ width: paperWidth === 58 ? 230 : 340, fontFamily: SANS_STACK, fontSize: base, lineHeight: 1.28 }}>
      {lines.map((l, i) => {
        if (l.kind === 'logo') {
          return (
            <div key={i} className="mb-1 flex justify-center">
              <img src="/receipt-logo.png" alt="" className="w-[30%] mix-blend-multiply" />
            </div>
          )
        }
        if (l.kind === 'feed') return <div key={i} className="h-2" />
        if (l.kind === 'divider') {
          return <div key={i} className={cn('my-1.5', l.text.startsWith('.') ? 'border-t-2 border-dotted border-[#555]' : 'border-t border-[#555]')} />
        }
        const size = px(l, base)
        const style = { fontSize: size, fontWeight: l.bold || l.large ? 700 : 400, lineHeight: `${lineHeight(l, base)}px` }
        const cols = l.align && l.align !== 'left' ? null : splitColumns(l.text)
        if (cols) {
          return (
            <div key={i} className="flex justify-between gap-2" style={style}>
              <span style={{ paddingLeft: `${cols.indent * 0.3}em` }}>{cols.left}</span>
              <span>{cols.right}</span>
            </div>
          )
        }
        const lead = /^ */.exec(l.text)![0].length
        return (
          <div key={i} style={{ ...style, textAlign: l.align ?? 'left', paddingLeft: lead ? `${lead * 0.3}em` : undefined }}>
            {l.text.trim() || '\u00a0'}
          </div>
        )
      })}
    </div>
  )
}
