import type { Schemas } from '@/shared/api/http'

export type ApplicationReceipt = Schemas['ApplicationReceipt']
export type ApplicationPayload = Schemas['ApplicationCreate']

export interface OnboardingGateway {
  submit(application: ApplicationPayload, idempotencyKey: string): Promise<ApplicationReceipt>
}

/** sessionStorage in the browser, a Map in tests. */
export interface KeyValueStore {
  get(key: string): string | null
  set(key: string, value: string): void
  remove(key: string): void
}

export const ONBOARDING_GATEWAY = Symbol('OnboardingGateway')
