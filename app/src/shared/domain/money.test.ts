import { describe, expect, it } from 'vitest'
import * as fc from 'fast-check'
import { allocate, formatMoney, mulDivRound, percentOf, sum, MoneyError } from './money'

describe('mulDivRound', () => {
  it('rounds half away from zero', () => {
    expect(mulDivRound(25, 1000, 10000)).toBe(3) // 2.5 -> 3
    expect(mulDivRound(-25, 1000, 10000)).toBe(-3) // -2.5 -> -3
    expect(mulDivRound(24, 1000, 10000)).toBe(2) // 2.4 -> 2
  })
  it('stays exact above 2^53 in the intermediate product', () => {
    // 999 900 000 000 * 2000 = 1.9998e15 * ... exceeds float precision when multiplied naively by bigger rates
    expect(mulDivRound(9_007_199_254_740, 9_999, 10_000)).toBe(9_006_298_534_815)
  })
  it('refuses division by zero', () => {
    expect(() => mulDivRound(1, 1, 0)).toThrow(MoneyError)
  })
})

describe('percentOf', () => {
  it('computes 20% VAT on 10,05 MAD as 2,01 MAD', () => {
    expect(percentOf(1005, 2000)).toBe(201)
  })
  it('rejects float amounts and out of range rates', () => {
    expect(() => percentOf(10.5, 2000)).toThrow(MoneyError)
    expect(() => percentOf(100, 10001)).toThrow(MoneyError)
    expect(() => percentOf(100, -1)).toThrow(MoneyError)
  })
})

describe('allocate (property based)', () => {
  it('parts always add up to the total and never differ from the exact share by 1 or more', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: -1_000_000_000, max: 1_000_000_000 }),
        fc.array(fc.integer({ min: 0, max: 1_000_000 }), { minLength: 1, maxLength: 50 }),
        (total, weights) => {
          const parts = allocate(total, weights)
          expect(parts).toHaveLength(weights.length)
          expect(sum(parts)).toBe(total)
          const w = weights.reduce((a, b) => a + b, 0)
          if (w > 0) {
            parts.forEach((p, i) => {
              const exact = (total * (weights[i] ?? 0)) / w
              expect(Math.abs(p - exact)).toBeLessThan(1.000001)
            })
          }
        },
      ),
    )
  })
  it('handles all-zero weights deterministically', () => {
    expect(allocate(7, [0, 0])).toEqual([7, 0])
  })
})

describe('formatMoney', () => {
  it('formats minor units for display in fr-MA', () => {
    expect(formatMoney(123450)).toBe('1.234,50 MAD')
    expect(formatMoney(123456789)).toBe('1.234.567,89 MAD')
    expect(formatMoney(5)).toMatch(/^0,05 MAD$/)
    expect(formatMoney(-199)).toMatch(/^-1,99 MAD$/)
  })
  it('never shows float artefacts for any safe amount', () => {
    fc.assert(
      fc.property(fc.integer({ min: -Number.MAX_SAFE_INTEGER, max: Number.MAX_SAFE_INTEGER }), (n) => {
        const cents = formatMoney(n).match(/,(\d+) MAD$/)?.[1]
        expect(cents).toBe(String(Math.abs(n) % 100).padStart(2, '0'))
      }),
    )
  })
})
