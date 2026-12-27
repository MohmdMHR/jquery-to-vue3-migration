import type { Schemas } from '@/shared/api/http'

export type CustomerSummary = Schemas['CustomerSummary']
export type Product = Schemas['Product']
export type QuoteSummary = Schemas['QuoteSummary']
export type Quote = Schemas['Quote']
export type CreateQuoteCommand = Schemas['CreateQuote']

export interface Page<T> {
  data: T[]
  meta: Schemas['PageMeta']
}

export interface QuoteListParams {
  search?: string
  sort?: 'reference' | 'total_minor' | 'created_at'
  dir?: 'asc' | 'desc'
  status?: Schemas['QuoteStatus']
  page?: number
}

/** What the quoting context needs from the outside world. Implemented in infrastructure/. */
export interface QuoteGateway {
  searchCustomers(search: string, signal?: AbortSignal): Promise<CustomerSummary[]>
  listProducts(): Promise<Product[]>
  createQuote(command: CreateQuoteCommand, idempotencyKey: string): Promise<Quote>
  listQuotes(params: QuoteListParams, signal?: AbortSignal): Promise<Page<QuoteSummary>>
}

export const QUOTE_GATEWAY = Symbol('QuoteGateway')
