import type { ParseResult } from './lib/money-format'

export interface UiSelectOption<V> {
  value: V
  label: string
  disabled?: boolean
}

export interface UiComboboxOption<V> {
  value: V
  label: string
  description?: string
}

export interface UiDataTableColumn<R> {
  key: string
  label: string
  sortable?: boolean
  align?: 'left' | 'right'
  /** Plain-text formatter. Output is rendered as text, never as HTML. */
  // Method syntax on purpose: lets a column typed for a concrete row type be passed where the
  // table is not generic-inferred (tests, stories).
  format?(row: R): string
}

export interface UiDataTableSort {
  key: string
  dir: 'asc' | 'desc'
}

export interface UiStep {
  id: string
  label: string
}

export interface UiTab {
  id: string
  label: string
  disabled?: boolean
}

export type MoneyInputError = Extract<ParseResult, { ok: false }>['error'] | 'too_high'
