import { useCallback, useMemo, useState } from 'react'
import { ChevronUp, CloudOff, SearchX } from 'lucide-react'
import type { Product, Shift } from '@/types'
import { SearchInput } from '@/components/ui/Field'
import { Modal } from '@/components/ui/Modal'
import { ChipTabs } from '@/components/ui/Segmented'
import { EmptyState } from '@/components/ui/misc'
import { useToast } from '@/components/ui/Toast'
import { formatRM } from '@/lib/format'
import { useCart } from '@/store/cart'
import { useAppData } from '@/store/dataStore'
import { useBrowserOnline } from '@/store/connection'
import { useCurrentShift } from '@/store/shift'
import { CloseShiftDialog } from '@/features/shifts/CloseShiftDialog'
import { OpenShiftPanel } from '@/features/shifts/OpenShiftPanel'
import { ShiftBar } from '@/features/shifts/ShiftBar'
import { PrinterStatusBar } from '@/features/printing/PrinterStatusBar'
import { warmUpPrinter } from '@/features/printing/printer'
import { CartPanel } from './CartPanel'
import { CheckoutDialog } from './CheckoutDialog'
import { DiscountDialog } from './DiscountDialog'
import { ProductCard } from './ProductCard'
import { priceCart } from './cartMath'

/**
 * Cashier POS.
 * - Large screens (≥1024px, e.g. tablet landscape): catalogue left, order right.
 * - Smaller screens (tablet portrait, phones): catalogue full width with a
 *   sticky order bar at the bottom that opens the order as a sheet.
 */
