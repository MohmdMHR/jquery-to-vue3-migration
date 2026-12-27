import { describe, expect, it } from 'vitest'
import * as fc from 'fast-check'
import cases from '@contracts/fixtures/validation-cases.json'
import { profileSchema } from '@/contexts/customers/domain/profile'
import { applicationSchema } from '@/contexts/onboarding/domain/schemas'
import { toE164, phone } from './validation'

function failingFields(result: { success: boolean; error?: { issues: { path: PropertyKey[] }[] } }): string[] {
  if (result.success) return []
  return [...new Set(result.error?.issues.map((i) => String(i.path[0])) ?? [])].sort()
}

describe('shared validation contract (same fixture runs against Laravel Form Requests)', () => {
  it.each(cases.profile.map((c) => [c.name, c] as const))('profile: %s', (_n, c) => {
    expect(failingFields(profileSchema.safeParse(c.input))).toEqual([...c.invalid].sort())
  })
  it.each(cases.onboarding.map((c) => [c.name, c] as const))('onboarding: %s', (_n, c) => {
    expect(failingFields(applicationSchema.safeParse(c.input))).toEqual([...c.invalid].sort())
  })
})

describe('phone', () => {
  it('normalises to E.164', () => {
    expect(toE164('06 12 34 56 78')).toBe('+212612345678')
    expect(toE164('+212 7 12 34 56 78')).toBe('+212712345678')
  })
  it('accepts any valid Moroccan mobile in any common formatting (property)', () => {
    fc.assert(
      fc.property(fc.constantFrom('5', '6', '7'), fc.stringMatching(/^\d{8}$/), fc.constantFrom(' ', '-', '.', ''), fc.boolean(), (p, rest, sep, intl) => {
        const raw = (intl ? '+212' : '0') + p + rest.replace(/(\d{2})(?=\d)/g, `$1${sep}`)
        expect(phone.safeParse(raw).success).toBe(true)
      }),
    )
  })
  it('never accepts strings with letters or other country codes (fuzz)', () => {
    fc.assert(
      fc.property(fc.string(), (s) => {
        const ok = phone.safeParse(s).success
        if (ok) expect(s.replace(/[\s.\-()]/g, '')).toMatch(/^(?:\+212|0)[5-7]\d{8}$/)
      }),
    )
  })
})
