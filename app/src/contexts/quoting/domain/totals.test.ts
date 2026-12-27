import { describe, expect, it } from 'vitest'
import * as fc from 'fast-check'
import fixtures from '@contracts/fixtures/quote-totals.json'
import { computeQuoteTotals, LIMITS, VAT_RATES_BPS, type QuoteLineInput } from './totals'
import { MoneyError } from '@/shared/domain/money'

describe('computeQuoteTotals: shared contract fixtures (same file runs in PHPUnit)', () => {
  it.each(fixtures.valid.map((c) => [c.name, c] as const))('%s', (_name, c) => {
    const t = computeQuoteTotals(c.lines, c.quoteDiscountBps)
    expect({ subtotal: t.subtotal, quoteDiscount: t.quoteDiscount, vat: t.vat, total: t.total, vatGroups: t.vatGroups }).toEqual({
      subtotal: c.expected.subtotal,
      quoteDiscount: c.expected.quoteDiscount,
      vat: c.expected.vat,
      total: c.expected.total,
      vatGroups: c.expected.vatGroups,
    })
  })
  it.each(fixtures.invalid.map((c) => [c.name, c] as const))('rejects: %s', (_name, c) => {
    expect(() => computeQuoteTotals(c.lines, c.quoteDiscountBps)).toThrow(MoneyError)
  })
  it('rejects more than the maximum number of lines', () => {
    const line = { quantity: 1, unitPriceMinor: 1, discountBps: 0, vatRateBps: 2000 }
    expect(() => computeQuoteTotals(Array.from({ length: LIMITS.maxLines + 1 }, () => line), 0)).toThrow(MoneyError)
  })
})

const lineArb: fc.Arbitrary<QuoteLineInput> = fc.record({
  quantity: fc.integer({ min: LIMITS.minQuantity, max: LIMITS.maxQuantity }),
  unitPriceMinor: fc.integer({ min: 0, max: LIMITS.maxUnitPriceMinor }),
  discountBps: fc.integer({ min: 0, max: 10_000 }),
  vatRateBps: fc.constantFrom(...VAT_RATES_BPS),
})

describe('computeQuoteTotals: invariants (property based)', () => {
  const linesArb = fc.array(lineArb, { maxLength: 30 })
  const discArb = fc.integer({ min: 0, max: 10_000 })

  it('every amount is a safe integer and total = subtotal - discount + vat', () => {
    fc.assert(
      fc.property(linesArb, discArb, (lines, d) => {
        const t = computeQuoteTotals(lines, d)
        for (const v of [t.subtotal, t.quoteDiscount, t.vat, t.total]) expect(Number.isSafeInteger(v)).toBe(true)
        expect(t.total).toBe(t.subtotal - t.quoteDiscount + t.vat)
      }),
    )
  })
  it('discount shares add up exactly to the quote discount and no line goes negative', () => {
    fc.assert(
      fc.property(linesArb, discArb, (lines, d) => {
        const t = computeQuoteTotals(lines, d)
        expect(t.lines.reduce((a, l) => a + l.quoteDiscountShare, 0)).toBe(t.quoteDiscount)
        for (const l of t.lines) expect(l.taxable).toBeGreaterThanOrEqual(0)
      }),
    )
  })
  it('totals never go below zero and never exceed the undiscounted gross', () => {
    fc.assert(
      fc.property(linesArb, discArb, (lines, d) => {
        const t = computeQuoteTotals(lines, d)
        const gross = lines.reduce((a, l) => a + l.quantity * l.unitPriceMinor, 0)
        expect(t.total).toBeGreaterThanOrEqual(0)
        expect(t.total).toBeLessThanOrEqual(Math.round(gross * 1.2) + lines.length)
      }),
    )
  })
  it('line order does not change the totals except for tie-breaking of 1 centime per group', () => {
    fc.assert(
      fc.property(linesArb, discArb, (lines, d) => {
        const a = computeQuoteTotals(lines, d)
        const b = computeQuoteTotals([...lines].reverse(), d)
        expect(b.subtotal).toBe(a.subtotal)
        expect(b.quoteDiscount).toBe(a.quoteDiscount)
        expect(Math.abs(b.total - a.total)).toBeLessThanOrEqual(VAT_RATES_BPS.length)
      }),
    )
  })
  it('is deterministic', () => {
    fc.assert(
      fc.property(linesArb, discArb, (lines, d) => {
        expect(computeQuoteTotals(lines, d)).toEqual(computeQuoteTotals(lines, d))
      }),
    )
  })
})
