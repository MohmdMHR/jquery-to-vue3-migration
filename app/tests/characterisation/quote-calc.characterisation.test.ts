/**
 * Characterisation tests: the legacy jQuery price maths (quote-calc.js, loaded
 * unchanged) next to the new domain (computeQuoteTotals).
 *
 * Part 1 pins what legacy does RIGHT, so the rewrite cannot drift from it.
 * Part 2 pins each planted bug: legacy shows the bug, the new code does not.
 * If someone "fixes" quote-calc.js in place, part 2 fails loudly: fixes belong in app/.
 */
import { describe, expect, it } from 'vitest'
import * as fc from 'fast-check'
import { computeQuoteTotals } from '@/contexts/quoting/domain/totals'
import { formatMoney } from '@/shared/domain/money'
import { legacyToMinor, loadLegacyCalc, toLegacyPrice } from './legacy-loader'

const legacy = loadLegacyCalc()

describe('part 1: behaviour the rewrite must keep', () => {
  it('single 20% line, no discounts: same subtotal, VAT and total', () => {
    const old = legacy.calcQuoteTotals([{ qty: '3', price: '10.50', discount: '0', vat: '20' }], '0')
    const neu = computeQuoteTotals([{ quantity: 3, unitPriceMinor: 1050, discountBps: 0, vatRateBps: 2000 }], 0)
    expect(neu.subtotal).toBe(legacyToMinor(old.subtotal))
    expect(neu.vat).toBe(legacyToMinor(old.vat))
    expect(neu.total).toBe(legacyToMinor(old.total))
  })

  it('property: for any 20%-VAT quote without discounts, new totals equal legacy totals', () => {
    fc.assert(
      fc.property(
        fc.array(fc.record({ quantity: fc.integer({ min: 1, max: 500 }), unitPriceMinor: fc.integer({ min: 0, max: 5_000_000 }) }), { minLength: 1, maxLength: 20 }),
        (lines) => {
          const old = legacy.calcQuoteTotals(lines.map((l) => ({ qty: String(l.quantity), price: toLegacyPrice(l.unitPriceMinor), discount: '0', vat: '20' })), '0')
          const neu = computeQuoteTotals(lines.map((l) => ({ ...l, discountBps: 0, vatRateBps: 2000 })), 0)
          expect(neu.subtotal).toBe(legacyToMinor(old.subtotal))
          expect(neu.vat).toBe(legacyToMinor(old.vat))
          expect(neu.total).toBe(legacyToMinor(old.total))
        },
      ),
      { numRuns: 300 },
    )
  })

  it('a quote discount on a single-rate quote gives the same grand total (only the VAT line differs, see L-004)', () => {
    const old = legacy.calcQuoteTotals([{ qty: '1', price: '100.00', discount: '0', vat: '20' }], '10')
    const neu = computeQuoteTotals([{ quantity: 1, unitPriceMinor: 10000, discountBps: 0, vatRateBps: 2000 }], 1000)
    expect(neu.total).toBe(legacyToMinor(old.total))
  })

  it('money display keeps two decimals and thousand grouping (format changed on purpose: "1.234,50 MAD")', () => {
    expect(legacy.formatMoney('1234.5')).toBe('1 234.50 DH')
    expect(formatMoney(123450)).toBe('1.234,50 MAD')
  })
})

