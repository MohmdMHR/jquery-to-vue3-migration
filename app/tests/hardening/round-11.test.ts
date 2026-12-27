import { afterEach, describe, expect, it, vi } from 'vitest'
import { createPinia } from 'pinia'
import { render, screen, waitFor } from '@testing-library/vue'
import userEvent from '@testing-library/user-event'
import QuoteBuilder from '@/contexts/quoting/ui/QuoteBuilder.vue'
import { QUOTE_GATEWAY } from '@/contexts/quoting/application/ports'
import { createInMemoryQuoteGateway } from '@/contexts/quoting/infrastructure/in-memory-quote-gateway'
import { createQuoteBuilder } from '@/contexts/quoting/application/quote-builder'
import { newIdempotencyKey } from '@/shared/api/http'
import { customers, products } from '../fixtures/catalogue'

afterEach(() => {
  document.body.innerHTML = ''
  vi.unstubAllGlobals()
})

describe('hardening round 11: app', () => {
  it('R11-01 newIdempotencyKey relies on crypto.randomUUID, which browsers expose only in secure contexts: on the documented http://demo.test (LAMP/WAMP) it throws, so the quote builder cannot even be created', () => {
    // what Chrome/Firefox/Safari give a page on http://demo.test: crypto exists, randomUUID ([SecureContext]) does not
    // capture the real crypto first: the stub's getRandomValues must not call itself through globalThis
    const real = globalThis.crypto
    const insecureCrypto = { getRandomValues: <T extends ArrayBufferView>(a: T) => real.getRandomValues(a as unknown as Uint8Array) as unknown as T }
    vi.stubGlobal('crypto', insecureCrypto)

    let key: string | undefined
    expect(() => {
      key = newIdempotencyKey()
    }, 'idempotency key in an insecure context').not.toThrow()
    expect(key).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i)
    expect(() => createQuoteBuilder(createInMemoryQuoteGateway({ customers, products })), 'quote builder setup').not.toThrow()
  })

  it('R11-02 quote builder: after "Saved without your last change", pressing "Start over" keeps the warning about the old quote above an empty form ("Save again to create a quote that includes your change")', async () => {
    const user = userEvent.setup()
    const gateway = createInMemoryQuoteGateway({ customers, products, latency: (op) => (op === 'createQuote' ? 300 : 0) })
    render(QuoteBuilder, { global: { plugins: [createPinia()], provide: { [QUOTE_GATEWAY as symbol]: gateway } } })

    await user.type(screen.getByRole('combobox', { name: /Customer/ }), 'Salma')
    await user.click(await screen.findByRole('option', { name: /Salma Bennani/ }))
    await screen.findByRole('option', { name: /Consulting day/, hidden: true })
    await user.selectOptions(screen.getByLabelText('Product, line 1'), 'Consulting day (SRV-001)')

    await user.click(screen.getByRole('button', { name: 'Save quote' }))
    const qty = screen.getByLabelText('Quantity, line 1')
    await user.clear(qty)
    await user.type(qty, '2')
    await waitFor(() => expect(gateway.created).toHaveLength(1), { timeout: 2000 })
    await screen.findByText(/Saved without your last change/)

    await user.click(screen.getByRole('button', { name: 'Start over' }))
    expect((screen.getByLabelText('Product, line 1') as HTMLSelectElement).selectedOptions[0]?.textContent).toBe('Choose a product') // precondition: the form is blank again
    expect(screen.queryByText(/Saved without your last change/), 'stale warning about the previous quote survives Start over').toBeNull()
  })
})
