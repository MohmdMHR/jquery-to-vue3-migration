import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

export interface LegacyCalc {
  parseMoney(v: unknown): number
  calcLineTotal(qty: string, price: string, discPct: string): string
  calcQuoteTotals(lines: { qty: string; price: string; discount: string; vat: string }[], quoteDiscPct: string): {
    subtotal: string
    vat: string
    totalBeforeDiscount: string
    discount: string
    total: string
  }
  formatMoney(v: unknown): string
}

/** Load the untouched legacy file (legacy/public/legacy-assets/js/quote-calc.js) into a sandbox window. */
export function loadLegacyCalc(): LegacyCalc {
  const path = resolve(__dirname, '../../../legacy/public/legacy-assets/js/quote-calc.js')
  const sandbox: Record<string, unknown> = {}
  new Function('window', readFileSync(path, 'utf8'))(sandbox)
  return sandbox as unknown as LegacyCalc
}

/** "123.45" (legacy 2-decimal string) to 12345 minor units, without float maths. */
export function legacyToMinor(s: string): number {
  const m = /^(-?)(\d+)\.(\d{2})$/.exec(s)
  if (!m) throw new Error(`not a legacy amount: ${s}`)
  const v = Number(m[2]) * 100 + Number(m[3])
  return m[1] ? -v : v
}

export const toLegacyPrice = (minor: number) => `${Math.trunc(minor / 100)}.${String(minor % 100).padStart(2, '0')}`
