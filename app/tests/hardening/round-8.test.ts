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

describe('hardening round 8: app', () => {
  it('R8-03 quote builder: after a server 422, any edit clears every highlight (R4-02) but the alert keeps saying "check the highlighted fields", so the error that is still there (the customer) is no longer shown anywhere (R3-03 regression)', async () => {
    const user = userEvent.setup()
    const reason = 'The selected customer id is invalid.' // e.g. the customer was removed after it was picked
    const gateway = createInMemoryQuoteGateway({
      customers,
      products,
      failNext: { op: 'createQuote', error: new ApiFailure({ kind: 'validation', status: 422, message: reason, fields: { customer_id: [reason] } }) },
    })
    render(QuoteBuilder, { global: { plugins: [createPinia()], provide: { [QUOTE_GATEWAY as symbol]: gateway } } })

    await user.type(screen.getByRole('combobox', { name: /Customer/ }), 'Salma')
    await user.click(await screen.findByRole('option', { name: /Salma Bennani/ }))
    await screen.findByRole('option', { name: /Consulting day/, hidden: true })
    await user.selectOptions(screen.getByLabelText('Product, line 1'), 'Consulting day (SRV-001)')
    await user.click(screen.getByRole('button', { name: 'Save quote' }))
    expect(await screen.findByText(reason)).toBeTruthy()
    expect(screen.getByRole('combobox', { name: /Customer/ }).getAttribute('aria-invalid')).toBe('true')

    // an unrelated edit: the quantity of line 1 (the customer is untouched and still refused by the server)
    const qty = screen.getByLabelText('Quantity, line 1')
    await user.clear(qty)
    await user.type(qty, '2')

    // if the page still tells the user to look at highlighted fields, at least one must be highlighted
    const pointsAtHighlights = screen.queryByText('Please check the highlighted fields.') !== null
    const highlighted = document.querySelector('[aria-invalid="true"]') !== null
    expect({ pointsAtHighlights, highlighted }, 'alert points at highlighted fields, none is highlighted').not.toEqual({ pointsAtHighlights: true, highlighted: false })
  })
})
