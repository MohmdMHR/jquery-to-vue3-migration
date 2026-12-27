import type { CustomerSummary, Product } from '@/contexts/quoting/application/ports'

export const customers: CustomerSummary[] = [
  { id: 1, name: 'Salma Bennani', company: 'Atlas Demo SARL' },
  { id: 2, name: 'Yassine Alaoui', company: 'Rif Example SA' },
  { id: 3, name: 'Nora El Fassi', company: 'Souss Sample SAS' },
]

export const products: Product[] = [
  { id: 10, sku: 'SRV-001', name: 'Consulting day', unit_price_minor: 450000, vat_rate_bps: 2000 },
  { id: 11, sku: 'TRN-001', name: 'Training seat', unit_price_minor: 120050, vat_rate_bps: 1000 },
  { id: 12, sku: 'BK-001', name: 'Printed manual', unit_price_minor: 1005, vat_rate_bps: 0 },
  { id: 13, sku: 'XSS-001', name: '<img src=x onerror="window.__pwned=1">', unit_price_minor: 100, vat_rate_bps: 2000 },
]
