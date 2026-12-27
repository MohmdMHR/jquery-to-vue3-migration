import { describe, expect, it } from 'vitest'
import * as fc from 'fast-check'
import { formatMinor, formatMoney, parseMoneyInput, GROUP_SEPARATOR as S } from './money-format'

describe('formatMinor', () => {
  it.each([
    [0, '0,00'],
    [5, '0,05'],
    [123450, '1.234,50'],
    [100000000, `1${S}000${S}000,00`],
    [-123450, `-1${S}234,50`],
  ])('formats %i as %s', (minor, expected) => {
    expect(formatMinor(minor)).toBe(expected)
  })

  it('appends the currency', () => {
    expect(formatMoney(99)).toBe('0,99 MAD')
    expect(formatMoney(123450)).toBe('1.234,50 MAD')
  })

  it('refuses non-integers instead of rounding silently', () => {
    expect(() => formatMinor(1.5)).toThrow(RangeError)
  })
})

describe('parseMoneyInput', () => {
  it.each([
    ['1234', 123400],
    ['1234.5', 123450],
    ['1234,50', 123450],
    ['1 234,50', 123450],
    ['1\u00A0234,50', 123450],
    ['1\u202F234,50', 123450],
    ['1234,5', 123450],
    ['1.234.567,89', 123456789],
    ['1,234.50', 123450],
    ['1.234,50', 123450],
    ['1.234', 123400],
    ['1 234 567', 123456700],
    ['0,05', 5],
    ['.5', 50],
    ['12,30 MAD', 1230],
    ['1.15', 115], // parseFloat('1.15') * 100 = 114.999...
    ['0.29', 29], // parseFloat('0.29') * 100 = 28.999...
  ])('parses %s as %i centimes', (input, expected) => {
    expect(parseMoneyInput(input)).toEqual({ ok: true, value: expected })
  })

  it('L-057 regression: "1.234,50" is 1 234.50 MAD, not 1.234 MAD', () => {
    expect(parseMoneyInput('1.234,50')).toEqual({ ok: true, value: 123450 })
  })

  it('reads one separator followed by exactly 3 digits as a thousands group', () => {
    expect(parseMoneyInput('1.234')).toEqual({ ok: true, value: 123400 })
    expect(parseMoneyInput('12,500')).toEqual({ ok: true, value: 1250000 })
  })

  it('returns null for empty input', () => {
    expect(parseMoneyInput('   ')).toEqual({ ok: true, value: null })
  })

  it.each([
    ['abc', 'invalid'],
    ['1,2,3', 'invalid'],
    ['12.34.5', 'invalid'],
    ['1.2345', 'too_many_decimals'],
    ['<script>', 'invalid'],
    ['1e5', 'invalid'],
    ['9999999999999999', 'too_large'],
    ['-5', 'negative'],
  ])('rejects %s (%s)', (input, error) => {
    expect(parseMoneyInput(input)).toEqual({ ok: false, error })
  })

  it('accepts negatives only when allowed', () => {
    expect(parseMoneyInput('-12,30', { allowNegative: true })).toEqual({ ok: true, value: -1230 })
  })
})

describe('properties', () => {
  const amount = fc.integer({ min: -1_000_000_000_000, max: 1_000_000_000_000 })

  it('format then parse returns the same integer', () => {
    fc.assert(
      fc.property(amount, (n) => {
        expect(parseMoneyInput(formatMinor(n), { allowNegative: true })).toEqual({ ok: true, value: n })
      }),
    )
  })

  it('any "units.cc" string parses to units*100+cc exactly (no float drift)', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 9_999_999 }), fc.integer({ min: 0, max: 99 }), (units, cc) => {
        const text = `${units}.${String(cc).padStart(2, '0')}`
        expect(parseMoneyInput(text)).toEqual({ ok: true, value: units * 100 + cc })
      }),
    )
  })

  it('never returns a non-integer or throws on arbitrary strings', () => {
    fc.assert(
      fc.property(fc.string(), (s) => {
        const r = parseMoneyInput(s, { allowNegative: true })
        if (r.ok && r.value !== null) expect(Number.isSafeInteger(r.value)).toBe(true)
      }),
    )
  })
})
