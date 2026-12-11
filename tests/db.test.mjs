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
  await admin.from('products').update({ track_stock: false, stock: 0 }).not('id', 'is', null)
  ownerId = await makeUser('owner@test.local', 'Test Owner')
  cashierId = await makeUser('cashier@test.local', 'Test Cashier')
  await owner.auth.signInWithPassword({ email: 'owner@test.local', password: 'test-password-123' })
  await cashier.auth.signInWithPassword({ email: 'cashier@test.local', password: 'test-password-123' })
  const { data } = await owner.from('products').select('*').order('name')
  product = data.find((p) => p.name === 'Peach Sparkle')
  stockProduct = data.find((p) => p.name === 'Choco Berry')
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
