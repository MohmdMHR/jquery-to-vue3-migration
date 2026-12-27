import type { App } from 'vue'
import { QUOTE_GATEWAY } from '@/contexts/quoting/application/ports'
import { PORTAL_GATEWAY } from '@/contexts/customers/application/ports'
import { ONBOARDING_GATEWAY } from '@/contexts/onboarding/application/ports'
import { createInMemoryQuoteGateway } from '@/contexts/quoting/infrastructure/in-memory-quote-gateway'
import { createInMemoryPortalGateway } from '@/contexts/customers/infrastructure/in-memory-portal-gateway'
import { demoCustomers, demoProducts, demoProfile, demoQuotes } from './demo-data'

/** In-memory wiring for the public demo. One function so tests check exactly what the demo runs. */
export function createDemoGateways(latency = 250) {
  const quotes = createInMemoryQuoteGateway({ customers: demoCustomers, products: demoProducts, quotes: demoQuotes, latency })
  // the demo portal shows only the signed-in customer's quotes, newest first, from the same live list (R5-03)
  const mine = () => quotes.allQuotes().filter((q) => q.customer_name === demoProfile.name).sort((a, b) => (a.created_at < b.created_at ? 1 : -1))
  const portal = createInMemoryPortalGateway({ profile: demoProfile, quotes: mine, latency })
  const onboarding = {
    submit: async () => {
      await new Promise((r) => setTimeout(r, latency))
      return { reference: `ONB-${String(Math.floor(Math.random() * 1e6)).padStart(6, '0')}`, status: 'received' as const }
    },
  }
  return {
    quotes,
    portal,
    onboarding,
    provide(app: App) {
      app.provide(QUOTE_GATEWAY, quotes)
      app.provide(PORTAL_GATEWAY, portal)
      app.provide(ONBOARDING_GATEWAY, onboarding)
    },
  }
}
