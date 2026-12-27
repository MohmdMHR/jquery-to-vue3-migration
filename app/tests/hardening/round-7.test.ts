import { afterEach, describe, expect, it, vi } from 'vitest'
import { createInMemoryQuoteGateway } from '@/contexts/quoting/infrastructure/in-memory-quote-gateway'
import { QUOTE_GATEWAY, type QuoteSummary } from '@/contexts/quoting/application/ports'
import { createPinia } from 'pinia'
import { render, screen } from '@testing-library/vue'
import userEvent from '@testing-library/user-event'
import QuoteBuilder from '@/contexts/quoting/ui/QuoteBuilder.vue'
import { customers, products } from '../fixtures/catalogue'

afterEach(() => {
  document.body.innerHTML = ''
  vi.useRealTimers()
  vi.resetModules()
})

describe('hardening round 7: app', () => {
  it('R7-03 live demo from January 2027: the seeded demo quotes are dated 2027 but numbered "Q-2026-…" (R6-03 fixed only newly created quotes)', async () => {
    // the showcase demo is a static deploy: demo-data.ts dates its quotes relative to today
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2027-03-01T10:00:00Z'))
    vi.resetModules()
    const { createDemoGateways } = await import('@/standalone/demo-gateways')
    const demo = createDemoGateways(0)

    const wrong = demo.quotes
      .allQuotes()
      .filter((q) => q.reference.slice(2, 6) !== String(new Date(q.created_at).getUTCFullYear()))
      .map((q) => `${q.reference} created ${q.created_at.slice(0, 10)}`)
    expect(wrong, 'reference year must be the creation year, like Quote::nextReference').toEqual([])
  })

  it('R7-04 demo quote list, "Reference, newest first" across a year boundary: Q-2026-10000 is listed above every 2027 quote (R6-08 length-first sort ignores the year)', async () => {
    const row = (id: number, reference: string): QuoteSummary => ({ id, reference, customer_name: 'Demo', status: 'draft', total_minor: 0, created_at: '2026-06-01T00:00:00Z' })
    const gateway = createInMemoryQuoteGateway({ quotes: [row(1, 'Q-2026-9999'), row(2, 'Q-2026-10000'), row(3, 'Q-2027-0001'), row(4, 'Q-2027-0002')] })
    const page = await gateway.listQuotes({ sort: 'reference', dir: 'desc', page: 1 })
    expect(page.data.map((q) => q.reference)).toEqual(['Q-2027-0002', 'Q-2027-0001', 'Q-2026-10000', 'Q-2026-9999'])
  })
  it('R7-07 quote builder "Start over": the customer is cleared but the Customer field still shows the previous customer\'s name', async () => {
    const user = userEvent.setup()
    const gateway = createInMemoryQuoteGateway({ customers, products })
    render(QuoteBuilder, { global: { plugins: [createPinia()], provide: { [QUOTE_GATEWAY as symbol]: gateway } } })

    const box = screen.getByRole('combobox', { name: /Customer/ }) as HTMLInputElement
    await user.type(box, 'Salma')
    await user.click(await screen.findByRole('option', { name: /Salma Bennani/ }))
    expect(box.value).toBe('Salma Bennani')

    await user.click(screen.getByRole('button', { name: 'Start over' }))
    // the draft no longer has a customer: Save now says "Choose a customer." under a field that names one
    await user.click(screen.getByRole('button', { name: 'Save quote' }))
    await screen.findByText('Choose a customer.')
    expect(box.value, 'field shows a customer the quote does not have').toBe('')
  })
})
