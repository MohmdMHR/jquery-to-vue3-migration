<script setup lang="ts" generic="Row extends Record<string, unknown>">
/**
 * Sortable, paginated data table.
 * Client mode (default): sorts and slices `rows` itself (fine for 10k rows: only one page is rendered).
 * Server mode: pass `total`; the table renders `rows` as given and emits sort/page changes.
 */
import { computed } from 'vue'

import type { UiDataTableColumn, UiDataTableSort } from '../types'

const props = withDefaults(
  defineProps<{
    rows: Row[]
    columns: UiDataTableColumn<Row>[]
    /** Required: tables need an accessible name. */
    caption: string
    captionHidden?: boolean
    rowKey: keyof Row & string
    pageSize?: number
    /** Server mode: total number of rows across all pages. */
    total?: number
    loading?: boolean
    emptyText?: string
  }>(),
  { captionHidden: false, pageSize: 20, total: undefined, loading: false, emptyText: 'No rows to show' },
)

const sort = defineModel<UiDataTableSort | null>('sort', { default: null })
const page = defineModel<number>('page', { default: 1 })

const serverMode = computed(() => props.total !== undefined)
const totalRows = computed(() => props.total ?? props.rows.length)
const pageCount = computed(() => Math.max(1, Math.ceil(totalRows.value / props.pageSize)))
const currentPage = computed(() => Math.min(Math.max(1, page.value), pageCount.value))

function compare(a: unknown, b: unknown): number {
  if (a === b) return 0
  if (a === null || a === undefined) return 1
  if (b === null || b === undefined) return -1
  if (typeof a === 'number' && typeof b === 'number') return a - b
  return String(a).localeCompare(String(b), 'fr', { numeric: true, sensitivity: 'base' })
}

const visibleRows = computed<Row[]>(() => {
  if (serverMode.value) return props.rows
  let list = props.rows
  const s = sort.value
  if (s) {
    const factor = s.dir === 'asc' ? 1 : -1
    list = [...list].sort((x, y) => factor * compare(x[s.key], y[s.key]))
  }
  const start = (currentPage.value - 1) * props.pageSize
  return list.slice(start, start + props.pageSize)
})

function ariaSort(col: UiDataTableColumn<Row>): 'ascending' | 'descending' | 'none' | undefined {
  if (!col.sortable) return undefined
  if (sort.value?.key !== col.key) return 'none'
  return sort.value.dir === 'asc' ? 'ascending' : 'descending'
}

function toggleSort(col: UiDataTableColumn<Row>): void {
  const dir = sort.value?.key === col.key && sort.value.dir === 'asc' ? 'desc' : 'asc'
  sort.value = { key: col.key, dir }
  page.value = 1
}

function cellText(row: Row, col: UiDataTableColumn<Row>): string {
  if (col.format) return col.format(row)
  const v = row[col.key]
  return v === null || v === undefined ? '' : String(v)
}

function goTo(p: number): void {
  page.value = Math.min(Math.max(1, p), pageCount.value)
}
</script>

<template>
  <div class="w-full">
    <div class="overflow-x-auto rounded-md border border-border">
      <table class="w-full border-collapse text-start text-sm" :aria-busy="loading || undefined">
        <caption :class="captionHidden ? 'sr-only' : 'px-4 py-3 text-start text-base font-semibold text-ink-900'">
          {{ caption }}
        </caption>
        <thead class="bg-surface-muted">
          <tr>
            <th
              v-for="col in columns"
              :key="col.key"
              scope="col"
              :aria-sort="ariaSort(col)"
              :class="['px-4 py-2 font-semibold text-ink-900', col.align === 'right' ? 'text-end' : 'text-start']"
            >
              <button
                v-if="col.sortable"
                type="button"
                class="inline-flex items-center gap-1 rounded-sm font-semibold"
                @click="toggleSort(col)"
              >
                {{ col.label }}
                <span aria-hidden="true">{{
                  sort?.key === col.key ? (sort.dir === 'asc' ? '▲' : '▼') : '↕'
                }}</span>
              </button>
              <template v-else>{{ col.label }}</template>
            </th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="!loading && visibleRows.length === 0">
            <td :colspan="columns.length" class="px-4 py-6 text-center text-ink-600">{{ emptyText }}</td>
          </tr>
          <tr v-for="row in visibleRows" :key="String(row[rowKey])" class="border-t border-border">
            <td
              v-for="col in columns"
              :key="col.key"
              :class="['px-4 py-2 text-ink-900', col.align === 'right' ? 'text-end tabular-nums' : '']"
            >
              <slot :name="`cell-${col.key}`" :row="row" :value="row[col.key]">{{ cellText(row, col) }}</slot>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <nav v-if="pageCount > 1" aria-label="Pagination" class="mt-3 flex items-center justify-between gap-2">
      <button
        type="button"
        class="min-h-10 rounded-md border border-border-strong px-3 disabled:opacity-60"
        :disabled="currentPage <= 1"
        aria-label="Previous page"
        @click="goTo(currentPage - 1)"
      >
        ‹ Previous
      </button>
      <p class="text-sm text-ink-700" aria-live="polite">Page {{ currentPage }} of {{ pageCount }}</p>
      <button
        type="button"
        class="min-h-10 rounded-md border border-border-strong px-3 disabled:opacity-60"
        :disabled="currentPage >= pageCount"
        aria-label="Next page"
        @click="goTo(currentPage + 1)"
      >
        Next ›
      </button>
    </nav>
  </div>
</template>
