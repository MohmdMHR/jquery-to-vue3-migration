/**
 * Money in minor units (centimes). Pure functions, no floats in the maths.
 * Contract: CONTRIBUTING.md "Domain rules".
 */
export type Minor = number
export type Bps = number

export const BPS_SCALE = 10_000
export const MAX_MINOR = Number.MAX_SAFE_INTEGER

export class MoneyError extends Error {
  override name = 'MoneyError'
}

export function assertMinor(value: unknown, label = 'amount'): asserts value is Minor {
  if (typeof value !== 'number' || !Number.isSafeInteger(value)) {
    throw new MoneyError(`${label} must be a safe integer number of minor units, got ${String(value)}`)
  }
}

export function assertBps(value: unknown, label = 'rate'): asserts value is Bps {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > BPS_SCALE) {
    throw new MoneyError(`${label} must be an integer between 0 and ${BPS_SCALE} bps, got ${String(value)}`)
  }
}

/**
 * round(a * b / d), half away from zero, computed with BigInt so that
 * intermediate products above 2^53 stay exact.
 */
export function mulDivRound(a: number, b: number, d: number): number {
  if (d === 0) throw new MoneyError('division by zero')
  const A = BigInt(a)
  const B = BigInt(b)
  const D = BigInt(d)
  const num = A * B
  const negative = (num < 0n) !== (D < 0n)
  const absNum = num < 0n ? -num : num
  const absD = D < 0n ? -D : D
  const q = absNum / absD
  const r = absNum % absD
  const rounded = r * 2n >= absD ? q + 1n : q
  const result = negative ? -rounded : rounded
  if (result > BigInt(MAX_MINOR) || result < -BigInt(MAX_MINOR)) {
    throw new MoneyError('result exceeds safe integer range')
  }
  return Number(result)
}

/** Percentage of an amount, rate in basis points. 2000 bps = 20%. */
export function percentOf(amount: Minor, rateBps: Bps): Minor {
  assertMinor(amount)
  assertBps(rateBps)
  return mulDivRound(amount, rateBps, BPS_SCALE)
}

export function sum(values: readonly Minor[]): Minor {
  let total = 0
  for (const v of values) {
    assertMinor(v)
    total += v
    if (!Number.isSafeInteger(total)) throw new MoneyError('sum exceeds safe integer range')
  }
  return total
}

/**
 * Split `total` across `weights` proportionally, so the parts always add up
 * exactly to `total` (largest remainder method, ties go to the earliest index).
 */
export function allocate(total: Minor, weights: readonly number[]): Minor[] {
  assertMinor(total)
  if (weights.length === 0) return []
  const weightSum = weights.reduce((a, w) => {
    if (!Number.isSafeInteger(w) || w < 0) throw new MoneyError('weights must be non-negative integers')
    return a + w
  }, 0)
  if (weightSum === 0) {
    // nothing to weigh against: put everything on the first part
    return weights.map((_, i) => (i === 0 ? total : 0))
  }
  const T = BigInt(total)
  const W = BigInt(weightSum)
  const sign = T < 0n ? -1n : 1n
  const absT = T * sign
  const floors = weights.map((w) => (absT * BigInt(w)) / W)
  const remainders = weights.map((w, i) => ({ i, r: (absT * BigInt(w)) % W }))
  let left = absT - floors.reduce((a, b) => a + b, 0n)
  remainders.sort((a, b) => (a.r === b.r ? a.i - b.i : a.r > b.r ? -1 : 1))
  const parts = [...floors]
  for (const { i } of remainders) {
    if (left === 0n) break
    parts[i] = (parts[i] ?? 0n) + 1n
    left -= 1n
  }
  return parts.map((p) => Number(p * sign))
}

/**
 * "1.234,50 MAD": fr-MA convention (CLDR: "." groups, "," decimals).
 * Hand-rolled instead of Intl so the browser, Node and PHP (App\Support\Money)
 * print exactly the same string whatever ICU version they ship.
 * Display only: never parse this back.
 */
export function formatMoney(amount: Minor, currency = 'MAD'): string {
  assertMinor(amount)
  const abs = Math.abs(amount)
  const units = String(Math.trunc(abs / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  const cents = String(abs % 100).padStart(2, '0')
  return `${amount < 0 ? '-' : ''}${units},${cents} ${currency}`
}
