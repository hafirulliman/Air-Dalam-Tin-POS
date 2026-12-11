/**
 * Database tests — run against a LOCAL Supabase only (`npx supabase start`).
 *
 *   npm run test:db
 *
 * Creates an owner and a cashier, then checks security rules, the sale
 * function, stock, idempotency, sample data separation and Realtime.
 * Never point this at your production project: it deletes users and sales.
 */
import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { execSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'

const status = JSON.parse(execSync('npx supabase status -o json', { stdio: ['ignore', 'pipe', 'ignore'] }).toString())
const URL = status.API_URL
if (!/127\.0\.0\.1|localhost/.test(URL)) throw new Error('Refusing to run against a non-local database')
const ANON = status.ANON_KEY
const admin = createClient(URL, status.SERVICE_ROLE_KEY, { auth: { persistSession: false } })

const client = () => createClient(URL, ANON, { auth: { persistSession: false } })
const owner = client()
const cashier = client()
const anon = client()
let ownerId, cashierId, product, stockProduct

async function makeUser(email, name) {
  const { data, error } = await admin.auth.admin.createUser({
    email, password: 'test-password-123', email_confirm: true, user_metadata: { full_name: name },
  })
  if (error) throw error
  return data.user.id
}

before(async () => {
  // Start clean: remove test users and sales (local database only)
  const { data: list } = await admin.auth.admin.listUsers()
  for (const u of list.users) await admin.auth.admin.deleteUser(u.id)
  await admin.from('transactions').delete().not('id', 'is', null)
  await admin.from('shifts').delete().not('id', 'is', null)
  await admin.from('products').update({ track_stock: false, stock: 0 }).not('id', 'is', null)
  ownerId = await makeUser('owner@test.local', 'Test Owner')
  cashierId = await makeUser('cashier@test.local', 'Test Cashier')
  await owner.auth.signInWithPassword({ email: 'owner@test.local', password: 'test-password-123' })
  await cashier.auth.signInWithPassword({ email: 'cashier@test.local', password: 'test-password-123' })
  const { data } = await owner.from('products').select('*').order('name')
  product = data.find((p) => p.name === 'Peach Sparkle')
  stockProduct = data.find((p) => p.name === 'Choco Berry')
  // Selling needs an open shift (one for real sales, one for training)
  for (const sample of [false, true]) {
    const { error } = await cashier.rpc('open_shift', { p_opening_cash: 10000, p_is_sample: sample })
    if (error) throw error
  }
})

after(async () => {
  await Promise.all([owner, cashier].map((c) => c.removeAllChannels()))
})

test('first account is owner, second is cashier', async () => {
  const { data } = await admin.from('profiles').select('id, role').order('created_at')
  assert.equal(data.find((p) => p.id === ownerId).role, 'owner')
  assert.equal(data.find((p) => p.id === cashierId).role, 'cashier')
})

test('signed-out visitors cannot read anything', async () => {
  const { data } = await anon.from('products').select('id')
  assert.equal(data.length, 0)
  const { error } = await anon.rpc('complete_sale', { p_client_ref: randomUUID(), p_items: [], p_payment_method: 'cash' })
  assert.ok(error)
})

test('cashier can read the menu but cannot change it', async () => {
  const { data } = await cashier.from('products').select('id')
  assert.ok(data.length >= 10)
  const { error } = await cashier.from('products').update({ price: 1 }).eq('id', product.id).select()
  const { data: after } = await owner.from('products').select('price').eq('id', product.id).single()
  assert.equal(after.price, product.price, `price must not change (${error?.message ?? 'no rows updated'})`)
  const ins = await cashier.from('categories').insert({ name: 'Hack' })
  assert.ok(ins.error)
})

test('cashier cannot insert transactions directly', async () => {
  const { error } = await cashier.from('transactions').insert({
    receipt_no: 'X', client_ref: randomUUID(), subtotal: 1, total: 1, payment_method: 'cash',
  })
  assert.ok(error)
})

test('sale is priced by the database, and is idempotent', async () => {
  const ref = randomUUID()
  const args = {
    p_client_ref: ref,
    p_items: [{ product_id: product.id, quantity: 2, price: 1 /* ignored */ }],
    p_payment_method: 'cash', p_cash_received: 5000, p_discount_type: 'percent', p_discount_value: 10,
  }
  const first = await cashier.rpc('complete_sale', args)
  assert.ifError(first.error)
  const second = await cashier.rpc('complete_sale', args)
  assert.equal(second.data, first.data, 'same client_ref returns the same sale')
  const { data: tx } = await cashier.from('transactions').select('*, transaction_items(*)').eq('id', first.data).single()
  assert.equal(tx.subtotal, product.price * 2)
  assert.equal(tx.discount, Math.round(product.price * 2 * 0.1))
  assert.equal(tx.total, tx.subtotal - tx.discount)
  assert.equal(tx.change_due, 5000 - tx.total)
  assert.equal(tx.transaction_items.length, 1)
  assert.equal(tx.cashier_name, 'Test Cashier')
  assert.equal(tx.is_sample, false)
  const { count } = await admin.from('transactions').select('*', { count: 'exact', head: true }).eq('client_ref', ref)
  assert.equal(count, 1)
})

test('cash below total and empty orders are rejected', async () => {
  const low = await cashier.rpc('complete_sale', {
    p_client_ref: randomUUID(), p_items: [{ product_id: product.id, quantity: 1 }], p_payment_method: 'cash', p_cash_received: 1,
  })
  assert.match(low.error.message, /less than the total/)
  const empty = await cashier.rpc('complete_sale', { p_client_ref: randomUUID(), p_items: [], p_payment_method: 'qr' })
  assert.match(empty.error.message, /empty/)
})

test('real sales deduct stock; training sales do not; low stock is enforced', async () => {
  await owner.rpc('adjust_stock', { p_product_id: stockProduct.id, p_type: 'adjustment', p_amount: 3, p_note: 'test count' })
  const sale = await cashier.rpc('complete_sale', {
    p_client_ref: randomUUID(), p_items: [{ product_id: stockProduct.id, quantity: 2 }], p_payment_method: 'qr',
  })
  assert.ifError(sale.error)
  let { data: p } = await owner.from('products').select('stock').eq('id', stockProduct.id).single()
  assert.equal(p.stock, 1)
  const training = await cashier.rpc('complete_sale', {
    p_client_ref: randomUUID(), p_items: [{ product_id: stockProduct.id, quantity: 5 }], p_payment_method: 'card', p_is_sample: true,
  })
  assert.ifError(training.error)
  ;({ data: p } = await owner.from('products').select('stock').eq('id', stockProduct.id).single())
  assert.equal(p.stock, 1, 'training sale leaves stock alone')
  const tooMany = await cashier.rpc('complete_sale', {
    p_client_ref: randomUUID(), p_items: [{ product_id: stockProduct.id, quantity: 2 }], p_payment_method: 'qr',
  })
  assert.match(tooMany.error.message, /Only 1/)
  // Voiding the real sale returns its stock
  const v = await owner.rpc('void_sale', { p_transaction_id: sale.data })
  assert.ifError(v.error)
  ;({ data: p } = await owner.from('products').select('stock').eq('id', stockProduct.id).single())
  assert.equal(p.stock, 3)
})

test('cashier sees only today; owner sees all', async () => {
  const old = new Date(Date.now() - 3 * 86400000).toISOString()
  await admin.from('transactions').insert({
    receipt_no: 'OLD-1', client_ref: randomUUID(), created_at: old, subtotal: 100, total: 100, payment_method: 'cash',
  })
  const { data: c } = await cashier.from('transactions').select('receipt_no')
  assert.ok(!c.some((t) => t.receipt_no === 'OLD-1'))
  const { data: o } = await owner.from('transactions').select('receipt_no')
  assert.ok(o.some((t) => t.receipt_no === 'OLD-1'))
})

test('owner-only functions are refused for the cashier', async () => {
  for (const [fn, args] of [
    ['generate_sample_sales', { p_days: 1 }],
    ['delete_sample_data', {}],
    ['adjust_stock', { p_product_id: product.id, p_type: 'restock', p_amount: 5 }],
  ]) {
    const { error } = await cashier.rpc(fn, args)
    assert.ok(error, `${fn} must fail for cashier`)
  }
  const { error } = await cashier.from('profiles').update({ role: 'owner' }).eq('id', cashierId).select()
  const { data } = await admin.from('profiles').select('role').eq('id', cashierId).single()
  assert.equal(data.role, 'cashier', error?.message)
})

test('the last owner cannot be demoted', async () => {
  const { error } = await owner.from('profiles').update({ role: 'cashier' }).eq('id', ownerId)
  assert.match(error.message, /at least one active owner/)
})

test('sample data can be generated and deleted without touching real sales', async () => {
  const real = async () => (await admin.from('transactions').select('*', { count: 'exact', head: true }).eq('is_sample', false)).count
  const before = await real()
  const gen = await owner.rpc('generate_sample_sales', { p_days: 3 })
  assert.ifError(gen.error)
  assert.ok(gen.data > 0)
  const del = await owner.rpc('delete_sample_data')
  assert.ifError(del.error)
  assert.ok(del.data >= gen.data)
  assert.equal(await real(), before)
  const { count } = await admin.from('transactions').select('*', { count: 'exact', head: true }).eq('is_sample', true)
  assert.equal(count, 0)
  // Training shifts go too; open a new one for the next tests
  const { count: shifts } = await admin.from('shifts').select('*', { count: 'exact', head: true }).eq('is_sample', true)
  assert.equal(shifts, 0)
  assert.ifError((await cashier.rpc('open_shift', { p_opening_cash: 0, p_is_sample: true })).error)
})

test('owner receives a Realtime event when the cashier completes a sale', async () => {
  // Realtime restarts after `db reset`, so allow a few attempts to join
  for (let attempt = 1; attempt <= 6; attempt++) {
    const channel = owner.channel(`test-tx-${attempt}`)
    const ref = randomUUID()
    const result = await new Promise((resolve) => {
      const timer = setTimeout(() => resolve(null), 10000)
      channel
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'transactions' }, (payload) => {
          if (payload.new.client_ref !== ref) return
          clearTimeout(timer)
          resolve(payload.new)
        })
        // Sell only after the server confirms it is listening to the database
        .on('system', {}, async (msg) => {
          if (msg.extension !== 'postgres_changes' || msg.status !== 'ok') return
          await cashier.rpc('complete_sale', {
            p_client_ref: ref, p_items: [{ product_id: product.id, quantity: 1 }], p_payment_method: 'qr',
          })
        })
        .subscribe()
    })
    await owner.removeChannel(channel)
    if (result) {
      assert.equal(result.total, product.price)
      return
    }
  }
  assert.fail('no realtime event received')
})

