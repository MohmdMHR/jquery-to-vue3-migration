import { afterEach, describe, expect, it } from 'vitest'
import { createPinia } from 'pinia'
import { render, screen, waitFor } from '@testing-library/vue'
import userEvent from '@testing-library/user-event'
import QuoteBuilder from '@/contexts/quoting/ui/QuoteBuilder.vue'
import { QUOTE_GATEWAY } from '@/contexts/quoting/application/ports'
import { createInMemoryQuoteGateway } from '@/contexts/quoting/infrastructure/in-memory-quote-gateway'
import OnboardingWizard from '@/contexts/onboarding/ui/OnboardingWizard.vue'
import { ONBOARDING_GATEWAY, type KeyValueStore, type OnboardingGateway } from '@/contexts/onboarding/application/ports'
import { ApiFailure } from '@/shared/api/http'
import { customers, products } from '../fixtures/catalogue'

function memoryStore(): KeyValueStore {
  const m = new Map<string, string>()
  return { get: (k) => m.get(k) ?? null, set: (k, v) => void m.set(k, v), remove: (k) => void m.delete(k) }
}

afterEach(() => {
  document.body.innerHTML = ''
  history.replaceState(null, '', '/')
})

describe('hardening round 10: app', () => {
  it('R10-01 quote builder: when the quote IS saved but the form changed during the request (R1-12), the page shows a danger alert titled "The quote was not saved" whose text says the quote was saved', async () => {
    const user = userEvent.setup()
    const gateway = createInMemoryQuoteGateway({ customers, products, latency: (op) => (op === 'createQuote' ? 300 : 0) })
    render(QuoteBuilder, { global: { plugins: [createPinia()], provide: { [QUOTE_GATEWAY as symbol]: gateway } } })

    await user.type(screen.getByRole('combobox', { name: /Customer/ }), 'Salma')
    await user.click(await screen.findByRole('option', { name: /Salma Bennani/ }))
    await screen.findByRole('option', { name: /Consulting day/, hidden: true })
    await user.selectOptions(screen.getByLabelText('Product, line 1'), 'Consulting day (SRV-001)')

    await user.click(screen.getByRole('button', { name: 'Save quote' }))
    // an edit while the request is in flight
    const qty = screen.getByLabelText('Quantity, line 1')
    await user.clear(qty)
    await user.type(qty, '2')
    await waitFor(() => expect(gateway.created).toHaveLength(1), { timeout: 2000 })

    // fix: a warning (role=status, polite), not an assertive error alert
    const alert = (await screen.findByText(/Saved without your last change/)).closest('[role]') as HTMLElement
    const text = alert.textContent ?? ''
    // the server created the quote: the user is told so in the body...
    expect(text).toContain(`Quote ${gateway.created[0]?.reference} was saved`)
    // ...so the same alert must not also tell them it was not saved
    expect(text, 'one alert says both "not saved" and "was saved"').not.toMatch(/was not saved/i)
  })

  it('R10-03 onboarding: a timeout (or network, 429, 500) on submit shows "Your answers are kept: fix the highlighted field and continue" although no field is highlighted and nothing needs fixing (same class as R8-03)', async () => {
    const gateway: OnboardingGateway = {
      submit: async () => {
        throw new ApiFailure({ kind: 'timeout' })
      },
    }
    render(OnboardingWizard, { props: { store: memoryStore(), syncHistory: false }, global: { provide: { [ONBOARDING_GATEWAY]: gateway } } })
    const user = userEvent.setup()

    await user.type(screen.getByLabelText(/Company name/), 'Atlas Demo SARL')
    await user.type(screen.getByLabelText(/ICE number/), '001234567000089')
    await user.selectOptions(screen.getByLabelText(/Legal form/), 'SARL')
    await user.click(screen.getByRole('button', { name: 'Continue' }))
    await screen.findByRole('heading', { name: /Step 2 of 4/ })
    await user.type(screen.getByLabelText(/Contact name/), 'Karim Idrissi')
    await user.type(screen.getByLabelText(/^Email/), 'karim@example.test')
    await user.type(screen.getByLabelText(/^Phone/), '0661234567')
    await user.click(screen.getByRole('button', { name: 'Continue' }))
    await screen.findByRole('heading', { name: /Step 3 of 4/ })
    await user.click(screen.getByLabelText(/Business/))
    await user.click(screen.getByRole('button', { name: 'Continue' }))
    await screen.findByRole('heading', { name: /Step 4 of 4/ })
    await user.click(screen.getByLabelText(/I accept the terms/))
    await user.click(screen.getByRole('button', { name: 'Submit application' }))

    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toContain('taking too long')
    const pointsAtHighlights = /fix the highlighted field/.test(alert.textContent ?? '')
    const highlighted = document.querySelector('[aria-invalid="true"]') !== null
    expect({ pointsAtHighlights, highlighted }, 'alert tells the user to fix a highlighted field, none is highlighted').not.toEqual({ pointsAtHighlights: true, highlighted: false })
  })
})
