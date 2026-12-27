import { describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { createQuoteList } from './quote-list'
import { createInMemoryQuoteGateway } from '../infrastructure/in-memory-quote-gateway'
import type { QuoteSummary } from './ports'

const quotes: QuoteSummary[] = Array.from({ length: 45 }, (_, i) => ({
  id: i + 1,
  reference: `Q-2026-${String(i + 1).padStart(4, '0')}`,
  customer_name: i % 2 ? 'Salma Bennani' : 'Karim Idrissi',
  status: 'draft',
  total_minor: (i * 7919) % 100000,
  created_at: new Date(Date.UTC(2026, 0, 1 + i)).toISOString(),
}))

describe('quote list', () => {
  it('pages and sorts on the server side', async () => {
    const list = createQuoteList(createInMemoryQuoteGateway({ quotes }), 0)
    await list.load()
    expect(list.result.value?.meta.total).toBe(45)
    list.sort.value = { key: 'total_minor', dir: 'asc' }
    list.page.value = 3
    await vi.waitFor(() => expect(list.result.value?.meta.current_page).toBe(3))
    expect(list.result.value?.data).toHaveLength(5)
  })

  it('debounces search, resets to page 1 and keeps only the latest answer', async () => {
    vi.useFakeTimers()
    const gw = createInMemoryQuoteGateway({ quotes })
    const spy = vi.spyOn(gw, 'listQuotes')
    const list = createQuoteList(gw, 250)
    list.page.value = 2
    await nextTick()
    spy.mockClear()
    for (const ch of ['s', 'sa', 'sal', 'salma']) {
      list.search.value = ch
      await nextTick()
    }
    await vi.advanceTimersByTimeAsync(300)
    vi.useRealTimers()
    await vi.waitFor(() => expect(list.loading.value).toBe(false))
    expect(spy.mock.calls.filter(([p]) => p.search === 'salma')).toHaveLength(1)
    expect(spy.mock.calls.some(([p]) => p.search === 's')).toBe(false)
    expect(list.page.value).toBe(1)
    expect(list.result.value?.data.every((q) => q.customer_name === 'Salma Bennani')).toBe(true)
    list.dispose()
  })

  it('filters by status on the server, across every page, and goes back to page 1', async () => {
    const gw = createInMemoryQuoteGateway({ quotes: quotes.map((q, i) => ({ ...q, status: (['draft', 'sent', 'accepted'] as const)[i % 3] ?? 'draft' })) })
    const spy = vi.spyOn(gw, 'listQuotes')
    const list = createQuoteList(gw, 0)
    await list.load()
    list.page.value = 2
    await vi.waitFor(() => expect(list.result.value?.meta.current_page).toBe(2))
    spy.mockClear()
    list.status.value = 'accepted'
    await vi.waitFor(() => expect(list.result.value?.meta.total).toBe(15))
    expect(list.page.value).toBe(1)
    expect(list.result.value?.data.every((q) => q.status === 'accepted')).toBe(true)
    expect(spy.mock.calls.at(-1)?.[0]).toMatchObject({ status: 'accepted', page: 1 })
    list.dispose()
  })
})