test('sample sales do not use up real receipt numbers', async () => {
  const sale = async (isSample) => {
    const { data: id, error } = await cashier.rpc('complete_sale', {
      p_client_ref: randomUUID(), p_items: [{ product_id: product.id, quantity: 1 }], p_payment_method: 'qr', p_is_sample: isSample,
    })
    assert.ifError(error)
    const { data } = await admin.from('transactions').select('receipt_no').eq('id', id).single()
    return data.receipt_no
  }
  const num = (r) => Number(r.split('-').pop())
  const a = await sale(false)
  const t = await sale(true)
  const gen = await owner.rpc('generate_sample_sales', { p_days: 2 })
  assert.ifError(gen.error)
  const b = await sale(false)
  assert.match(t, /^TEST-/)
  assert.equal(num(b), num(a) + 1, `real receipts must be consecutive (${a} → ${b})`)
})

test('menu: 27 drinks for sale in 6 categories, old drinks archived not deleted', async () => {
  const { data: products } = await admin.from('products').select('name, price, archived, active, categories(name)')
  const onSale = products.filter((p) => !p.archived && p.active)
  assert.equal(onSale.length, 27)
  const cats = new Set(onSale.map((p) => p.categories.name))
  assert.deepEqual([...cats].sort(), ['Cloud', 'Milky', 'Sparkle', 'Tea', 'Yakult', 'Yogurt'])
  assert.equal(onSale.find((p) => p.name === 'Choco Berry').price, 1200)
  assert.equal(onSale.find((p) => p.name === 'Rootbeer Cloud').categories.name, 'Cloud')
  assert.ok(products.some((p) => p.name === 'Coconut' && p.archived), 'old drink kept but archived')
})

