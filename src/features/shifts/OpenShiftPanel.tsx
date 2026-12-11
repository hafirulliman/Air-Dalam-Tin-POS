import { useState } from 'react'
import { CloudOff, FlaskConical, Loader2, Store } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input } from '@/components/ui/Field'
import { Notice } from '@/components/ui/misc'
import { useToast } from '@/components/ui/Toast'
import { cn } from '@/lib/cn'
import { formatRM, parseRM } from '@/lib/format'
import { errorMessage } from '@/lib/supabase'
import { useBrowserOnline } from '@/store/connection'
import { loadShift, openShift, type ShiftState } from '@/store/shift'

const QUICK = [0, 5000, 10000, 20000]

/**
 * Shown on the POS screen when no shift is open: the cashier enters the
 * cash already in the drawer and opens the shift before selling.
 */
export function OpenShiftPanel({
  state,
  sample,
  onSellOffline,
}: {
  state: ShiftState
  sample: boolean
  /** Offline with no shift: allow selling anyway (sales are kept on this device) */
  onSellOffline: () => void
}) {
  const online = useBrowserOnline()
  const { toast } = useToast()
  const [raw, setRaw] = useState('')
  const [busy, setBusy] = useState(false)
  const amount = raw.trim() === '' ? Number.NaN : parseRM(raw)
  const valid = Number.isFinite(amount) && amount >= 0 && amount <= 10_000_000

  if (state.status === 'idle' || state.status === 'loading') {
    return (
      <div className="flex h-full items-center justify-center text-sm text-muted">
        <Loader2 className="mr-2 size-4 animate-spin" /> Checking the shift…
      </div>
    )
  }

  const submit = async () => {
    if (!valid || busy) return
    setBusy(true)
    try {
      const shift = await openShift(amount, sample)
      toast({ tone: 'success', title: `Shift #${shift.shiftNo} opened`, description: `Opening cash ${formatRM(shift.openingCash)}. You can start selling.` })
    } catch (e) {
      toast({ tone: 'error', title: 'Shift not opened', description: errorMessage(e) })
      // Another device may have opened one meanwhile
      void loadShift(sample)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex h-full items-start justify-center overflow-y-auto px-4 py-6 sm:items-center">
      <Card className="w-full max-w-md p-5 sm:p-6">
        <div className="flex items-center gap-3">
          <span className={cn('flex size-12 shrink-0 items-center justify-center rounded-2xl', sample ? 'bg-warning/15 text-warning-ink' : 'bg-brand/15 text-brand-ink')}>
            {sample ? <FlaskConical className="size-6" /> : <Store className="size-6" />}
          </span>
          <div>
            <h2 className="text-lg font-bold text-text">{sample ? 'Open training shift' : 'Open shift'}</h2>
            <p className="text-sm text-muted">Count the cash in the drawer before you start selling.</p>
          </div>
        </div>

        {state.missingSetup ? (
          <Notice tone="warning" className="mt-5">
            {state.error}
          </Notice>
        ) : !online ? (
          <div className="mt-5 space-y-3">
            <Notice tone="warning">
              <b>No internet.</b> A shift can only be opened while online, because the database records it. Connect to the
              internet to open the shift.
            </Notice>
            <p className="text-xs leading-relaxed text-muted">
              If you must sell now, you can continue without a shift. Sales are saved on this device and uploaded later. They
              will only appear in a shift report if a shift was open at the time of the sale.
            </p>
            <Button block variant="secondary" icon={<CloudOff className="size-4" />} onClick={onSellOffline}>
              Sell offline without a shift
            </Button>
          </div>
        ) : (
          <div className="mt-5 space-y-4">
            <div>
              <div className="mb-2 text-xs font-semibold tracking-wide text-muted">Opening cash (float)</div>
              <div className="grid grid-cols-4 gap-2">
                {QUICK.map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setRaw((v / 100).toFixed(2))}
                    className={cn(
                      'h-11 rounded-xl border text-sm font-semibold tabular transition-colors',
                      amount === v ? 'border-brand bg-brand/12 text-text' : 'border-line bg-raised text-text hover:bg-hover',
                    )}
                  >
                    {formatRM(v).replace('.00', '')}
                  </button>
                ))}
              </div>
            </div>
            <Input
              inputMode="decimal"
              prefix="RM"
              placeholder="Other amount, e.g. 150"
              aria-label="Opening cash"
              value={raw}
              onChange={(e) => setRaw(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && void submit()}
            />
            {state.status === 'error' && state.error && <p className="text-xs text-danger-ink">Could not check the shift: {state.error}</p>}
            <Button block size="xl" loading={busy} disabled={!valid} onClick={() => void submit()}>
              Open shift{valid ? ` · ${formatRM(amount)}` : ''}
            </Button>
          </div>
        )}
      </Card>
    </div>
  )
}
