import { ref, shallowRef, watch } from 'vue'
import { ApiFailure, describeError } from '@/shared/api/http'
import type { Page, QuoteGateway, QuoteListParams, QuoteSummary } from './ports'
import type { Schemas } from '@/shared/api/http'

/** Server-side paging, sorting and search; only the latest request may update the table. */
export function createQuoteList(gateway: QuoteGateway, debounceMs = 250) {
  const search = ref('')
  const sort = ref<{ key: NonNullable<QuoteListParams['sort']>; dir: 'asc' | 'desc' }>({ key: 'created_at', dir: 'desc' })
  const page = ref(1)
  /** Status filter; server-side so it covers every page, not only the one on screen. */
  const status = ref<Schemas['QuoteStatus'] | null>(null)
  const result = shallowRef<Page<QuoteSummary> | null>(null)
  const loading = ref(false)
  const error = ref<string | null>(null)
  let controller: AbortController | null = null
  let timer: ReturnType<typeof setTimeout> | undefined

  async function load() {
    controller?.abort()
    const c = new AbortController()
    controller = c
    loading.value = true
    error.value = null
    try {
      // the API caps search at 100 characters (R5-06)
      const term = search.value.trim().slice(0, 100) || undefined
      const res = await gateway.listQuotes({ search: term, status: status.value ?? undefined, sort: sort.value.key, dir: sort.value.dir, page: page.value }, c.signal)
      if (controller === c) result.value = res
    } catch (e) {
      if (controller === c && !(e instanceof ApiFailure && e.error.kind === 'aborted')) error.value = describeError(e)
    } finally {
      if (controller === c) loading.value = false
    }
  }

  watch(search, () => {
    clearTimeout(timer)
    // reset to page 1 inside the debounce: resetting earlier would fire an un-debounced request through the page watcher
    timer = setTimeout(() => {
      if (page.value === 1) void load()
      else page.value = 1
    }, debounceMs)
  })
  watch([sort, page], () => void load(), { deep: true })
  // a new filter starts at page 1 (one request: the page watcher fires only if the page changes)
  watch(status, () => {
    if (page.value === 1) void load()
    else page.value = 1
  })

  function dispose() {
    clearTimeout(timer)
    controller?.abort()
  }

  return { search, status, sort, page, result, loading, error, load, dispose }
}