test('shifts: only one open at a time, and nobody writes shifts directly', async () => {
  const again = await owner.rpc('open_shift', { p_opening_cash: 5000 })
  assert.match(again.error.message, /already open/)
  const bad = await cashier.rpc('open_shift', { p_opening_cash: -1, p_is_sample: true })
  assert.match(bad.error.message, /opening cash/)
  const ins = await cashier.from('shifts').insert({ shift_no: 99, opening_cash: 0 })
  assert.ok(ins.error)
  const { data: open } = await cashier.from('shifts').select('*').eq('status', 'open').eq('is_sample', false).single()
  await cashier.from('shifts').update({ opening_cash: 1 }).eq('id', open.id)
  const { data: still } = await admin.from('shifts').select('opening_cash').eq('id', open.id).single()
  assert.equal(still.opening_cash, 10000)
  const a = await anon.rpc('open_shift', { p_opening_cash: 0 })
  assert.ok(a.error)
})

test('close shift: report is calculated from the saved sales; selling needs a new shift', async () => {
  const { data: shift } = await cashier.from('shifts').select('*').eq('status', 'open').eq('is_sample', false).single()
  // One more cash sale with a discount, so every total is exercised
  const cashSale = await cashier.rpc('complete_sale', {
    p_client_ref: randomUUID(), p_items: [{ product_id: product.id, quantity: 3 }], p_payment_method: 'cash',
    p_cash_received: 10000, p_discount_type: 'amount', p_discount_value: 100,
  })
  assert.ifError(cashSale.error)

  // Cash management: pay in RM5, pay out RM3 (e.g. ice), saved once even if sent twice
  const payIn = { p_client_ref: randomUUID(), p_type: 'pay_in', p_amount: 500, p_comment: 'Small change' }
  assert.ifError((await cashier.rpc('add_cash_movement', payIn)).error)
  assert.ifError((await cashier.rpc('add_cash_movement', payIn)).error)
  const payOut = await cashier.rpc('add_cash_movement', { p_client_ref: randomUUID(), p_type: 'pay_out', p_amount: 300, p_comment: 'Ice' })
  assert.ifError(payOut.error)
  const tooMuch = await cashier.rpc('add_cash_movement', { p_client_ref: randomUUID(), p_type: 'pay_out', p_amount: 9_000_000 })
  assert.match(tooMuch.error.message, /more than the cash/)
  const direct = await cashier.from('cash_movements').insert({ shift_id: shift.id, client_ref: randomUUID(), type: 'pay_in', amount: 1 })
  assert.ok(direct.error, 'no direct inserts')

  const { data: txs } = await admin.from('transactions').select('*, transaction_items(*)').eq('shift_id', shift.id)
  const done = txs.filter((t) => t.status === 'completed')
  const sum = (list, f) => list.reduce((s, t) => s + f(t), 0)
  const cashTotal = sum(done.filter((t) => t.payment_method === 'cash'), (t) => t.total)

  const close = await cashier.rpc('close_shift', { p_shift_id: shift.id, p_counted_cash: 10000 + cashTotal - 50, p_note: 'short 50 sen' })
  assert.ifError(close.error)
  const r = close.data
  assert.equal(r.shift.status, 'closed')
  assert.equal(r.shift.closed_by_name, 'Test Cashier')
  assert.equal(r.sales.orders, done.length)
  assert.equal(r.sales.net, sum(done, (t) => t.total))
  assert.equal(r.sales.gross, sum(done, (t) => t.subtotal))
  assert.equal(r.sales.discount, sum(done, (t) => t.discount))
  assert.equal(r.sales.voided_orders, txs.length - done.length)
  assert.equal(r.sales.items_sold, sum(done, (t) => sum(t.transaction_items, (i) => i.quantity)))
  assert.equal(sum(r.payments, (p) => p.total), r.sales.net)
  assert.equal(r.cash.opening, 10000)
  assert.equal(r.cash.cash_sales, cashTotal)
  assert.equal(r.cash.pay_in, 500)
  assert.equal(r.cash.pay_out, 300)
  assert.equal(r.movements.length, 2)
  assert.equal(r.movements[1].comment, 'Ice')
  assert.equal(r.cash.expected, 10000 + cashTotal + 500 - 300)
  assert.equal(r.cash.difference, -250)
  assert.ok(!txs.some((t) => t.is_sample), 'training sales are never in a real shift')

  // Closing twice returns the same report
  const twice = await cashier.rpc('close_shift', { p_shift_id: shift.id, p_counted_cash: 1 })
  assert.equal(twice.data.cash.counted, r.cash.counted)

  // With no open shift, online sales are refused…
  const refused = await cashier.rpc('complete_sale', {
    p_client_ref: randomUUID(), p_items: [{ product_id: product.id, quantity: 1 }], p_payment_method: 'qr',
  })
  assert.match(refused.error.message, /No shift is open/)

  // …but a sale made offline during the shift still lands in that shift
  const opened = new Date(r.shift.opened_at).getTime()
  const during = new Date((opened + new Date(r.shift.closed_at).getTime()) / 2).toISOString()
  const late = await cashier.rpc('complete_sale', {
    p_client_ref: randomUUID(), p_items: [{ product_id: product.id, quantity: 1 }], p_payment_method: 'qr',
    p_offline: true, p_created_at: during,
  })
  assert.ifError(late.error)
  const { data: lateTx } = await admin.from('transactions').select('shift_id').eq('id', late.data).single()
  assert.equal(lateTx.shift_id, shift.id)
  const after = await owner.rpc('shift_summary', { p_shift_id: shift.id })
  assert.equal(after.data.sales.late_uploads, 1)
  assert.equal(after.data.sales.orders, r.sales.orders + 1)

  const next = await cashier.rpc('open_shift', { p_opening_cash: 5000 })
  assert.ifError(next.error)
  const { data: s2 } = await admin.from('shifts').select('shift_no').eq('id', next.data).single()
  assert.equal(s2.shift_no, shift.shift_no + 1)
})

