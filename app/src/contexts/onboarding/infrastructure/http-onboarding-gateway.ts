import type { HttpClient } from '@/shared/api/http'
import type { ApplicationPayload, ApplicationReceipt, OnboardingGateway } from '../application/ports'

export function createHttpOnboardingGateway(http: HttpClient): OnboardingGateway {
  return {
    async submit(application: ApplicationPayload, idempotencyKey: string) {
      const res = await http.request<{ data: ApplicationReceipt }>('/onboarding/applications', { method: 'POST', body: application, headers: { 'Idempotency-Key': idempotencyKey } })
      return res.data
    },
  }
}
