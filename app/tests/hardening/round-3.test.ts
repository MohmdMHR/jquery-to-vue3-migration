import { afterEach, describe, expect, it } from 'vitest'
import { createPinia } from 'pinia'
import { render, screen } from '@testing-library/vue'
import userEvent from '@testing-library/user-event'
import QuoteBuilder from '@/contexts/quoting/ui/QuoteBuilder.vue'
import { QUOTE_GATEWAY } from '@/contexts/quoting/application/ports'
import { createInMemoryQuoteGateway } from '@/contexts/quoting/infrastructure/in-memory-quote-gateway'
import { ApiFailure } from '@/shared/api/http'
import { customers, products } from '../fixtures/catalogue'

afterEach(() => {
  document.body.innerHTML = ''
})

describe('hardening round 3: app', () => {
  it('R3-03 quote builder: a server 422 says "check the highlighted fields" but nothing is highlighted and the server reason is never shown', async () => {
    const user = userEvent.setup()
    const serverReason = 'This product has an unsupported VAT rate and cannot be quoted.'
    // e.g. a legacy screen changed the product's VAT rate after the catalogue was loaded (R1-04 path)
    const gateway = createInMemoryQuoteGateway({
      customers,
      products,
      failNext: { op: 'createQuote', error: new ApiFailure({ kind: 'validation', status: 422, message: serverReason, fields: { 'lines.0.product_id': [serverReason] } }) },
    })
    render(QuoteBuilder, { global: { plugins: [createPinia()], provide: { [QUOTE_GATEWAY as symbol]: gateway } } })

    const box = screen.getByRole('combobox', { name: /Customer/ })
    await user.type(box, 'Salma')
    await user.click(await screen.findByRole('option', { name: /Salma Bennani/ }))
    await screen.findByRole('option', { name: /Consulting day/, hidden: true })
    await user.selectOptions(screen.getByLabelText('Product, line 1'), 'Consulting day (SRV-001)')
    await user.click(screen.getByRole('button', { name: 'Save quote' }))

    expect(await screen.findByText('Please check the highlighted fields.')).toBeTruthy()
    // the user is told to look at highlighted fields: at least one must be highlighted, with the reason
    expect(document.querySelector('[aria-invalid="true"]')).not.toBeNull()
    expect(screen.queryByText(serverReason)).not.toBeNull()
  })
})
