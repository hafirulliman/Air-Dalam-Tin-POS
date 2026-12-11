import { useState } from 'react'
import { CloudOff, CloudUpload, RefreshCw, Trash2, Wifi, WifiOff } from 'lucide-react'
import { Page } from '@/components/layout/AppShell'
import { Badge, StatusDot } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader } from '@/components/ui/Card'
import { ConfirmDialog } from '@/components/ui/Modal'
import { EmptyState, Notice, PageHeader } from '@/components/ui/misc'
import { useToast } from '@/components/ui/Toast'
import { PAYMENT_LABELS, formatDate, formatRM, formatTime } from '@/lib/format'
import { useConnectionState } from '@/store/connection'
import { requestResync, useLiveStatus } from '@/store/live'
import { discardQueued, flushOutbox, useIsFlushing, useOutbox, type QueuedSale } from '@/store/outbox'
import { useCurrentUser } from '@/store/session'

/**
 * Connection & upload queue for THIS device.
 * Shows honestly what is and isn't on the server yet.
 */
export function SyncPage() {
  const user = useCurrentUser()
  const outbox = useOutbox()
  const flushing = useIsFlushing()
  const live = useLiveStatus()
  const { state, detail } = useConnectionState()
  const { toast } = useToast()
  const [discard, setDiscard] = useState<QueuedSale | null>(null)

  const retry = async () => {
    if (!navigator.onLine) {
      toast({ tone: 'error', title: 'Still offline', description: 'Connect to the internet first.' })
      return
    }
    const { uploaded } = await flushOutbox({ includeFailed: true })
    toast({ tone: uploaded ? 'success' : 'info', title: uploaded ? `${uploaded} sale(s) uploaded` : 'Nothing uploaded', description: uploaded ? 'They now appear on all devices.' : 'See the reason shown on each sale.' })
  }

  return (
    <Page className="max-w-2xl space-y-5">
      <PageHeader title="Connection & Upload Queue" subtitle="Sales saved on this device that are not on the server yet." />

      <Card className="p-5">
        <div className="flex items-start gap-4">
          <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-raised">
            {state === 'offline' ? <WifiOff className="size-6 text-danger-ink" /> : <Wifi className="size-6 text-success-ink" />}
          </div>
          <div className="min-w-0 flex-1 space-y-1.5 text-sm">
            <div className="font-semibold text-text">{detail}</div>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
              <StatusDot tone={navigator.onLine ? 'success' : 'danger'} label={navigator.onLine ? 'Internet: connected' : 'Internet: offline'} />
              <StatusDot
                tone={live === 'live' ? 'success' : live === 'connecting' ? 'warning' : 'danger'}
                label={live === 'live' ? 'Live updates: on' : live === 'connecting' ? 'Live updates: connecting' : 'Live updates: off'}
              />
            </div>
            <p className="text-xs text-muted">
              While offline, this screen cannot see sales made on other devices. Live updates resume automatically when the
              connection returns.
            </p>
            <Button size="sm" variant="secondary" icon={<RefreshCw className="size-3.5" />} onClick={requestResync}>
              Refresh data now
            </Button>
          </div>
        </div>
      </Card>

      <Card>
        <CardHeader
          title={`Waiting to upload (${outbox.length})`}
          subtitle="Uploads start automatically when online. Each sale is recorded once, even if the upload is retried."
          action={
            outbox.length > 0 && (
              <Button size="sm" icon={<CloudUpload className="size-4" />} loading={flushing} onClick={() => void retry()}>
                Upload now
              </Button>
            )
          }
        />
        {outbox.length === 0 ? (
          <EmptyState icon={<CloudUpload />} title="Everything is uploaded" description="No sales are waiting on this device." />
        ) : (
          <ul className="mt-3 divide-y divide-line border-t border-line">
            {outbox.map((q) => (
              <li key={q.request.clientRef} className="flex items-start gap-3 px-5 py-3.5">
                <CloudOff className="mt-0.5 size-4 shrink-0 text-warning" />
                <div className="min-w-0 flex-1 text-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-text tabular">{q.preview.receiptNo}</span>
                    {q.state === 'failed' ? <Badge tone="danger">Needs attention</Badge> : <Badge tone="warning">Waiting</Badge>}
                    {q.preview.isSample && <Badge>Sample</Badge>}
                  </div>
                  <div className="text-xs text-muted">
                    {formatDate(q.preview.createdAt)} {formatTime(q.preview.createdAt)} · {PAYMENT_LABELS[q.preview.paymentMethod]} ·{' '}
                    {q.preview.items.reduce((s, i) => s + i.quantity, 0)} items · {q.preview.cashierName}
                  </div>
                  {q.lastError && <div className="mt-1 text-xs text-danger-ink">Server said: {q.lastError}</div>}
                </div>
                <div className="text-right">
                  <div className="text-sm font-bold text-text tabular">{formatRM(q.preview.total)}</div>
                  {user.role === 'owner' && q.state === 'failed' && (
                    <button type="button" onClick={() => setDiscard(q)} className="mt-1 inline-flex items-center gap-1 text-xs text-muted hover:text-danger-ink">
                      <Trash2 className="size-3" /> Remove
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Notice tone="warning">
        Queued sales live only in this browser on this device. Don’t clear browser data, uninstall the app, or log out of
        a different account until the queue is empty.
      </Notice>

      <ConfirmDialog
        open={!!discard}
        title="Remove this unsent sale?"
        message={
          discard && (
            <>
              Sale <b>{discard.preview.receiptNo}</b> for <b>{formatRM(discard.preview.total)}</b> was never saved on the server.
              Removing it deletes it permanently from this device. Only do this if you have recorded it another way.
            </>
          )
        }
        confirmLabel="Remove permanently"
        onConfirm={() => {
          if (discard) discardQueued(discard.request.clientRef)
          setDiscard(null)
        }}
        onClose={() => setDiscard(null)}
      />
    </Page>
  )
}
