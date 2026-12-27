import { inject } from 'vue'
import { defineStore } from 'pinia'
import { createQuoteBuilder } from './quote-builder'
import { QUOTE_GATEWAY, type QuoteGateway } from './ports'

/** Pinia wrapper: one quote builder per app instance, gateway injected by the host (island or SPA). */
export const useQuoteBuilderStore = defineStore('quoting/builder', () => {
  const gateway = inject<QuoteGateway>(QUOTE_GATEWAY)
  if (!gateway) throw new Error('QuoteGateway not provided')
  return createQuoteBuilder(gateway)
})
