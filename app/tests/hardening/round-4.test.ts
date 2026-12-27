import { afterEach, describe, expect, it } from 'vitest'
import { createPinia } from 'pinia'
import { render, screen, within } from '@testing-library/vue'
import userEvent from '@testing-library/user-event'
import QuoteBuilder from '@/contexts/quoting/ui/QuoteBuilder.vue'
import App from '@/standalone/App.vue'
import { QUOTE_GATEWAY } from '@/contexts/quoting/application/ports'
import { PORTAL_GATEWAY } from '@/contexts/customers/application/ports'
import { ONBOARDING_GATEWAY } from '@/contexts/onboarding/application/ports'
import { createInMemoryQuoteGateway } from '@/contexts/quoting/infrastructure/in-memory-quote-gateway'
import { createInMemoryPortalGateway } from '@/contexts/customers/infrastructure/in-memory-portal-gateway'
import { demoCustomers, demoProducts, demoProfile, demoQuotes } from '@/standalone/demo-data'
import { ApiFailure } from '@/shared/api/http'
import { customers, products } from '../fixtures/catalogue'

afterEach(() => {
  document.body.innerHTML = ''
  history.replaceState(null, '', '/')
})

describe('hardening round 4: app', () => {
  it('R4-01 standalone demo: "Skip to content" (href="#main") is read by the hash router as an unknown route and throws the user onto "New quote", discarding the page they were on', async () => {
    const user = userEvent.setup()
    history.replaceState(null, '', '/#/quotes')
    render(App, {
      global: {
        plugins: [createPinia()],
        provide: {
          [QUOTE_GATEWAY as symbol]: createInMemoryQuoteGateway({ customers: demoCustomers, products: demoProducts, quotes: demoQuotes }),
          [PORTAL_GATEWAY as symbol]: createInMemoryPortalGateway({ profile: demoProfile, quotes: demoQuotes.slice(0, 6) }),
          [ONBOARDING_GATEWAY as symbol]: { submit: async () => ({ reference: 'ONB-000001', status: 'received' as const }) },
        },
      },
    })
    const nav = screen.getByRole('navigation', { name: 'Systems' })
    expect(within(nav).getByRole('link', { name: 'Quotes' }).getAttribute('aria-current')).toBe('page')

    // keyboard user: Tab to the skip link, Enter (the browser sets location.hash = '#main' and fires hashchange)
    await user.click(screen.getByRole('link', { name: 'Skip to content' }))
    location.hash = '#main'
    window.dispatchEvent(new HashChangeEvent('hashchange'))
    await new Promise((r) => setTimeout(r, 0))

    // the user must still be on the Quotes page, only focus/scroll should move
    expect(within(nav).getByRole('link', { name: 'Quotes' }).getAttribute('aria-current')).toBe('page')
    expect(within(nav).getByRole('link', { name: 'New quote' }).getAttribute('aria-current')).toBeNull()
  })

  it('R4-02 quote builder: after a server 422 on line 2, removing line 2 moves its error onto the next (valid) line, which now claims "unsupported VAT rate"', async () => {
    const user = userEvent.setup()
    const reason = 'This product has an unsupported VAT rate and cannot be quoted.'
    const gateway = createInMemoryQuoteGateway({
      customers,
      products,
      failNext: { op: 'createQuote', error: new ApiFailure({ kind: 'validation', status: 422, message: reason, fields: { 'lines.1.product_id': [reason] } }) },
    })
    render(QuoteBuilder, { global: { plugins: [createPinia()], provide: { [QUOTE_GATEWAY as symbol]: gateway } } })

    await user.type(screen.getByRole('combobox', { name: /Customer/ }), 'Salma')
    await user.click(await screen.findByRole('option', { name: /Salma Bennani/ }))
    await screen.findByRole('option', { name: /Consulting day/, hidden: true })
    await user.selectOptions(screen.getByLabelText('Product, line 1'), 'Consulting day (SRV-001)')
    await user.click(screen.getByRole('button', { name: 'Add line' }))
    await user.selectOptions(screen.getByLabelText('Product, line 2'), 'Training seat (TRN-001)')
    await user.click(screen.getByRole('button', { name: 'Add line' }))
    await user.selectOptions(screen.getByLabelText('Product, line 3'), 'Printed manual (BK-001)')
    await user.click(screen.getByRole('button', { name: 'Save quote' }))
    await screen.findByText(reason)
    expect(screen.getByLabelText('Product, line 2').getAttribute('aria-invalid')).toBe('true')

    // the user does what the error says: removes the offending line (Training seat)
    await user.click(screen.getByRole('button', { name: 'Remove line 2' }))

    // "Printed manual" is now line 2. It was never refused by the server, so it must not carry the error.
    const printed = screen.getByLabelText('Product, line 2') as HTMLSelectElement
    expect(printed.selectedOptions[0]?.textContent).toContain('Printed manual')
    expect(printed.getAttribute('aria-invalid')).not.toBe('true')
    expect(screen.queryByText(reason)).toBeNull()
  })

  it('R4-03 standalone demo: the in-memory gateway skips reference numbers (Q-2026-0065, then Q-2026-0067) where the real API counts up by one', async () => {
    const gateway = createInMemoryQuoteGateway({ customers: demoCustomers, products: demoProducts, quotes: demoQuotes })
    const cmd = { customer_id: 1, discount_bps: 0, lines: [{ product_id: 1, quantity: 1, discount_bps: 0 }] }
    const first = await gateway.createQuote(cmd, 'k1')
    const second = await gateway.createQuote(cmd, 'k2')
    expect(first.reference).toBe('Q-2026-0065')
    expect(second.reference).toBe('Q-2026-0066')
  })
})
