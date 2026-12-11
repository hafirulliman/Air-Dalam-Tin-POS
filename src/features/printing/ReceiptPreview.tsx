import type { BusinessSettings, PaperWidth, Transaction } from '@/types'
import { cn } from '@/lib/cn'
import { buildReceipt } from './receiptFormat'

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
        <pre
          className="m-0 leading-[1.35] whitespace-pre"
          style={{ fontSize: paperWidth === 58 ? 11.5 : 10.5 }}
          aria-label={`Receipt ${tx.receiptNo}`}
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
            return (
              <div
                key={i}
                className={cn(l.bold && 'font-bold', l.large && 'text-[1.45em] leading-tight tracking-wide', l.kind === 'divider' && 'text-[#9a9a9a]')}
                style={{ textAlign: l.align ?? 'left' }}
              >
                {l.text || ' '}
              </div>
            )
          })}
        </pre>
      </div>
    </div>
  )
}
