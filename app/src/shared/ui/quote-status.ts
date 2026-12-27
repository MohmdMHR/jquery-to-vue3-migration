import type { Schemas } from '@/shared/api/http'

type QuoteStatus = Schemas['QuoteStatus']

/** One place for how a quote status looks (legacy had three spellings, L-020). */
export const quoteStatusTone: Record<QuoteStatus, 'neutral' | 'info' | 'success'> = { draft: 'neutral', sent: 'info', accepted: 'success' }
