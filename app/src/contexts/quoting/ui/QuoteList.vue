<script setup lang="ts">
import { quoteStatusTone as tone } from '@/shared/ui/quote-status'
import { computed, inject, onBeforeUnmount, onMounted, watch } from 'vue'
import { UiAlert, UiBadge, UiDataTable, UiFormField, UiInput, UiSelect, type UiDataTableColumn, type UiDataTableSort, type UiSelectOption } from '@demo/ui'
import type { Schemas } from '@/shared/api/http'
import Money from '@/shared/ui/Money.vue'
import { formatBusinessDate } from '@/shared/domain/business-time'
import { on } from '@/shared/bridge/event-bridge'
import { createQuoteList } from '../application/quote-list'
import { QUOTE_GATEWAY, type QuoteGateway, type QuoteSummary } from '../application/ports'

const gateway = inject<QuoteGateway>(QUOTE_GATEWAY)
if (!gateway) throw new Error('QuoteGateway not provided')
const list = createQuoteList(gateway)

const columns: UiDataTableColumn<QuoteSummary>[] = [
  { key: 'reference', label: 'Reference', sortable: true },
  { key: 'customer_name', label: 'Customer' },
  { key: 'status', label: 'Status' },
  { key: 'total_minor', label: 'Total', sortable: true, align: 'right' },
  { key: 'created_at', label: 'Created', sortable: true, format: (r) => formatBusinessDate(r.created_at) },
]

const sortModel = computed<UiDataTableSort | null>({
  get: () => list.sort.value,
  set: (s) => {
    if (s && (s.key === 'reference' || s.key === 'total_minor' || s.key === 'created_at')) list.sort.value = { key: s.key, dir: s.dir }
  },
})

// one list, typed by the contract: a misspelt status is a compile error, not a silent bug (legacy L-020)
const STATUSES: readonly Schemas['QuoteStatus'][] = ['draft', 'sent', 'accepted']
const statusOptions: UiSelectOption<Schemas['QuoteStatus'] | 'all'>[] = [
  { value: 'all', label: 'All statuses' },
  ...STATUSES.map((s) => ({ value: s, label: s[0]?.toUpperCase() + s.slice(1) })),
]
/** "all" in the select = no filter in the request */
const statusModel = computed({
  get: () => list.status.value ?? 'all',
  set: (v: Schemas['QuoteStatus'] | 'all' | null) => (list.status.value = v && v !== 'all' ? v : null),
})
const isStatus = (v: string | null): v is Schemas['QuoteStatus'] => v !== null && (STATUSES as readonly string[]).includes(v)

/** The filter lives in the URL (?status=sent): reload and shared links keep it; unknown values are ignored. */
function syncUrl(value: Schemas['QuoteStatus'] | null) {
  const params = new URLSearchParams(location.search)
  if (value) params.set('status', value)
  else params.delete('status')
  const query = params.toString()
  history.replaceState(history.state, '', `${location.pathname}${query ? `?${query}` : ''}${location.hash}`)
}
const fromUrl = new URLSearchParams(location.search).get('status')
if (isStatus(fromUrl)) list.status.value = fromUrl
watch(list.status, syncUrl)

const resultSummary = computed(() => {
  const total = list.result.value?.meta.total
  return total === undefined ? '' : `${total} ${total === 1 ? 'quote' : 'quotes'}${list.status.value ? ` with status ${list.status.value}` : ''}`
})

let off: (() => void) | undefined
onMounted(() => {
  void list.load()
  off = on('quote:saved', () => void list.load()) // a quote saved anywhere on the page refreshes the list
})
onBeforeUnmount(() => {
  off?.()
  list.dispose()
})
</script>

<template>
  <section aria-labelledby="ql-title" class="mx-auto flex max-w-5xl flex-col gap-4">
    <h1 id="ql-title" class="text-2xl font-semibold text-ink-900">Quotes</h1>
    <UiFormField v-slot="{ id, describedBy }" label="Search quotes" hint="Reference or customer name">
      <UiInput :id="id" v-model="list.search.value" type="search" maxlength="100" :described-by="describedBy" />
    </UiFormField>
    <UiFormField v-slot="{ id, describedBy }" label="Status">
      <UiSelect :id="id" v-model="statusModel" :options="statusOptions" :described-by="describedBy" />
    </UiFormField>
    <p class="sr-only" aria-live="polite">{{ resultSummary }}</p>
    <UiAlert v-if="list.error.value" tone="danger" title="Could not load quotes" live>{{ list.error.value }}</UiAlert>
    <UiDataTable
      v-model:sort="sortModel"
      v-model:page="list.page.value"
      :rows="list.result.value?.data ?? []"
      :columns="columns"
      caption="Quotes, newest first unless sorted"
      row-key="id"
      :page-size="20"
      :total="list.result.value?.meta.total ?? 0"
      :loading="list.loading.value"
      empty-text="No quotes match this search."
    >
      <template #cell-status="{ row }"><UiBadge :tone="tone[row.status]">{{ row.status }}</UiBadge></template>
      <template #cell-total_minor="{ row }"><Money :minor="row.total_minor" /></template>
    </UiDataTable>
  </section>
</template>
