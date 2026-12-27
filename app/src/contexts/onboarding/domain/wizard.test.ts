import { describe, expect, it } from 'vitest'
import * as fc from 'fast-check'
import { canVisit, goBack, goTo, initialWizard, isComplete, restoreWizard, serialiseWizard, submitStep, type WizardState } from './wizard'

const company = { companyName: 'Atlas Demo SARL', ice: '001 234 567 000 089', legalForm: 'SARL' }
const contact = { contactName: 'Karim Idrissi', email: 'karim@example.test', phone: '06 61 23 45 67' }

function advance(s: WizardState, v: Record<string, unknown>): WizardState {
  const r = submitStep(s, v)
  if (!r.ok) throw new Error(JSON.stringify(r.errors))
  return r.state
}

describe('onboarding wizard', () => {
  it('does not advance on invalid input and reports field errors', () => {
    const r = submitStep(initialWizard(), { companyName: 'A', ice: '123', legalForm: 'LLC' })
    expect(r.ok).toBe(false)
    if (!r.ok) expect(Object.keys(r.errors).sort()).toEqual(['companyName', 'ice', 'legalForm'])
  })

  it('advances step by step and normalises values', () => {
    let s = advance(initialWizard(), company)
    expect(s.current).toBe('contact')
    expect(s.draft.ice).toBe('001234567000089')
    s = advance(s, contact)
    expect(s.draft.phone).toBe('0661234567')
    s = advance(s, { plan: 'business' })
    expect(s.current).toBe('review')
    expect(isComplete(s)).toBe(true)
  })

  it('blocks jumping ahead to a step that is not unlocked', () => {
    const s = initialWizard()
    expect(canVisit(s, 'plan')).toBe(false)
    expect(goTo(s, 'plan').current).toBe('company')
  })

  it('back keeps the draft', () => {
    const s = advance(initialWizard(), company)
    const back = goBack(s)
    expect(back.current).toBe('company')
    expect(back.draft.companyName).toBe('Atlas Demo SARL')
    expect(goBack(back)).toBe(back)
  })

  it('survives a reload: serialise then restore gives the same step and draft, minus consent', () => {
    let s = advance(advance(advance(initialWizard(), company), contact), { plan: 'starter' })
    s = { ...s, draft: { ...s.draft, acceptedTerms: true } }
    const restored = restoreWizard(serialiseWizard(s))
    expect(restored.current).toBe('review')
    expect(restored.draft.companyName).toBe('Atlas Demo SARL')
    expect(restored.draft.acceptedTerms).toBeUndefined()
  })

  it('a tampered saved state cannot unlock a later step', () => {
    const tampered = JSON.stringify({ version: 1, current: 'review', completed: [], draft: {} })
    expect(restoreWizard(tampered).current).toBe('company')
  })

  it('restoring garbage never throws (fuzz)', () => {
    fc.assert(
      fc.property(fc.oneof(fc.string(), fc.json(), fc.constant(null)), (raw) => {
        const s = restoreWizard(raw)
        expect(['company', 'contact', 'plan', 'review']).toContain(s.current)
      }),
    )
  })
})
