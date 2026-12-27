import { computed, ref, shallowRef } from 'vue'
import { computeQuoteTotals, LIMITS, type LineTotals, type QuoteTotals } from '../domain/totals'
import { MoneyError } from '@/shared/domain/money'
import { ApiFailure, describeError, newIdempotencyKey } from '@/shared/api/http'
import { emit } from '@/shared/bridge/event-bridge'
import type { CustomerSummary, Product, Quote, QuoteGateway } from './ports'

export interface DraftLine {
  uid: number
  productId: number | null
  quantity: number
  discountBps: number
}

export interface QuoteBuilderDeps {
  newKey?: () => string
  onSaved?: (q: Quote) => void
}

/**
 * Quote builder use cases. Plain Vue reactivity so it is testable without a
 * component; the Pinia store wraps it (quote-builder.store.ts).
 *
 * Fixes vs legacy: state lives here, not in the DOM; totals come from the pure
 * domain; customer search is latest-wins with abort; products load once;
 * save is guarded against double submit and is idempotent on retry.
 */
export function createQuoteBuilder(gateway: QuoteGateway, deps: QuoteBuilderDeps = {}) {
  const newKey = deps.newKey ?? newIdempotencyKey
  let uidSeq = 0

  const products = shallowRef<Product[]>([])
  const productsById = computed(() => new Map(products.value.map((p) => [p.id, p])))
  const productsError = ref<string | null>(null)

  const customer = ref<CustomerSummary | null>(null)
  const customerOptions = ref<CustomerSummary[]>([])
  const customerLoading = ref(false)
  const customerError = ref<string | null>(null)
  let searchSeq = 0
  let searchController: AbortController | null = null

  const lines = ref<DraftLine[]>([])
  const quoteDiscountBps = ref(0)
  const saving = ref(false)
  const saveError = ref<string | null>(null)
  const fieldErrors = ref<Record<string, string[]>>({})
  const saved = ref<Quote | null>(null)
  /** Saved, but without an edit made during the request (R10-01): a warning, not an error. */
  const savedStale = ref<Quote | null>(null)
  let idempotencyKey = newKey()
  /** Bumped on every edit, so a save can tell whether the form changed while it was in flight (R1-12). */
  let version = 0

  /**
   * Any edit makes it a different request: new key. Without an edit the key is
   * kept, even after a successful save, so clicking Save again replays the same
   * quote instead of creating a duplicate (R1-11).
   */
  function touched() {
    idempotencyKey = newKey()
    version++
    saved.value = null
    // server errors describe the request that was sent; after an edit they are stale and keyed by old positions (R4-02),
    // and so is the alert that points at them (R8-03). Saving again re-checks everything.
    fieldErrors.value = {}
    saveError.value = null
  }

  async function loadProducts() {
    productsError.value = null
    try {
      products.value = await gateway.listProducts()
    } catch (e) {
      productsError.value = describeError(e)
    }
  }

  async function searchCustomers(query: string) {
    const seq = ++searchSeq
    searchController?.abort()
    const controller = new AbortController()
    searchController = controller
    customerLoading.value = true
    customerError.value = null
    try {
      const result = await gateway.searchCustomers(query.slice(0, 100), controller.signal)
      if (seq === searchSeq) customerOptions.value = result // stale responses are dropped
    } catch (e) {
      if (seq === searchSeq && !(e instanceof ApiFailure && e.error.kind === 'aborted')) customerError.value = describeError(e)
    } finally {
      if (seq === searchSeq) customerLoading.value = false
    }
  }

  function selectCustomer(c: CustomerSummary | null) {
    customer.value = c
    touched()
    if (c) emit('customer:selected', { id: c.id, name: c.name })
  }

  function addLine(productId: number | null = null) {
    if (lines.value.length >= LIMITS.maxLines) return false
    lines.value.push({ uid: ++uidSeq, productId, quantity: 1, discountBps: 0 })
    touched()
    return true
  }

  function updateLine(uid: number, patch: Partial<Omit<DraftLine, 'uid'>>) {
    const line = lines.value.find((l) => l.uid === uid)
    if (!line) return
    Object.assign(line, patch)
    touched()
  }

  function removeLine(uid: number) {
    lines.value = lines.value.filter((l) => l.uid !== uid)
    touched()
  }

  function setQuoteDiscount(bps: number) {
    quoteDiscountBps.value = bps
    touched()
  }

  /** Lines that refer to a known product, ready for the domain. */
  const pricedLines = computed(() =>
    lines.value.flatMap((l) => {
      const p = l.productId === null ? undefined : productsById.value.get(l.productId)
      return p ? [{ line: l, product: p }] : []
    }),
  )

  const totals = computed<{ ok: true; value: QuoteTotals } | { ok: false; message: string }>(() => {
    try {
      return {
        ok: true,
        value: computeQuoteTotals(
          pricedLines.value.map(({ line, product }) => ({ quantity: line.quantity, unitPriceMinor: product.unit_price_minor, discountBps: line.discountBps, vatRateBps: product.vat_rate_bps })),
          quoteDiscountBps.value,
        ),
      }
    } catch (e) {
      return { ok: false, message: e instanceof MoneyError ? e.message : 'Invalid quote' }
    }
  })

  /** Per-line figures for display, keyed by line uid (never by DOM position). */
  const lineTotalsByUid = computed(() => {
    const map = new Map<number, LineTotals>()
    const t = totals.value
    if (t.ok) pricedLines.value.forEach(({ line }, i) => {
      const lt = t.value.lines[i]
      if (lt) map.set(line.uid, lt)
    })
    return map
  })

  const problems = computed(() => {
    const list: string[] = []
    if (!customer.value) list.push('Choose a customer.')
    if (lines.value.length === 0) list.push('Add at least one line.')
    if (lines.value.some((l) => l.productId === null)) list.push('Every line needs a product.')
    // a product that vanished from a reloaded catalogue must not silently drop its line (R2-03)
    lines.value.forEach((l, i) => {
      if (l.productId !== null && products.value.length > 0 && !productsById.value.has(l.productId)) list.push(`Line ${i + 1}: this product is no longer available. Choose another one.`)
    })
    if (!totals.value.ok) list.push(totals.value.message)
    return list
  })

  const canSave = computed(() => problems.value.length === 0 && !saving.value)

  async function save(): Promise<Quote | null> {
    if (saving.value) return null // double-submit guard (legacy L-013)
    if (problems.value.length > 0) {
      saveError.value = problems.value.join(' ')
      return null
    }
    const c = customer.value
    if (!c) return null
    saving.value = true
    saveError.value = null
    savedStale.value = null
    fieldErrors.value = {}
    const keyForThisAttempt = idempotencyKey
    const versionAtStart = version
    try {
      const quote = await gateway.createQuote(
        {
          customer_id: c.id,
          discount_bps: quoteDiscountBps.value,
          lines: pricedLines.value.map(({ line, product }) => ({ product_id: product.id, quantity: line.quantity, discount_bps: line.discountBps })),
        },
        keyForThisAttempt,
      )
      if (version === versionAtStart) {
        saved.value = quote
      } else {
        // the form changed during the request: the server has the old version, say so (R1-12, R10-01)
        savedStale.value = quote
      }
      emit('quote:saved', { id: quote.id, reference: quote.reference, totalMinor: quote.total_minor })
      deps.onSaved?.(quote)
      return quote
    } catch (e) {
      // keep the same key: retrying the exact same payload cannot create a duplicate
      if (version !== versionAtStart) {
        // the form changed while the request was in flight: positional server errors would land on the wrong lines (R9-02)
        saveError.value = 'Not saved, and the quote changed while saving. Check it and save again.'
      } else {
        saveError.value = describeError(e)
        if (e instanceof ApiFailure && e.error.kind === 'validation') fieldErrors.value = e.error.fields
      }
      return null
    } finally {
      saving.value = false
    }
  }

  function reset() {
    savedStale.value = null // a "saved without your change" note is about the old form (R11-02)
    customer.value = null
    lines.value = []
    quoteDiscountBps.value = 0
    saveError.value = null
    fieldErrors.value = {}
    touched()
  }

  return {
    // state
    products, productsById, productsError, customer, customerOptions, customerLoading, customerError,
    lines, quoteDiscountBps, saving, saveError, fieldErrors, saved, savedStale,
    // derived
    totals, lineTotalsByUid, problems, canSave,
    // actions
    loadProducts, searchCustomers, selectCustomer, addLine, updateLine, removeLine, setQuoteDiscount, save, reset,
    /** test hook */
    currentKey: () => idempotencyKey,
  }
}

export type QuoteBuilder = ReturnType<typeof createQuoteBuilder>
