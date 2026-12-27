import type { CustomerSummary, Product, QuoteSummary } from '@/contexts/quoting/application/ports'
import type { Customer } from '@/contexts/customers/application/ports'
import { businessYear } from '@/shared/domain/business-time'

/** Fictional demo data for running the app without the Laravel API. */
export const demoCustomers: CustomerSummary[] = [
  'Salma Bennani|Atlas Demo SARL', 'Yassine Alaoui|Rif Example SA', 'Nora El Fassi|Souss Sample SAS', 'Karim Idrissi|Tafilalt Test AE',
  'Imane Chraibi|Oasis Fictive SARL', 'Hamza Tazi|Medina Mock SA', 'Leila Berrada|Ocean Placeholder SAS', 'Omar Kettani|Cedar Dummy SARL',
].map((s, i) => {
  const [name = '', company = ''] = s.split('|')
  return { id: i + 1, name, company }
})

export const demoProducts: Product[] = [
  { id: 1, sku: 'SRV-001', name: 'Consulting day', unit_price_minor: 450000, vat_rate_bps: 2000 },
  { id: 2, sku: 'SRV-002', name: 'Support plan (monthly)', unit_price_minor: 99000, vat_rate_bps: 2000 },
  { id: 3, sku: 'TRN-001', name: 'Training seat', unit_price_minor: 120050, vat_rate_bps: 1000 },
  { id: 4, sku: 'HOT-001', name: 'Hotel night (training)', unit_price_minor: 85000, vat_rate_bps: 1000 },
  { id: 5, sku: 'ELC-001', name: 'Energy surcharge', unit_price_minor: 3000, vat_rate_bps: 1400 },
  { id: 6, sku: 'BNK-001', name: 'Bank transfer fee', unit_price_minor: 1500, vat_rate_bps: 700 },
  { id: 7, sku: 'BK-001', name: 'Printed manual', unit_price_minor: 1005, vat_rate_bps: 0 },
  { id: 8, sku: 'XSS-001', name: '<img src=x onerror=alert("planted demo payload")>', unit_price_minor: 100, vat_rate_bps: 2000 },
]

const DAY = 86_400_000
/** Dates relative to today; references numbered per year from each date, like Quote::nextReference (R7-03). */
export const demoQuotes: QuoteSummary[] = (() => {
  const perYear = new Map<number, number>()
  return Array.from({ length: 64 }, (_, i) => {
    const created = new Date(Date.now() - (64 - i) * DAY)
    const year = businessYear(created)
    const n = (perYear.get(year) ?? 0) + 1
    perYear.set(year, n)
    return {
      id: i + 1,
      reference: `Q-${year}-${String(n).padStart(4, '0')}`,
      customer_name: demoCustomers[i % demoCustomers.length]?.name ?? '',
      status: (['draft', 'sent', 'accepted'] as const)[i % 3] ?? 'draft',
      total_minor: ((i + 3) * 104729) % 2_500_000,
      created_at: created.toISOString(),
    }
  })
})()

export const demoProfile: Customer = { id: 1, name: 'Salma Bennani', company: 'Atlas Demo SARL', email: 'salma@example.test', phone: '+212612345678', city: 'Casablanca' }
