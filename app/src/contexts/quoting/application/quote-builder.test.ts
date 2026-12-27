import { describe, expect, it, vi } from 'vitest'
import { createQuoteBuilder } from './quote-builder'
import { createInMemoryQuoteGateway } from '../infrastructure/in-memory-quote-gateway'
import { ApiFailure } from '@/shared/api/http'
import { customers, products } from '../../../../tests/fixtures/catalogue'

function setup(opts: Parameters<typeof createInMemoryQuoteGateway>[0] = {}) {
  let k = 0
  const gateway = createInMemoryQuoteGateway({ customers, products, ...opts })
  const builder = createQuoteBuilder(gateway, { newKey: () => `key-${++k}` })
  return { gateway, builder }
}

describe('quote builder', () => {
  it('computes totals from the catalogue, not from user-typed prices', async () => {
    const { builder } = setup()
    await builder.loadProducts()
    builder.addLine(10)
    builder.updateLine(builder.lines.value[0]!.uid, { quantity: 2 })
    builder.addLine(12)
    const t = builder.totals.value
    expect(t.ok && t.value.subtotal).toBe(901005)
    expect(t.ok && t.value.vat).toBe(180000)
  })

  it('drops out-of-order customer search responses (legacy race fixed)', async () => {
    // first query is slow, second is fast: legacy showed the slow (stale) result last
    const { builder } = setup({ latency: (op, q) => (op === 'searchCustomers' && q === 's' ? 50 : 5) })
    const slow = builder.searchCustomers('s')
    const fast = builder.searchCustomers('nora')
    await Promise.all([slow, fast])
    expect(builder.customerOptions.value.map((c) => c.name)).toEqual(['Nora El Fassi'])
    expect(builder.customerLoading.value).toBe(false)
    expect(builder.customerError.value).toBeNull()
  })

  it('blocks double submit: two clicks create one quote', async () => {
    const { builder, gateway } = setup({ latency: 10 })
    await builder.loadProducts()
    builder.selectCustomer(customers[0]!)
    builder.addLine(10)
    const [a, b] = await Promise.all([builder.save(), builder.save()])
    expect(gateway.created).toHaveLength(1)
    expect(a?.reference).toBeDefined()
    expect(b).toBeNull()
  })

  it('retries after a network failure with the same idempotency key (no duplicate)', async () => {
    const { builder, gateway } = setup()
    await builder.loadProducts()
    builder.selectCustomer(customers[0]!)
    builder.addLine(10)
    const keyBefore = builder.currentKey()
    gateway.options.failNext = { op: 'createQuote', error: new ApiFailure({ kind: 'timeout' }) }
    expect(await builder.save()).toBeNull()
    expect(builder.saveError.value).toMatch(/taking too long/)
    expect(builder.currentKey()).toBe(keyBefore)
    const q = await builder.save()
    expect(q).not.toBeNull()
    expect(gateway.created).toHaveLength(1)
    // the key only changes on an edit: saving the unchanged form again replays the same quote (R1-11)
    expect(builder.currentKey()).toBe(keyBefore)
  })

  it('an edit after a failure uses a new key (different payload)', async () => {
    const { builder } = setup()
    await builder.loadProducts()
    builder.selectCustomer(customers[0]!)
    builder.addLine(10)
    const k = builder.currentKey()
    builder.updateLine(builder.lines.value[0]!.uid, { quantity: 3 })
    expect(builder.currentKey()).not.toBe(k)
  })

  it('refuses to save with problems and explains them', async () => {
    const { builder, gateway } = setup()
    await builder.loadProducts()
    builder.addLine()
    expect(await builder.save()).toBeNull()
    expect(builder.saveError.value).toContain('Choose a customer.')
    expect(builder.saveError.value).toContain('Every line needs a product.')
    expect(gateway.created).toHaveLength(0)
  })

  it('reports invalid quantities through totals instead of computing garbage', async () => {
    const { builder } = setup()
    await builder.loadProducts()
    builder.addLine(10)
    builder.updateLine(builder.lines.value[0]!.uid, { quantity: -2 })
    expect(builder.totals.value.ok).toBe(false)
    expect(builder.canSave.value).toBe(false)
  })

  it('caps the number of lines', () => {
    const { builder } = setup()
    for (let i = 0; i < 200; i++) builder.addLine(10)
    expect(builder.addLine(10)).toBe(false)
    expect(builder.lines.value).toHaveLength(200)
  })

  it('maps server field errors', async () => {
    const { builder, gateway } = setup()
    await builder.loadProducts()
    builder.selectCustomer({ id: 999, name: 'Ghost', company: 'None' })
    builder.addLine(10)
    expect(await builder.save()).toBeNull()
    expect(builder.fieldErrors.value.customer_id).toEqual(['Unknown customer'])
    expect(gateway.created).toHaveLength(0)
  })

  it('tells legacy code a quote was saved through the bridge', async () => {
    const { builder } = setup()
    const seen = vi.fn()
    window.addEventListener('bridge:quote:saved', (e) => seen((e as CustomEvent).detail))
    await builder.loadProducts()
    builder.selectCustomer(customers[1]!)
    builder.addLine(11)
    await builder.save()
    expect(seen).toHaveBeenCalledWith(expect.objectContaining({ reference: expect.stringMatching(/^Q-2026-/) }))
  })
})
