import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen } from '@testing-library/vue'
import userEvent from '@testing-library/user-event'
import OnboardingWizard from '@/contexts/onboarding/ui/OnboardingWizard.vue'
import { ONBOARDING_GATEWAY, type KeyValueStore } from '@/contexts/onboarding/application/ports'

function memoryStore(): KeyValueStore {
  const m = new Map<string, string>()
  return { get: (k) => m.get(k) ?? null, set: (k, v) => void m.set(k, v), remove: (k) => void m.delete(k) }
}
afterEach(() => cleanup())

describe('round 14 UX (component level)', () => {
  // R14-ux-03
  it('R14-ux-03 Continue with errors moves focus to the first field in error', async () => {
    render(OnboardingWizard, { props: { store: memoryStore(), syncHistory: false }, global: { provide: { [ONBOARDING_GATEWAY]: { submit: async () => ({ reference: 'ONB-1', status: 'received' as const }) } } } })
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Continue' }))
    await screen.findAllByText('Required')
    await new Promise((r) => setTimeout(r, 50))
    expect(document.activeElement?.getAttribute('aria-invalid')).toBe('true')
  })
})

describe('round 15 UX (component level)', () => {
  // R15-ux-06
  it('R15-ux-06 a new step opens without errors on fields the user has not touched', async () => {
    render(OnboardingWizard, { props: { store: memoryStore(), syncHistory: false }, global: { provide: { [ONBOARDING_GATEWAY]: { submit: async () => ({ reference: 'ONB-1', status: 'received' as const }) } } } })
    const user = userEvent.setup()
    await user.type(screen.getByLabelText(/Company name/), 'Atlas Négoce')
    await user.type(screen.getByLabelText(/ICE number/), '001234567000089')
    await user.selectOptions(screen.getByLabelText(/Legal form/), 'SARL')
    await user.click(screen.getByRole('button', { name: 'Continue' }))
    await screen.findByRole('heading', { name: /Step 2 of 4/ })
    await new Promise((r) => setTimeout(r, 50))
    expect(screen.queryAllByText('Required')).toHaveLength(0)
    expect(document.querySelectorAll('form [aria-invalid="true"]')).toHaveLength(0)
  })
})