describe('part 2: planted bugs, reproduced in legacy and fixed in the new domain', () => {
  it('L-005: legacy charges 20% on a 7% product; new code groups by the real rate', () => {
    const old = legacy.calcQuoteTotals([{ qty: '1', price: '30.00', discount: '0', vat: '7' }], '0')
    expect(legacyToMinor(old.vat)).toBe(600) // 20% of 30,00
    const neu = computeQuoteTotals([{ quantity: 1, unitPriceMinor: 3000, discountBps: 0, vatRateBps: 700 }], 0)
    expect(neu.vat).toBe(210) // 7%
  })

  it('L-004: legacy VAT line is computed before the quote discount, so it does not match the discounted net', () => {
    const old = legacy.calcQuoteTotals([{ qty: '1', price: '100.00', discount: '0', vat: '20' }], '10')
    const net = legacyToMinor(old.subtotal) // 100,00: the discount is not visible in the net
    expect(legacyToMinor(old.vat)).toBe(2000) // 20% of 100,00, not of 90,00
    expect(legacyToMinor(old.vat)).not.toBe(Math.round((net - 1000) * 0.2))
    const neu = computeQuoteTotals([{ quantity: 1, unitPriceMinor: 10000, discountBps: 0, vatRateBps: 2000 }], 1000)
    expect(neu.vatGroups[0]).toEqual({ rateBps: 2000, taxable: 9000, vat: 1800 })
  })

  it('L-003: legacy rounds exact halves inconsistently (toFixed on floats); new code always rounds half away from zero', () => {
    // two lines that are both exactly x.xx5 before rounding
    expect(legacy.calcLineTotal('1', '0.01', '50')).toBe('0.01') // 0.005 rounded up
    expect(legacy.calcLineTotal('1', '2.01', '50')).toBe('1.00') // 1.005 rounded DOWN
    const a = computeQuoteTotals([{ quantity: 1, unitPriceMinor: 1, discountBps: 5000, vatRateBps: 0 }], 0)
    const b = computeQuoteTotals([{ quantity: 1, unitPriceMinor: 201, discountBps: 5000, vatRateBps: 0 }], 0)
    // the rule is applied to the discount (1 -> 0.5 -> 1 off; 201 -> 100.5 -> 101 off): same direction both times
    expect(a.lines[0]?.lineDiscount).toBe(1)
    expect(b.lines[0]?.lineDiscount).toBe(101)
  })

  it('L-006: legacy accepts a negative quantity and produces a negative line; new code refuses it', () => {
    expect(legacy.calcLineTotal('-2', '10.00', '0')).toBe('-20.00')
    expect(legacy.calcLineTotal('1.5', '10.00', '0')).toBe('15.00')
    expect(() => computeQuoteTotals([{ quantity: -2, unitPriceMinor: 1000, discountBps: 0, vatRateBps: 2000 }], 0)).toThrow()
    expect(() => computeQuoteTotals([{ quantity: 1.5, unitPriceMinor: 1000, discountBps: 0, vatRateBps: 2000 }], 0)).toThrow()
  })

  it('L-007: legacy lets a 150% discount make a negative line; new code caps discounts at 100%', () => {
    expect(legacy.calcLineTotal('1', '10.00', '150')).toBe('-5.00')
    expect(() => computeQuoteTotals([{ quantity: 1, unitPriceMinor: 1000, discountBps: 15000, vatRateBps: 2000 }], 0)).toThrow()
  })

  it('L-057 (found while writing these tests): legacy parseMoney reads "1.234,50" as 1.234', () => {
    expect(legacy.parseMoney('1 234,50')).toBe(1234.5)
    expect(legacy.parseMoney('1.234,50')).toBe(1.234) // fr-MA grouping silently becomes a decimal point
    // new code never parses display strings: amounts travel as integer minor units end to end
  })

  it('L-002: float maths in legacy drifts on large carts; the integer domain stays exact', () => {
    const lines = Array.from({ length: 200 }, () => ({ qty: '9999', price: '0.07', discount: '0', vat: '20' }))
    const old = legacy.calcQuoteTotals(lines, '0')
    const neu = computeQuoteTotals(Array.from({ length: 200 }, () => ({ quantity: 9999, unitPriceMinor: 7, discountBps: 0, vatRateBps: 2000 })), 0)
    expect(neu.subtotal).toBe(200 * 9999 * 7)
    // legacy happens to land on the right cent here thanks to toFixed masking the drift:
    expect(legacyToMinor(old.subtotal)).toBe(neu.subtotal)
    // but its raw float sum is not exact, which is why every step needs toFixed (and L-003 follows)
    let raw = 0
    for (const l of lines) raw += Number(l.qty) * Number(l.price)
    expect(raw).not.toBe(139986)
  })
})
