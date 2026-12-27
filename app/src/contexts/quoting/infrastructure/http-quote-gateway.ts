import type { HttpClient } from '@/shared/api/http'
import type { CreateQuoteCommand, CustomerSummary, Page, Product, Quote, QuoteGateway, QuoteListParams, QuoteSummary } from '../application/ports'

export function createHttpQuoteGateway(http: HttpClient): QuoteGateway {
  return {
    async searchCustomers(search, signal) {
      const res = await http.request<Page<CustomerSummary>>('/customers', { query: { search }, signal })
      return res.data
    },
    async listProducts() {
      return (await http.request<{ data: Product[] }>('/products')).data
    },
    async createQuote(command: CreateQuoteCommand, idempotencyKey: string) {
      const res = await http.request<{ data: Quote }>('/quotes', { method: 'POST', body: command, headers: { 'Idempotency-Key': idempotencyKey } })
      return res.data
    },
    async listQuotes(params: QuoteListParams, signal?: AbortSignal) {
      return http.request<Page<QuoteSummary>>('/quotes', { query: { ...params }, signal })
    },
  }
}
