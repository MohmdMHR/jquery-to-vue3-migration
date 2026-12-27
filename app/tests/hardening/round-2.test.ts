import { afterEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { createPinia } from 'pinia'
import { render, screen } from '@testing-library/vue'
import userEvent from '@testing-library/user-event'
import QuoteBuilder from '@/contexts/quoting/ui/QuoteBuilder.vue'
import { QUOTE_GATEWAY, type Product } from '@/contexts/quoting/application/ports'
import { createQuoteBuilder } from '@/contexts/quoting/application/quote-builder'
import { createInMemoryQuoteGateway } from '@/contexts/quoting/infrastructure/in-memory-quote-gateway'
import { createOnboarding, STORAGE_KEY } from '@/contexts/onboarding/application/onboarding'
import type { KeyValueStore, OnboardingGateway } from '@/contexts/onboarding/application/ports'
import { createPortal } from '@/contexts/customers/application/portal'
import type { PortalGateway, PortalQuote } from '@/contexts/customers/application/ports'
import { createHttpClient, ApiFailure } from '@/shared/api/http'
import { islands } from '@/islands/registry'
import { mountIsland, type Provide } from '@/islands/mount'
import { customers, products } from '../fixtures/catalogue'

afterEach(() => {
  vi.restoreAllMocks()
  document.body.innerHTML = ''
})

function memoryStore(): KeyValueStore & { map: Map<string, string> } {
  const map = new Map<string, string>()
  return { map, get: (k) => map.get(k) ?? null, set: (k, v) => void map.set(k, v), remove: (k) => void map.delete(k) }
}

function fillOnboarding(o: ReturnType<typeof createOnboarding>) {
  o.next({ companyName: 'Atlas Demo SARL', ice: '001234567000089', legalForm: 'SARL' })
  o.next({ contactName: 'Karim Idrissi', email: 'karim@example.test', phone: '0661234567' })
  o.next({ plan: 'business' })
}

describe('hardening round 2: app', () => {
  it('R2-01 quote builder: typing a two-decimal discount ("12,50") key by key empties the field and leaves an invalid discount', async () => {
    const user = userEvent.setup()
    const gateway = createInMemoryQuoteGateway({ customers, products })
    render(QuoteBuilder, { global: { plugins: [createPinia()], provide: { [QUOTE_GATEWAY as symbol]: gateway } } })
    await nextTick()
    const field = screen.getByLabelText('Quote discount %') as HTMLInputElement
    await user.clear(field)
    await user.type(field, '12,50')
    // the user typed 12,50 %: the field must keep it and the discount must be 1250 bps
    expect(field.value).toMatch(/^12[,.]50?$/)
    expect(screen.queryByText('0 to 100%, up to 2 decimals')).toBeNull()
  })

  it('R2-02 onboarding: after the receipt, the browser Back button writes the submitted application back to sessionStorage; a refresh then lets the user submit it a second time', async () => {
    const store = memoryStore()
    const submitted: string[] = []
    const gw: OnboardingGateway = {
      submit: vi.fn(async (_app, key) => {
        submitted.push(key)
        return { reference: `ONB-00000${submitted.length}`, status: 'received' as const }
      }),
    }
    let n = 0
    const o = createOnboarding(gw, store, () => `k-${++n}`)
    fillOnboarding(o)
    await nextTick()
    expect(await o.submit({ acceptedTerms: true })).toBe(true)
    await nextTick()
    expect(store.get(STORAGE_KEY)).toBeNull() // cleared on success, as intended

    // the receipt is on screen; the user presses the browser Back button: OnboardingWizard's popstate handler calls visit()
    o.visit('plan')
    await nextTick()

    // refresh: a new wizard restores from sessionStorage
    const again = createOnboarding(gw, store, () => `k-${++n}`)
    expect(again.state.value.draft).toEqual({}) // must start empty: the application was already sent
    expect(again.current.value).toBe('company')
  })

  it('R2-03 quote builder: a line whose product is no longer in the catalogue is silently dropped from the saved quote', async () => {
    let catalogue: Product[] = products
    const gateway = createInMemoryQuoteGateway({ customers, products })
    gateway.listProducts = async () => catalogue
    const b = createQuoteBuilder(gateway, { newKey: () => 'key-1' })
    await b.loadProducts()
    b.selectCustomer(customers[0]!)
    b.addLine(10)
    b.addLine(11)
    // the catalogue is loaded again (Retry / the island remounts) and product 11 is gone (deleted, or excluded for bad data, R1-04)
    catalogue = products.filter((p) => p.id !== 11)
    await b.loadProducts()

    const saved = await b.save()
    // two lines on screen: either the save is refused with a problem, or both lines are sent; never a 1-line quote
    const outcome = saved ? `saved with ${gateway.created[0]!.lines.length} line(s)` : 'refused'
    expect(['saved with 2 line(s)', 'refused']).toContain(outcome)
  })

  it('R2-04 portal: "Show more quotes" duplicates a quote when a new quote was created between pages (offset paging)', async () => {
    const q = (id: number): PortalQuote => ({ id, reference: `Q-2026-${String(id).padStart(4, '0')}`, customer_name: 'Salma Bennani', status: 'draft', total_minor: 100, created_at: '2026-12-27T10:00:00+00:00' })
    const page1 = Array.from({ length: 50 }, (_, i) => q(100 - i)) // ids 100..51
    // a staff member creates quote 101 meanwhile: page 2 now starts with the old last item of page 1
    const page2 = Array.from({ length: 50 }, (_, i) => q(51 - i)) // ids 51..2
    const gw: PortalGateway = {
      getProfile: async () => ({ id: 1, name: 'Salma Bennani', company: 'Atlas Demo SARL', email: 's@example.test', phone: '+212612345678', city: null }),
      updateProfile: async () => { throw new Error('unused') },
      listMyQuotes: async (page = 1) => (page === 1
        ? { data: page1, meta: { current_page: 1, last_page: 3, per_page: 50, total: 101 } }
        : { data: page2, meta: { current_page: 2, last_page: 3, per_page: 50, total: 101 } }),
      listNotifications: async () => [],
    }
    const p = createPortal(gw)
    await p.load()
    await p.loadMoreQuotes()
    const ids = p.quotes.value.map((x) => x.id)
    expect(new Set(ids).size).toBe(ids.length) // v-for keys by q.id: a duplicate id is a duplicate row and a Vue key clash
  })

  it('R2-05 http client: a 200 response that is not JSON (proxy / captive portal / HTML error page) resolves as null instead of a typed ApiError', async () => {
    const fetchImpl = vi.fn(async () => new Response('<html><body>Please sign in</body></html>', { status: 200, headers: { 'Content-Type': 'text/html' } }))
    const http = createHttpClient('/api/v1', fetchImpl as unknown as typeof fetch)
    await expect(http.request<{ data: unknown[] }>('/products')).rejects.toBeInstanceOf(ApiFailure)
  })

  it('R2-06 island props: loginUrl "/\\t/evil.example" passes the same-origin check but the browser strips the tab and navigates to //evil.example (incomplete fix of the round-1 lead)', () => {
    const url = '/\t/evil.example/login'
    expect(new URL(url, 'https://app.example.test').host).toBe('evil.example') // what the <a href> resolves to
    expect(islands['customer-portal'].props.safeParse({ loginUrl: url }).success).toBe(false)
  })

  it('R2-07 islands: two overlapping mount calls on the same element leave a blank island: the Vue UI is wiped, the legacy fallback is gone and the island is marked failed', async () => {
    const gateway = createInMemoryQuoteGateway({ customers, products })
    const provide: Provide = (app) => app.provide(QUOTE_GATEWAY, gateway)
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const el = document.createElement('div')
    el.dataset.island = 'quote-list'
    el.innerHTML = '<a href="/legacy/quotes">Use the classic page</a>'
    document.body.appendChild(el)
    // e.g. the island entry is included twice on a page, or a legacy script calls mountAll() again while the chunk loads
    const [a, b] = await Promise.all([mountIsland(el, provide), mountIsland(el, provide)])
    await new Promise((r) => setTimeout(r, 0))
    const usable = el.querySelector('h1')?.textContent?.includes('Quotes') || el.querySelector('a[href="/legacy/quotes"]') !== null
    try {
      a.app?.unmount()
      b.app?.unmount()
    } catch {
      /* ignore teardown */
    }
    expect(usable).toBe(true) // the user must see either the Vue list or the classic-page link
    expect(el.dataset.islandState).toBe('mounted')
  })
})
