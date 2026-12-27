import { afterEach, describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/vue'
import userEvent from '@testing-library/user-event'
import OnboardingWizard from '@/contexts/onboarding/ui/OnboardingWizard.vue'
import { ONBOARDING_GATEWAY, type KeyValueStore, type OnboardingGateway } from '@/contexts/onboarding/application/ports'
import { contactStep } from '@/contexts/onboarding/domain/schemas'
import { profileSchema } from '@/contexts/customers/domain/profile'
import { createDemoGateways } from '@/standalone/demo-gateways'
import { demoProfile } from '@/standalone/demo-data'
import { ApiFailure } from '@/shared/api/http'

afterEach(() => {
  document.body.innerHTML = ''
  history.replaceState(null, '', '/')
})

function memoryStore(): KeyValueStore {
  const m = new Map<string, string>()
  return { get: (k) => m.get(k) ?? null, set: (k, v) => void m.set(k, v), remove: (k) => void m.delete(k) }
}

describe('hardening round 5: app', () => {
  it('R5-01 onboarding: a server 422 sends the user back to the Contact step but shows no error there; Continue → Submit loops forever without saying why', async () => {
    const message = 'The email field must be a valid email address.'
    let calls = 0
    const gateway: OnboardingGateway = {
      submit: async () => {
        calls++
        throw new ApiFailure({ kind: 'validation', status: 422, message, fields: { email: [message] } })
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
    await user.type(screen.getByLabelText(/^Email/), 'karim@example.test') // client-valid; the server's 422 is mocked
    await user.type(screen.getByLabelText(/^Phone/), '0661234567')
    await user.click(screen.getByRole('button', { name: 'Continue' }))
    await screen.findByRole('heading', { name: /Step 3 of 4/ })
    await user.click(screen.getByLabelText(/Business/))
    await user.click(screen.getByRole('button', { name: 'Continue' }))
    await screen.findByRole('heading', { name: /Step 4 of 4/ })
    await user.click(screen.getByLabelText(/I accept the terms/))
    await user.click(screen.getByRole('button', { name: 'Submit application' }))

    // routed to the step that owns the field (this part works)
    await screen.findByRole('heading', { name: /Step 2 of 4/ })
    expect(calls).toBe(1)
    await new Promise((r) => setTimeout(r, 300)) // let the step change settle (VeeValidate re-validates on schema change)
    // ...but the server's reason must be on the field, otherwise the user has nothing to fix
    expect(screen.queryByText(message), 'server error not shown on the Contact step').not.toBeNull()
    expect(screen.getByLabelText(/^Email/).getAttribute('aria-invalid')).toBe('true')
  })

  it('R5-02 shared validation: Zod accepts "karim@exa-.com" (domain label ending in a hyphen); the server (email:rfc) refuses it, so the error only appears after the last step', () => {
    // server side, proven in legacy/tests/Feature/Hardening/Round5Test.php (and by the real API in e2e/hardening-round-5.spec.ts)
    expect(contactStep.safeParse({ contactName: 'Karim Idrissi', email: 'karim@exa-.com', phone: '0661234567' }).success).toBe(false)
    expect(profileSchema.safeParse({ name: 'Salma Bennani', email: 'salma@exa-.com', phone: '0612345678', city: '' }).success).toBe(false)
  })

  it('R5-03 live demo: the "Customer portal" of Salma Bennani lists quotes that the "Quotes" page shows under other customers (the scoping the real portal enforces)', async () => {
    // exactly what app/src/standalone/main.ts provides (fix: shared createDemoGateways)
    const demo = createDemoGateways(0)
    await demo.quotes.createQuote({ customer_id: 1, discount_bps: 0, lines: [{ product_id: 1, quantity: 1, discount_bps: 0 }] }, 'k-demo')
    const mine = await demo.portal.listMyQuotes()
    expect(mine.data.some((q) => q.reference === demo.quotes.created[0]?.reference), 'a quote saved for Salma shows in her portal').toBe(true)
    const foreign = mine.data.filter((q) => q.customer_name !== demoProfile.name).map((q) => `${q.reference} (${q.customer_name})`)
    expect(foreign, 'quotes of other customers in Salma\'s portal').toEqual([])
  })
})