export function PosPage() {
  const products = useAppData((s) => s.products)
  const categories = useAppData((s) => s.categories)
  const cart = useCart()
  const { toast } = useToast()
  const [category, setCategory] = useState('all')
  const [query, setQuery] = useState('')
  const [sheetOpen, setSheetOpen] = useState(false)
  const [checkoutOpen, setCheckoutOpen] = useState(false)
  const [discountOpen, setDiscountOpen] = useState(false)
  // Incremented on every open so the dialogs start fresh
  const [checkoutKey, setCheckoutKey] = useState(0)
  const [discountKey, setDiscountKey] = useState(0)
  const shift = useCurrentShift()
  const online = useBrowserOnline()
  // Offline with no shift open: the cashier chose to keep selling anyway
  const [offlineNoShift, setOfflineNoShift] = useState(false)
  const sellingWithoutShift = !shift.shift && offlineNoShift && !online
  // The shift being closed. Kept here (not in the shift bar) so the close
  // report stays on screen after the shift is closed and the bar disappears.
  const [closing, setClosing] = useState<{ shift: Shift; key: number } | null>(null)
  const closeDialog = closing && <CloseShiftDialog key={closing.key} shift={closing.shift} open onClose={() => setClosing(null)} />

  const sellable = useMemo(() => products.filter((p) => p.active && !p.archived), [products])
  const visibleCategories = useMemo(
    () =>
      [...categories]
        .filter((c) => c.active && sellable.some((p) => p.categoryId === c.id))
        .sort((a, b) => a.sortOrder - b.sortOrder),
    [categories, sellable],
  )
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    const activeCats = new Set(visibleCategories.map((c) => c.id))
    const catOrder = new Map(visibleCategories.map((c, i) => [c.id, i]))
    // Chocolate drinks come after the other drinks of the same category (Milky, then the choco ones)
    const choco = (name: string) => (/choco|cookie/i.test(name) ? 1 : 0)
    return sellable
      .filter(
        (p) =>
          activeCats.has(p.categoryId) &&
          (category === 'all' || p.categoryId === category) &&
          (!q || p.name.toLowerCase().includes(q)),
      )
      .sort(
        (a, b) =>
          (catOrder.get(a.categoryId) ?? 0) - (catOrder.get(b.categoryId) ?? 0) ||
          choco(a.name) - choco(b.name) ||
          a.name.localeCompare(b.name),
      )
  }, [sellable, visibleCategories, category, query])

  const totals = useMemo(() => priceCart(cart.lines, products, cart.discount), [cart.lines, cart.discount, products])
  const qtyById = useMemo(() => new Map(cart.lines.map((l) => [l.productId, l.quantity])), [cart.lines])

  const addProduct = useCallback(
    (p: Product) => {
      const current = qtyById.get(p.id) ?? 0
      if (p.trackStock && current + 1 > p.stock) {
        toast({ tone: 'error', title: `Only ${p.stock} × ${p.name} in stock` })
        return
      }
      cart.add(p.id)
    },
    [cart, qtyById, toast],
  )
  const increase = useCallback(
    (id: string) => {
      const p = products.find((x) => x.id === id)
      if (p) addProduct(p)
    },
    [products, addProduct],
  )

  const openPay = () => {
    warmUpPrinter()
    setSheetOpen(false)
    setCheckoutKey((k) => k + 1)
    setCheckoutOpen(true)
  }

  const panel = (surface: 'bg-panel' | 'bg-card') => (
    <CartPanel surface={surface} totals={totals} onPay={openPay} onDiscount={() => {
        setDiscountKey((k) => k + 1)
        setDiscountOpen(true)
      }} onIncrease={increase} className="h-full" />
  )

  // A shift must be open before selling (see Open Shift). The close dialog sits
  // at the same place in both cases, so it stays open with its report when
  // the shift closes and this screen switches.
  if (!shift.shift && !sellingWithoutShift) {
    return (
      <>
        <OpenShiftPanel state={shift} sample={shift.sample} onSellOffline={() => setOfflineNoShift(true)} />
        {closeDialog}
      </>
    )
  }

  return (
    <>
    <div className="flex h-full min-h-0">
      {/* Catalogue */}
      <section className="flex min-w-0 flex-1 flex-col bg-canvas">
        {/* Fixed header: a gap and a line below the tabs, so scrolled cards do not touch them */}
        <div className="space-y-3 border-b border-line px-4 pt-4 pb-3 sm:px-6 sm:pt-5">
          {shift.shift ? (
            <ShiftBar shift={shift.shift} fromCache={shift.fromCache} onClose={() => shift.shift && setClosing({ shift: shift.shift, key: Date.now() })} />
          ) : (
            <div className="flex items-center gap-2 rounded-xl border border-warning/30 bg-warning/10 px-3 py-2 text-xs text-warning-ink">
              <CloudOff className="size-4 shrink-0" /> Selling offline without a shift. Open a shift as soon as the internet is back.
            </div>
          )}
          <PrinterStatusBar />
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <ChipTabs
              ariaLabel="Categories"
              className="min-w-0 flex-1"
              value={category}
              onChange={setCategory}
              options={[{ value: 'all', label: 'All' }, ...visibleCategories.map((c) => ({ value: c.id, label: c.name }))]}
            />
            <SearchInput value={query} onChange={setQuery} placeholder="Search drinks" className="shrink-0 sm:w-48 xl:w-56" />
          </div>
        </div>
        {/* Solid background: a see-through scroll area showed garbage lines between cards on some Android tablets */}
        <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto overscroll-contain bg-canvas px-4 pt-4 pb-28 sm:px-6 lg:pb-6">
          {shown.length === 0 ? (
            <EmptyState icon={<SearchX />} title="No drinks found" description="Try another category or search word." />
          ) : (
            <div className="grid grid-cols-[repeat(auto-fill,minmax(124px,1fr))] gap-3 sm:grid-cols-[repeat(auto-fill,minmax(138px,1fr))]">
              {shown.map((p) => (
                <ProductCard key={p.id} product={p} inCart={qtyById.get(p.id) ?? 0} onAdd={addProduct} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Order panel — large screens */}
      <aside className="hidden w-[340px] shrink-0 border-l border-line bg-panel lg:block xl:w-[380px]">{panel('bg-panel')}</aside>

      {/* Order bar — smaller screens */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 p-3 sm:p-4 lg:hidden">
        <button
          type="button"
          onClick={() => setSheetOpen(true)}
          className="pointer-events-auto mx-auto flex h-16 w-full max-w-xl items-center gap-3 rounded-2xl bg-brand px-4 text-left text-white active:bg-brand-hover"
        >
          <span className="flex h-9 min-w-9 items-center justify-center rounded-xl bg-white/20 px-2 text-sm font-bold tabular">
            {totals.itemCount}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-semibold">{totals.itemCount ? 'View order' : 'Order is empty'}</span>
            <span className="block text-xs text-white/75">{totals.itemCount ? 'Tap to review & pay' : 'Tap a drink to start'}</span>
          </span>
          <span className="text-lg font-bold tabular">{formatRM(totals.total)}</span>
          <ChevronUp className="size-5 opacity-80" />
        </button>
      </div>

      <Modal open={sheetOpen} onClose={() => setSheetOpen(false)} hideClose size="md">
        <div className="-mx-5 -mb-5 h-[min(78dvh,640px)] sm:-mx-6">{panel('bg-card')}</div>
      </Modal>

      <DiscountDialog
        key={`d${discountKey}`}
        open={discountOpen}
        onClose={() => setDiscountOpen(false)}
        subtotal={totals.subtotal}
        current={cart.discount}
        onApply={cart.setDiscount}
      />
      <CheckoutDialog key={`c${checkoutKey}`} open={checkoutOpen} onClose={() => setCheckoutOpen(false)} totals={totals} />
    </div>
    {closeDialog}
    </>
  )
}
