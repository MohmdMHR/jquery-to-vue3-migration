import { computeQuoteTotals } from '../domain/totals'
import { ApiFailure } from '@/shared/api/http'
import { businessYear } from '@/shared/domain/business-time'
import type { CreateQuoteCommand, CustomerSummary, Product, Quote, QuoteGateway, QuoteSummary } from '../application/ports'

/**
 * In-memory gateway for tests, Storybook and the static showcase demo.
 * `latency` can be a function so tests can make the FIRST search slower than
 * the second, which reproduces the legacy out-of-order race (L-009).
 */
export interface InMemoryOptions {
  customers?: CustomerSummary[]
  products?: Product[]
  quotes?: QuoteSummary[]
  latency?: number | ((op: string, arg?: unknown) => number)
  failNext?: { op: string; error: ApiFailure }
  /** clock for created_at (tests pass a fixed one) */
  now?: () => Date
}

function wait(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(new ApiFailure({ kind: 'aborted' }))
    const t = setTimeout(resolve, ms)
    signal?.addEventListener('abort', () => {
      clearTimeout(t)
      reject(new ApiFailure({ kind: 'aborted' }))
    }, { once: true })
  })
}

export function createInMemoryQuoteGateway(opts: InMemoryOptions = {}): QuoteGateway & { created: Quote[]; options: InMemoryOptions; allQuotes: () => QuoteSummary[] } {
  const customers = opts.customers ?? []
  const products = opts.products ?? []
  const quotes = [...(opts.quotes ?? [])]
  const byKey = new Map<string, Quote>()
  const nextReference = (year: number) => {
    const prefix = `Q-${year}-`
    const last = Math.max(0, ...quotes.filter((q) => q.reference.startsWith(prefix)).map((q) => Number(q.reference.slice(prefix.length))))
    return `${prefix}${String(last + 1).padStart(4, '0')}`
  }
  const bodies = new Map<string, CreateQuoteCommand>()
  const created: Quote[] = []
  const delay = (op: string, arg?: unknown) => (typeof opts.latency === 'function' ? opts.latency(op, arg) : (opts.latency ?? 0))
  const maybeFail = (op: string) => {
    if (opts.failNext?.op === op) {
      const e = opts.failNext.error
      opts.failNext = undefined
      throw e
    }
  }

  return {
    created,
    options: opts,
    allQuotes: () => [...quotes],
    async searchCustomers(search, signal) {
      await wait(delay('searchCustomers', search), signal)
      maybeFail('searchCustomers')
      const q = search.trim().toLowerCase()
      return customers.filter((c) => !q || c.name.toLowerCase().includes(q) || c.company.toLowerCase().includes(q)).slice(0, 20)
    },
    async listProducts() {
      await wait(delay('listProducts'))
      maybeFail('listProducts')
      return products
    },
    async createQuote(cmd: CreateQuoteCommand, key: string) {
      await wait(delay('createQuote'))
      maybeFail('createQuote')
      const replay = byKey.get(key)
      if (replay) {
        // same contract as the API: same key + different body = 409
        if (JSON.stringify(bodies.get(key)) !== JSON.stringify(cmd)) throw new ApiFailure({ kind: 'conflict', status: 409, message: 'Idempotency-Key reused with a different body' })
        return replay
      }
      const customer = customers.find((c) => c.id === cmd.customer_id)
      if (!customer) throw new ApiFailure({ kind: 'validation', status: 422, message: 'Invalid', fields: { customer_id: ['Unknown customer'] } })
      const lines = cmd.lines.map((l) => {
        const p = products.find((x) => x.id === l.product_id)
        if (!p) throw new ApiFailure({ kind: 'validation', status: 422, message: 'Invalid', fields: { lines: ['Unknown product'] } })
        return { p, l }
      })
      const t = computeQuoteTotals(lines.map(({ p, l }) => ({ quantity: l.quantity, unitPriceMinor: p.unit_price_minor, discountBps: l.discount_bps, vatRateBps: p.vat_rate_bps })), cmd.discount_bps)
      const createdAt = (opts.now ?? (() => new Date()))()
      const id = Math.max(0, ...quotes.map((q) => q.id)) + 1 // quotes already holds created ones (R4-03)
      const quote: Quote = {
        id,
        reference: nextReference(businessYear(createdAt)), // per-year sequence in the business timezone, like Quote::nextReference (R6-03, R7-03, R14-data-05)
        customer_id: customer.id,
        customer_name: customer.name,
        status: 'draft',
        discount_bps: cmd.discount_bps,
        subtotal_minor: t.subtotal,
        discount_minor: t.quoteDiscount,
        vat_minor: t.vat,
        total_minor: t.total,
        created_at: createdAt.toISOString(),
        lines: lines.map(({ p, l }, i) => ({
          product_id: p.id,
          description: p.name,
          quantity: l.quantity,
          unit_price_minor: p.unit_price_minor,
          discount_bps: l.discount_bps,
          vat_rate_bps: p.vat_rate_bps,
          line_total_minor: t.lines[i]?.afterLineDiscount ?? 0,
        })),
      }
      byKey.set(key, quote)
      bodies.set(key, cmd)
      created.push(quote)
      quotes.unshift(quote)
      return quote
    },
    async listQuotes(params, signal) {
      await wait(delay('listQuotes', params), signal)
      maybeFail('listQuotes')
      const q = (params.search ?? '').toLowerCase()
      const filtered = quotes.filter((x) => (!params.status || x.status === params.status) && (!q || x.reference.toLowerCase().includes(q) || x.customer_name.toLowerCase().includes(q)))
      const sort = params.sort ?? 'created_at'
      const dir = params.dir === 'asc' ? 1 : -1
      // references compare by year, then number length, then value, like the API (R6-08, R7-04); id tie-break
      const key = (q: QuoteSummary) => (sort === 'reference' ? `${q.reference.slice(2, 6)}${String(q.reference.length).padStart(3, '0')}${q.reference}` : q[sort])
      filtered.sort((a, b) => (key(a) < key(b) ? -dir : key(a) > key(b) ? dir : (a.id - b.id) * dir))
      const perPage = 20
      const page = Math.max(1, params.page ?? 1)
      const last = Math.max(1, Math.ceil(filtered.length / perPage))
      return { data: filtered.slice((page - 1) * perPage, page * perPage), meta: { current_page: page, last_page: last, per_page: perPage, total: filtered.length } }
    },
  }
}
