import { z } from 'zod'

/**
 * Field rules shared by every context. Mirrored on the server in
 * legacy/app/Http/Requests/Concerns/SharedRules.php and checked against
 * contracts/fixtures/validation-cases.json on both sides.
 */
export const MOROCCAN_PHONE = /^(?:\+212|0)[5-7]\d{8}$/

/** Strip the separators people type ("06 12-34.56 78") before checking. */
export function normalisePhone(raw: string): string {
  return raw.replace(/[\s.\-()]/g, '')
}

/** "0612345678" and "+212612345678" both become "+212612345678". */
export function toE164(raw: string): string {
  const n = normalisePhone(raw)
  return n.startsWith('0') ? `+212${n.slice(1)}` : n
}

// eslint-disable-next-line no-control-regex
const CONTROL_CHARS = /[\u0000-\u001F\u007F]/

/**
 * Laravel's TrimStrings (Str::trim) strips Unicode whitespace plus ~50 invisible characters
 * (zero-width space, soft hyphen, Hangul fillers…). JS trim() strips fewer, so "A\u200B" was
 * 2 characters here and 1 on the server (R14-data-04). Same set as Str::INVISIBLE_CHARACTERS.
 */
const INVISIBLE =
  '\\s\\u0085\\u00A0\\u00AD\\u034F\\u061C\\u115F\\u1160\\u17B4\\u17B5\\u180E\\u2000-\\u200F\\u202F\\u205F\\u2060-\\u2065\\u206A-\\u206F\\u3000\\u2800\\u3164\\uFEFF\\uFFA0\\u{1D159}\\u{1D173}-\\u{1D17A}\\u{E0020}'
// eslint-disable-next-line no-misleading-character-class -- U+034F (combining grapheme joiner) is listed on purpose, as in Str::INVISIBLE_CHARACTERS
const SERVER_TRIM = new RegExp(`^[${INVISIBLE}]+|[${INVISIBLE}]+$`, 'gu')
export const serverTrim = (v: string) => v.replace(SERVER_TRIM, '')

/** Length in characters (code points), like PHP mb_strlen and Laravel min/max, not UTF-16 units (R1-15). */
export const charLength = (v: string) => [...v].length

export const personName = z
  .string({ error: 'Required' })
  .overwrite(serverTrim)
  .refine((v) => charLength(v) >= 2, 'At least 2 characters')
  .refine((v) => charLength(v) <= 100, 'At most 100 characters')
  .refine((v) => !CONTROL_CHARS.test(v), 'Contains invalid characters')

export const email = z
  .string({ error: 'Required' })
  .overwrite(serverTrim)
  .max(254, 'At most 254 characters')
  .email('Enter a valid email address')
  // same as the server's email:rfc (egulias): domain labels not starting or ending with a hyphen, the first
  // label 1-63 characters, the others 1-62 (egulias refuses a later label of exactly 63, R14-data-03) (R5-02, R6-02)
  .refine(
    (v) =>
      (v.split('@')[1] ?? '').split('.').every((label, i) => label.length >= 1 && label.length <= (i === 0 ? 63 : 62) && !label.startsWith('-') && !label.endsWith('-')),
    'Enter a valid email address',
  )

export const phone = z
  .string({ error: 'Required' })
  .transform(normalisePhone)
  .refine((v) => MOROCCAN_PHONE.test(v), 'Enter a Moroccan number, e.g. 06 12 34 56 78 or +212 6 12 34 56 78')
