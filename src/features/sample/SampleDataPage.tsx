import { useCallback, useEffect, useState } from 'react'
import { FlaskConical, Sparkles, Trash2 } from 'lucide-react'
import { Page } from '@/components/layout/AppShell'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader } from '@/components/ui/Card'
import { Toggle } from '@/components/ui/Field'
import { ConfirmDialog } from '@/components/ui/Modal'
import { Segmented } from '@/components/ui/Segmented'
import { Notice, PageHeader } from '@/components/ui/misc'
import { useToast } from '@/components/ui/Toast'
import { countSampleSales, deleteSampleData, generateSampleSales } from '@/data/api'
import { formatNumber } from '@/lib/format'
import { errorMessage } from '@/lib/supabase'
import { requestResync } from '@/store/live'
import { setTrainingMode, useTrainingMode } from '@/store/mode'

const DAY_OPTIONS = ['7', '14', '30'] as const

/**
 * Sample data & training.
 * Sample sales are marked is_sample in the database and are never mixed with
 * real sales. Deleting sample data only ever deletes rows marked as sample.
 */
export function SampleDataPage() {
  const training = useTrainingMode()
  const { toast } = useToast()
  const [count, setCount] = useState<number | null>(null)
  const [days, setDays] = useState<(typeof DAY_OPTIONS)[number]>('14')
  const [busy, setBusy] = useState<'gen' | 'del' | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)

  const refresh = useCallback(() => {
    countSampleSales()
      .then(setCount)
      .catch(() => setCount(null))
  }, [])
  useEffect(refresh, [refresh])

  const generate = async () => {
    setBusy('gen')
    try {
      const n = await generateSampleSales(Number(days))
      toast({
        tone: 'success',
        title: `${formatNumber(n)} sample sales created`,
        description: training
          ? 'They are between 10am and 10pm each day. In Sales, pick Yesterday or This week to see them.'
          : 'Turn on training mode to see them.',
      })
      refresh()
      requestResync()
    } catch (e) {
      toast({ tone: 'error', title: 'Could not create sample data', description: errorMessage(e) })
    } finally {
      setBusy(null)
    }
  }

  const remove = async () => {
    setConfirmDelete(false)
    setBusy('del')
    try {
      const n = await deleteSampleData()
      toast({ tone: 'success', title: `${formatNumber(n)} sample sales deleted`, description: 'Real sales were not touched.' })
      refresh()
      requestResync()
    } catch (e) {
      toast({ tone: 'error', title: 'Could not delete sample data', description: errorMessage(e) })
    } finally {
      setBusy(null)
    }
  }

  return (
    <Page className="max-w-2xl space-y-5">
      <PageHeader title="Sample Data & Training" subtitle="Practise and test without mixing anything into real sales." />

      <Card className="p-5">
        <div className="flex items-start gap-4">
          <div className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-warning/15 text-warning-ink">
            <FlaskConical className="size-6" />
          </div>
          <div className="min-w-0 flex-1">
            <Toggle
              checked={training}
              onChange={(v) => {
                setTrainingMode(v)
                toast({ tone: 'info', title: v ? 'Training mode ON' : 'Training mode OFF', description: v ? 'Sales from this device are now TEST sales.' : 'Back to real sales.' })
              }}
              label="Training mode on this device"
              description="ON: new sales are saved as TEST sales (receipt starts with TEST-), stock is not changed, and the dashboard, history and reports on this device show sample data only."
            />
            <p className="mt-3 text-xs text-muted">
              This setting is per device. Turning it on here does not affect the tablet, and vice versa. A yellow banner is
              shown on every screen while it is on.
            </p>
          </div>
        </div>
      </Card>

      <Card>
        <CardHeader
          title="Sample sales in the database"
          subtitle="Generated or made in training mode"
          action={<Badge tone="warning">{count === null ? '…' : formatNumber(count)} sample sales</Badge>}
        />
        <div className="space-y-5 p-5">
          <div>
            <div className="text-sm font-medium text-text">Generate realistic sample sales</div>
            <p className="mt-0.5 text-xs text-muted">
              Random orders from your current products over the last few days, with cash, QR and card payments, so the
              dashboard and reports have something to show.
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <Segmented
                ariaLabel="Days of sample data"
                value={days}
                onChange={setDays}
                options={DAY_OPTIONS.map((d) => ({ value: d, label: `${d} days` }))}
              />
              <Button icon={<Sparkles className="size-4" />} loading={busy === 'gen'} disabled={busy !== null} onClick={() => void generate()}>
                Generate
              </Button>
            </div>
          </div>
          <div className="border-t border-line pt-5">
            <div className="text-sm font-medium text-text">Reset sample data</div>
            <p className="mt-0.5 text-xs text-muted">
              Deletes every sale marked as sample (including test sales made in training mode). Real sales and stock are
              never touched: the database only deletes rows marked as sample.
            </p>
            <Button
              className="mt-3"
              variant="danger"
              icon={<Trash2 className="size-4" />}
              loading={busy === 'del'}
              disabled={busy !== null || count === 0}
              onClick={() => setConfirmDelete(true)}
            >
              Delete all sample sales
            </Button>
          </div>
        </div>
      </Card>

      <Notice>
        Real sales are only made with training mode OFF. Before your first real event, turn training mode off on every
        device and (optionally) delete the sample sales.
      </Notice>

      <ConfirmDialog
        open={confirmDelete}
        title="Delete all sample sales?"
        message={`${count ?? 'All'} sample sales will be deleted. Real sales are kept.`}
        confirmLabel="Delete sample sales"
        onConfirm={() => void remove()}
        onClose={() => setConfirmDelete(false)}
      />
    </Page>
  )
}
