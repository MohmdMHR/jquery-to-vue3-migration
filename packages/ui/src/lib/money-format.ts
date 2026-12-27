/**
 * Money display and input parsing for minor units (centimes).
 *
 * Why string parsing and not `parseFloat(x) * 100`:
 *   parseFloat('1.15') * 100 === 114.99999999999999  ->  Math.floor gives 114 (one centime lost)
 * Here digits are split on the decimal separator and joined as integers, so no float is ever involved.
 */

/**
 * Display format shared with the app domain and the PHP side: fr-MA CLDR style,
 * "." groups thousands, "," separates decimals, a plain space before the currency.
 * Hand-rolled (no Intl) so Node, browsers and PHP produce byte-identical strings.
 */
export const GROUP_SEPARATOR = '.'

const MAX_DIGITS = 15 // keeps every value inside Number.MAX_SAFE_INTEGER

export function formatMinor(minor: number): string {
  if (!Number.isSafeInteger(minor)) {
    throw new RangeError(`formatMinor expects a safe integer, got ${minor}`)
  }
  const negative = minor < 0
  const abs = Math.abs(minor)
  const units = Math.trunc(abs / 100)
  const cents = abs % 100
  const grouped = String(units).replace(/\B(?=(\d{3})+(?!\d))/g, GROUP_SEPARATOR)
  return `${negative ? '-' : ''}${grouped},${String(cents).padStart(2, '0')}`
}

export function formatMoney(minor: number, currency = 'MAD'): string {
  return `${formatMinor(minor)} ${currency}`
}

export type ParseResult =
  | { ok: true; value: number | null }
  | { ok: false; error: 'invalid' | 'negative' | 'too_many_decimals' | 'too_large' }

export interface ParseOptions {
  allowNegative?: boolean
}

const SPACES = /[\s\u00A0\u202F]/g

/**
 * Parses what a person types into a money field and returns integer minor units.
 * Accepted: "1234", "1234.5", "1234,50", "1 234,50", "1,234.50", "1.234,50", "-12,30" (when allowed).
 * Empty input returns `{ ok: true, value: null }`.
 *
 * Separator rules:
 *   - both "." and "," present: the last one is the decimal separator ("1.234,50" and "1,234.50" = 123450).
 *   - one kind only, used once and followed by exactly 3 digits and nothing else ("1.234", "12,500"):
 *     read as a thousands group (123400 / 1250000). Anything else with one separator is a decimal.
 *   - one kind used several times ("1.234.567"): thousands groups, which must be groups of 3.
 */
export function parseMoneyInput(raw: string, options: ParseOptions = {}): ParseResult {
  let input = raw.trim().replace(/(MAD|DH|DHS|د\.م\.)$/i, '').trim()
  if (input === '') return { ok: true, value: null }

  let negative = false
  if (input.startsWith('-')) {
    negative = true
    input = input.slice(1).trim()
  }
  if (negative && !options.allowNegative) return { ok: false, error: 'negative' }

  input = input.replace(SPACES, '')
  if (!/^[\d.,]+$/.test(input) || !/\d/.test(input)) return { ok: false, error: 'invalid' }

  const lastDot = input.lastIndexOf('.')
  const lastComma = input.lastIndexOf(',')
  let integerPart = input
  let fractionPart = ''

  const splitAt = (index: number): void => {
    integerPart = input.slice(0, index)
    fractionPart = input.slice(index + 1)
  }

  if (lastDot !== -1 && lastComma !== -1) {
    // Both present: the last one is the decimal separator, the other one groups thousands.
    splitAt(Math.max(lastDot, lastComma))
  } else if (lastDot !== -1 || lastComma !== -1) {
    const sep = lastDot !== -1 ? '.' : ','
    const count = input.split(sep).length - 1
    const after = input.length - input.lastIndexOf(sep) - 1
    // One separator followed by exactly 3 digits ("1.234", "12,500") reads as a thousands group,
    // unless the head is 0: "0,500" is never "500" (R1-19), it is a decimal with too many digits.
    const head = input.slice(0, input.indexOf(sep))
    if (!(count === 1 && (after !== 3 || /^0+$/.test(head)))) {
      integerPart = input
    } else {
      splitAt(input.lastIndexOf(sep))
    }
  }

  // Validate thousands grouping in the integer part when separators are used.
  if (/[.,]/.test(integerPart)) {
    const groups = integerPart.split(/[.,]/)
    const [head, ...rest] = groups
    const wellGrouped =
      head !== undefined && /^\d{1,3}$/.test(head) && rest.every((g) => /^\d{3}$/.test(g))
    if (!wellGrouped) return { ok: false, error: 'invalid' }
    integerPart = groups.join('')
  }

  if (integerPart === '') integerPart = '0'
  if (!/^\d+$/.test(integerPart) || !/^\d*$/.test(fractionPart)) return { ok: false, error: 'invalid' }
  if (fractionPart.length > 2) return { ok: false, error: 'too_many_decimals' }

  const digits = (integerPart + fractionPart.padEnd(2, '0')).replace(/^0+(?=\d)/, '')
  if (digits.length > MAX_DIGITS) return { ok: false, error: 'too_large' }

  const value = Number(digits)
  return { ok: true, value: negative && value !== 0 ? -value : value }
}
