import { afterEach, describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/vue'
import userEvent from '@testing-library/user-event'
import OnboardingWizard from '@/contexts/onboarding/ui/OnboardingWizard.vue'
import { ONBOARDING_GATEWAY, type KeyValueStore, type OnboardingGateway } from '@/contexts/onboarding/application/ports'
import { STORAGE_KEY } from '@/contexts/onboarding/application/onboarding'
import { mountIsland } from '@/islands/mount'
import { QUOTE_GATEWAY } from '@/contexts/quoting/application/ports'
import { createInMemoryQuoteGateway } from '@/contexts/quoting/infrastructure/in-memory-quote-gateway'

afterEach(() => {
  document.body.innerHTML = ''
  history.replaceState(null, '', '/')
})

function memoryStore(seed: Record<string, string> = {}): KeyValueStore {
  const m = new Map<string, string>(Object.entries(seed))
  return { get: (k) => m.get(k) ?? null, set: (k, v) => void m.set(k, v), remove: (k) => void m.delete(k) }
}

describe('hardening round 13: app', () => {
  it('R13-02 onboarding: after a page reload mid-wizard, submitting and then pressing "Start a new application" refills the form with the application that was just sent (VeeValidate resetForm merges the restored initial values back in)', async () => {
    // the wizard as sessionStorage holds it after a refresh on the review step
    const restored = JSON.stringify({
      version: 1,
      current: 'review',
      completed: ['company', 'contact', 'plan'],
      draft: { companyName: 'Atlas Demo SARL', ice: '001234567000089', legalForm: 'SARL', contactName: 'Karim Idrissi', email: 'karim@example.test', phone: '0661234567', plan: 'business' },
    })
    const gateway: OnboardingGateway = { submit: async () => ({ reference: 'ONB-000042', status: 'received' }) }
    render(OnboardingWizard, { props: { store: memoryStore({ [STORAGE_KEY]: restored }), syncHistory: false }, global: { provide: { [ONBOARDING_GATEWAY]: gateway } } })
    const user = userEvent.setup()

    await screen.findByRole('heading', { name: /Step 4 of 4/ })
    await user.click(screen.getByLabelText(/I accept the terms/))
    await user.click(screen.getByRole('button', { name: 'Submit application' }))
    await screen.findByText('ONB-000042')

    await user.click(screen.getByRole('button', { name: 'Start a new application' }))
    await screen.findByRole('heading', { name: /Step 1 of 4/ })
    await new Promise((r) => setTimeout(r, 50))

    // a NEW application must start empty: the previous applicant's details are personal data (R2-02 cleared them from storage and memory)
    expect((screen.getByLabelText(/Company name/) as HTMLInputElement).value, 'company name of the application just sent').toBe('')
    expect((screen.getByLabelText(/ICE number/) as HTMLInputElement).value, 'ICE of the application just sent').toBe('')
  })
  it('R13-03 islands: two islands on one page (the quote list listens for "quote:saved" so it can sit next to the builder; the log says onboarding ids are "unique per island") generate the SAME element ids: every island is its own Vue app and useId() restarts at v-0, so labels point at the other island\'s control', async () => {
    const gateway = createInMemoryQuoteGateway({ customers: [{ id: 1, name: 'Salma Bennani', company: 'Atlas' }], products: [] })
    const provide = (app: import('vue').App) => void app.provide(QUOTE_GATEWAY, gateway)
    const mk = (name: string) => {
      const el = document.createElement('div')
      el.dataset.island = name
      el.innerHTML = '<p>Loading… <a href="/legacy">classic page</a></p>'
      document.body.appendChild(el)
      return el
    }
    const results = await Promise.all([mountIsland(mk('quote-builder'), provide), mountIsland(mk('quote-list'), provide)])
    expect(results.map((r) => r.ok)).toEqual([true, true])
    await new Promise((r) => setTimeout(r, 20))

    const ids = [...document.querySelectorAll('[id]')].map((e) => e.id)
    const dupes = [...new Set(ids.filter((id, i) => ids.indexOf(id) !== i))]
    // e.g. the list's "Search quotes" label is for="field-v-0", which is also the builder's customer combobox
    expect(dupes, 'element ids used twice on the page').toEqual([])
    results.forEach((r) => r.app?.unmount())
  })
})
