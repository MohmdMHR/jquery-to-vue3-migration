import { afterEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/vue'
import { createPinia } from 'pinia'
import App from '@/standalone/App.vue'
import { createDemoGateways } from '@/standalone/demo-gateways'
import { contactStep } from '@/contexts/onboarding/domain/schemas'
import { profileSchema } from '@/contexts/customers/domain/profile'

afterEach(() => {
  vi.useRealTimers()
  document.body.innerHTML = ''
  history.replaceState(null, '', '/')
})

const settle = (ms = 50) => new Promise((r) => setTimeout(r, ms))

describe('hardening round 6: app', () => {
  it('R6-01 live demo: opening "Customer portal" a second time (Portal → Quotes → Portal) shows an empty profile form', async () => {
    // exactly what app/src/standalone/main.ts runs: one Pinia for the SPA, the in-memory demo gateways
    const demo = createDemoGateways(0)
    history.replaceState(null, '', '/#/portal')
    render(App, { global: { plugins: [createPinia(), { install: (app) => demo.provide(app) }] } })

    const name = () => screen.getByLabelText(/Full name/) as HTMLInputElement
    await screen.findByDisplayValue('Salma Bennani') // first visit: filled
    expect(name().value).toBe('Salma Bennani')

    location.hash = '#/quotes'
    window.dispatchEvent(new HashChangeEvent('hashchange'))
    await screen.findByRole('heading', { name: 'Quotes' })

    location.hash = '#/portal'
    window.dispatchEvent(new HashChangeEvent('hashchange'))
    await screen.findByRole('heading', { name: 'Customer portal' })
    await settle(100)
    // the store still holds the profile; the in-memory gateway returns the same object, so the
    // shallowRef does not trigger and the non-immediate watch never copies it into the new form
    expect(name().value, 'profile form is blank on the second visit; Save would fail with "Required"').toBe('Salma Bennani')
    expect((screen.getByLabelText(/^Email/) as HTMLInputElement).value).toBe('salma@example.test')
  })

  it('R6-02 shared validation: Zod accepts an email whose domain label is longer than 63 characters; the server (email:rfc) refuses it, so the error only appears after the last wizard step', () => {
    // server side: egulias RFCValidation (Laravel email:rfc) returns false for this address (LabelTooLong),
    // checked with legacy/vendor; the client comment in validation.ts says "same as the server's email:rfc"
    const email = `karim@${'a'.repeat(64)}.ma`
    expect(contactStep.safeParse({ contactName: 'Karim Idrissi', email, phone: '0661234567' }).success).toBe(false)
    expect(profileSchema.safeParse({ name: 'Salma Bennani', email, phone: '0612345678', city: '' }).success).toBe(false)
  })

  it('R6-03 live demo: a quote created in 2027 gets a "Q-2026-…" reference (year hard-coded), unlike the API (Quote::nextReference uses the current year)', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2027-01-04T10:00:00Z'))
    const demo = createDemoGateways(0)
    const quote = await demo.quotes.createQuote({ customer_id: 1, discount_bps: 0, lines: [{ product_id: 1, quantity: 1, discount_bps: 0 }] }, 'k-2027')
    expect(quote.created_at.startsWith('2027-')).toBe(true)
    expect(quote.reference, 'reference year does not match the creation year').toMatch(/^Q-2027-\d{4,}$/)
  })
})
