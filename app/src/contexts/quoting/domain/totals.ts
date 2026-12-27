import { allocate, assertBps, assertMinor, MoneyError, mulDivRound, BPS_SCALE, sum, type Bps, type Minor } from '@/shared/domain/money'

/** Moroccan VAT rates (TVA), in basis points. */
export const VAT_RATES_BPS = [0, 700, 1000, 1400, 2000] as const
export type VatRateBps = (typeof VAT_RATES_BPS)[number]

export const LIMITS = {
  minQuantity: 1,
  maxQuantity: 9_999,
  maxUnitPriceMinor: 100_000_000, // 1 000 000,00 MAD
  maxLines: 200,
} as const

export interface QuoteLineInput {
  quantity: number
  unitPriceMinor: Minor
  discountBps: Bps
  vatRateBps: number
}

export interface LineTotals {
  net: Minor
  lineDiscount: Minor
  afterLineDiscount: Minor
  quoteDiscountShare: Minor
  taxable: Minor
  vatRateBps: VatRateBps
}

export interface VatGroup {
  rateBps: VatRateBps
  taxable: Minor
  vat: Minor
}

export interface QuoteTotals {
  lines: LineTotals[]
  subtotal: Minor
  quoteDiscount: Minor
  vatGroups: VatGroup[]
  vat: Minor
  total: Minor
}

export function isVatRate(value: number): value is VatRateBps {
  return (VAT_RATES_BPS as readonly number[]).includes(value)
}

export function assertLine(line: QuoteLineInput, index = 0): asserts line is QuoteLineInput & { vatRateBps: VatRateBps } {
  const where = `line ${index + 1}`
  if (!Number.isInteger(line.quantity) || line.quantity < LIMITS.minQuantity || line.quantity > LIMITS.maxQuantity) {
    throw new MoneyError(`${where}: quantity must be a whole number between ${LIMITS.minQuantity} and ${LIMITS.maxQuantity}`)
  }
  assertMinor(line.unitPriceMinor, `${where}: unit price`)
  if (line.unitPriceMinor < 0 || line.unitPriceMinor > LIMITS.maxUnitPriceMinor) {
    throw new MoneyError(`${where}: unit price out of range`)
  }
  assertBps(line.discountBps, `${where}: discount`)
  if (!isVatRate(line.vatRateBps)) throw new MoneyError(`${where}: unsupported VAT rate ${line.vatRateBps}`)
}

/**
 * Quote totals, following the rounding steps in CONTRIBUTING.md.
 * Pure: same input, same output, on the client and (via fixtures) on the server.
 */
export function computeQuoteTotals(lines: readonly QuoteLineInput[], quoteDiscountBps: Bps): QuoteTotals {
  if (lines.length > LIMITS.maxLines) throw new MoneyError(`a quote holds at most ${LIMITS.maxLines} lines`)
  assertBps(quoteDiscountBps, 'quote discount')

  const partial = lines.map((line, i) => {
    assertLine(line, i)
    const net = line.quantity * line.unitPriceMinor // ≤ 9 999 × 10^8 < 2^53
    const lineDiscount = mulDivRound(net, line.discountBps, BPS_SCALE)
    return { net, lineDiscount, afterLineDiscount: net - lineDiscount, vatRateBps: line.vatRateBps }
  })

  const subtotal = sum(partial.map((l) => l.afterLineDiscount))
  const quoteDiscount = mulDivRound(subtotal, quoteDiscountBps, BPS_SCALE)
  const shares = allocate(quoteDiscount, partial.map((l) => l.afterLineDiscount))

  const lineTotals: LineTotals[] = partial.map((l, i) => {
    const share = shares[i] ?? 0
    return { ...l, quoteDiscountShare: share, taxable: l.afterLineDiscount - share }
  })

  const groups = new Map<VatRateBps, Minor>()
  for (const l of lineTotals) groups.set(l.vatRateBps, (groups.get(l.vatRateBps) ?? 0) + l.taxable)

  const vatGroups: VatGroup[] = [...groups.entries()]
    .sort(([a], [b]) => a - b)
    .map(([rateBps, taxable]) => ({ rateBps, taxable, vat: mulDivRound(taxable, rateBps, BPS_SCALE) }))

  const vat = sum(vatGroups.map((g) => g.vat))
  return { lines: lineTotals, subtotal, quoteDiscount, vatGroups, vat, total: subtotal - quoteDiscount + vat }
}
