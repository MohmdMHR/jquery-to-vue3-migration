import { z } from 'zod'
import type { Component } from 'vue'

/**
 * Every island a Blade page may mount: a lazy component and a Zod schema for
 * its data-props. Unknown names or invalid props never mount (the legacy
 * fallback markup stays), so a typo in Blade cannot break a page.
 */
export const islands = {
  'quote-builder': { load: () => import('@/contexts/quoting/ui/QuoteBuilder.vue'), props: z.object({}).strict() },
  'quote-list': { load: () => import('@/contexts/quoting/ui/QuoteList.vue'), props: z.object({}).strict() },
  // eslint-disable-next-line no-control-regex -- rejecting control characters is the point (R2-06)
  'customer-portal': { load: () => import('@/contexts/customers/ui/CustomerPortal.vue'), props: z.object({ loginUrl: z.string().regex(/^\/(?![/\\])[^\s\u0000-\u001f\u007f]*$/, 'same-origin path only, no whitespace or control characters').optional() }).strict() },
  onboarding: { load: () => import('@/contexts/onboarding/ui/OnboardingWizard.vue'), props: z.object({ syncHistory: z.boolean().optional() }).strict() },
} satisfies Record<string, { load: () => Promise<{ default: Component }>; props: z.ZodType }>

export type IslandName = keyof typeof islands

export function isIslandName(name: string): name is IslandName {
  return Object.hasOwn(islands, name)
}
