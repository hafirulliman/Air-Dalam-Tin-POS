import { useState } from 'react'
import { BadgePercent, DollarSign } from 'lucide-react'
import type { Discount, DiscountType } from '@/types'
import { Button } from '@/components/ui/Button'
import { Field, Input } from '@/components/ui/Field'
import { Modal } from '@/components/ui/Modal'
import { Segmented } from '@/components/ui/Segmented'
import { formatRM, parseRM } from '@/lib/format'
import { computeDiscount } from './cartMath'

export function DiscountDialog({
  open,
  onClose,
  subtotal,
  current,
  onApply,
}: {
  open: boolean
  onClose: () => void
  subtotal: number
  current: Discount | null
  onApply: (d: Discount | null) => void
}) {
  // State starts from the current discount; the parent remounts this dialog each time it opens
  const [type, setType] = useState<DiscountType>(current?.type ?? 'amount')
  const [raw, setRaw] = useState(() =>
    current ? (current.type === 'amount' ? (current.value / 100).toFixed(2) : String(current.value)) : '',
  )

  const value = type === 'amount' ? parseRM(raw) : Math.round(Number(raw))
  const valid = Number.isFinite(value) && value > 0 && (type === 'percent' ? value <= 100 : value <= subtotal)
  const preview = valid ? computeDiscount(subtotal, { type, value }) : 0
  const quick = type === 'amount' ? [100, 200, 500] : [5, 10, 20]

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Discount"
      description={`Subtotal ${formatRM(subtotal)}`}
      size="sm"
      footer={
        <div className="flex gap-3">
          {current && (
            <Button
              variant="danger"
              onClick={() => {
                onApply(null)
                onClose()
              }}
            >
              Remove
            </Button>
          )}
          <Button
            block
            disabled={!valid}
            onClick={() => {
              onApply({ type, value })
              onClose()
            }}
          >
            Apply {valid ? `−${formatRM(preview)}` : ''}
          </Button>
        </div>
      }
    >
      <div className="space-y-4 pt-1">
        <Segmented
          className="w-full"
          ariaLabel="Discount type"
          value={type}
          onChange={(t) => {
            setType(t)
            setRaw('')
          }}
          options={[
            { value: 'amount', label: 'Amount (RM)', icon: <DollarSign /> },
            { value: 'percent', label: 'Percent (%)', icon: <BadgePercent /> },
          ]}
        />
        <Field
          label={type === 'amount' ? 'Discount amount' : 'Discount percent'}
          error={raw && !valid ? (type === 'amount' ? 'Must be more than RM0 and not above the subtotal.' : 'Enter 1 to 100.') : undefined}
        >
          <Input
            data-autofocus
            inputMode="decimal"
            prefix={type === 'amount' ? 'RM' : '%'}
            placeholder={type === 'amount' ? '0.00' : '10'}
            value={raw}
            onChange={(e) => setRaw(e.target.value)}
          />
        </Field>
        <div className="flex gap-2">
          {quick.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => setRaw(type === 'amount' ? (q / 100).toFixed(2) : String(q))}
              className="h-10 flex-1 rounded-xl border border-line bg-raised text-sm font-semibold text-text hover:bg-hover"
            >
              {type === 'amount' ? formatRM(q) : `${q}%`}
            </button>
          ))}
        </div>
      </div>
    </Modal>
  )
}
