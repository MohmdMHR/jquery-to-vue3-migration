import { describe, expect, it } from 'vitest'
import { email, personName } from '@/shared/domain/validation'
import { businessYear, formatBusinessDate } from '@/shared/domain/business-time'

/*
 * Round 14, money/data reviewer. Each case is a value the client accepts and the Laravel API refuses with a 422
 * (verified against the real Form Request in legacy/tests/Feature/Hardening/Round14DataTest.php), so the user
 * passes every client check and fails at the very end. Client and server must agree (contracts/fixtures).
 */
describe('round 14: Zod vs Laravel parity', () => {
  // R14-data-03
  it('R14-data-03: an email with a 63-character second domain label is refused by email:rfc, so Zod must refuse it too (or the server must accept it)', () => {
    const value = `a@mail.${'b'.repeat(63)}.ma`
    // server: 422 "The email field must be a valid email address." (egulias 4.0.5 counts the dot into non-first labels)
    expect(email.safeParse(value).success).toBe(false)
  })

  // R14-data-04
  it.each([['A\u200B'], ['\u3164\u3164'], ['A\u00AD'], ['A\u2060'], ['A\u0085']])(
    'R14-data-04: name %j is trimmed to under 2 characters by Laravel TrimStrings, so Zod must refuse it too',
    (value) => {
      expect(personName.safeParse(value).success).toBe(false)
    },
  )
})

// R14-data-05: one business timezone for the reference year and the displayed date
describe('R14-data-05 business timezone', () => {
  it('around new year, the reference year and the displayed date always name the same year, whatever the browser timezone', () => {
    for (const iso of ['2026-12-31T22:30:00Z', '2026-12-31T23:30:00Z', '2027-01-01T00:30:00Z', '2027-01-01T01:30:00Z']) {
      const shown = formatBusinessDate(iso)
      expect(shown.endsWith(String(businessYear(new Date(iso)))), `${iso} shown as ${shown}`).toBe(true)
    }
  })
})