test('refunds: owner picks drinks, amount comes from the sale, never refunded twice', async () => {
  const stockBefore = (await admin.from('products').select('stock').eq('id', stockProduct.id).single()).data.stock
  const sale = await cashier.rpc('complete_sale', {
    p_client_ref: randomUUID(),
    p_items: [{ product_id: product.id, quantity: 2 }, { product_id: stockProduct.id, quantity: 1 }],
    p_payment_method: 'cash', p_cash_received: 10000, p_discount_type: 'percent', p_discount_value: 10,
  })
  assert.ifError(sale.error)
  const { data: tx } = await admin.from('transactions').select('*, transaction_items(*)').eq('id', sale.data).single()
  const a = tx.transaction_items.find((i) => i.product_id === product.id)
  const b = tx.transaction_items.find((i) => i.product_id === stockProduct.id)
  const shiftId = tx.shift_id
  const expectedBefore = (await owner.rpc('shift_summary', { p_shift_id: shiftId })).data.cash.expected

  // A cashier can refund today's sale: one of the two drinks by QR (amount includes the 10% discount)
  const first = { p_client_ref: randomUUID(), p_transaction_id: tx.id, p_items: [{ item_id: a.id, quantity: 1 }], p_method: 'qr', p_reason: 'Spilled' }
  const r1 = await cashier.rpc('refund_sale', first)
  assert.ifError(r1.error)
  assert.equal((await cashier.rpc('refund_sale', first)).data, r1.data, 'same client_ref → same refund')
  const { data: rf1 } = await admin.from('refunds').select('*').eq('id', r1.data).single()
  assert.equal(rf1.created_by_name, 'Test Cashier')
  assert.equal(rf1.amount, Math.round((a.unit_price * tx.total) / tx.subtotal))
  assert.match(rf1.refund_no, /^RF-\d{6}$/)
  assert.equal(rf1.shift_id, shiftId)

  // Cannot refund more than was bought, cannot void after a refund
  const tooMany = await owner.rpc('refund_sale', {
    p_client_ref: randomUUID(), p_transaction_id: tx.id, p_items: [{ item_id: a.id, quantity: 2 }], p_method: 'cash',
  })
  assert.match(tooMany.error.message, /Only 1/)
  const v = await owner.rpc('void_sale', { p_transaction_id: tx.id })
  assert.match(v.error.message, /already refunded/)

  // Refund everything left in cash: total refunded equals what was paid, stock comes back
  const r2 = await owner.rpc('refund_sale', {
    p_client_ref: randomUUID(), p_transaction_id: tx.id,
    p_items: [{ item_id: a.id, quantity: 1 }, { item_id: b.id, quantity: 1 }], p_method: 'cash',
  })
  assert.ifError(r2.error)
  const { data: after } = await admin.from('transactions').select('refunded_total, transaction_items(refunded_qty, quantity)').eq('id', tx.id).single()
  assert.equal(after.refunded_total, tx.total)
  assert.ok(after.transaction_items.every((i) => i.refunded_qty === i.quantity))
  const { data: rf2 } = await admin.from('refunds').select('amount').eq('id', r2.data).single()
  assert.equal(rf1.amount + rf2.amount, tx.total)
  const stockAfter = (await admin.from('products').select('stock').eq('id', stockProduct.id).single()).data.stock
  assert.equal(stockAfter, stockBefore, 'refunded drink is back in stock')
  const none = await owner.rpc('refund_sale', {
    p_client_ref: randomUUID(), p_transaction_id: tx.id, p_items: [{ item_id: b.id, quantity: 1 }], p_method: 'qr',
  })
  assert.match(none.error.message, /Only 0/)

  // Shift report: refunds counted, cash refunds lower the expected cash
  const s = (await owner.rpc('shift_summary', { p_shift_id: shiftId })).data
  assert.equal(s.refunds.count, 2)
  assert.equal(s.refunds.total, tx.total)
  assert.equal(s.refunds.cash, rf2.amount)
  assert.equal(s.refunds.qr, rf1.amount)
  assert.equal(s.cash.cash_refunds, rf2.amount)
  assert.equal(s.cash.expected, expectedBefore - rf2.amount)
  assert.equal(s.refunds.list[0].reason, 'Spilled')
})

test('refund lines add up exactly to the refund amount', async () => {
  const { data } = await admin.from('refunds').select('amount, refund_items(amount)')
  assert.ok(data.length >= 2)
  for (const r of data) assert.equal(r.refund_items.reduce((s, i) => s + i.amount, 0), r.amount)
})

test('cashier cannot refund an older sale; the owner can', async () => {
  const sale = await cashier.rpc('complete_sale', {
    p_client_ref: randomUUID(), p_items: [{ product_id: product.id, quantity: 1 }], p_payment_method: 'qr',
  })
  assert.ifError(sale.error)
  // Pretend the sale was made 3 days ago
  await admin.from('transactions').update({ created_at: new Date(Date.now() - 3 * 86400000).toISOString() }).eq('id', sale.data)
  const { data: item } = await admin.from('transaction_items').select('id').eq('transaction_id', sale.data).single()
  const args = () => ({ p_client_ref: randomUUID(), p_transaction_id: sale.data, p_items: [{ item_id: item.id, quantity: 1 }], p_method: 'qr' })
  const byCashier = await cashier.rpc('refund_sale', args())
  assert.match(byCashier.error.message, /only today/)
  const byOwner = await owner.rpc('refund_sale', args())
  assert.ifError(byOwner.error)
})
