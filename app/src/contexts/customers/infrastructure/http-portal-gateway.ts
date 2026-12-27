import type { HttpClient, Schemas } from '@/shared/api/http'
import type { Customer, PortalGateway, PortalNotification, PortalQuote, ProfileUpdate } from '../application/ports'

export function createHttpPortalGateway(http: HttpClient): PortalGateway {
  return {
    async getProfile() {
      return (await http.request<{ data: Customer }>('/portal/profile')).data
    },
    async updateProfile(input: ProfileUpdate) {
      return (await http.request<{ data: Customer }>('/portal/profile', { method: 'PUT', body: input })).data
    },
    async listMyQuotes(page = 1) {
      return http.request<{ data: PortalQuote[]; meta: Schemas['PageMeta'] }>('/portal/quotes', { query: { page } })
    },
    async listNotifications() {
      return (await http.request<{ data: PortalNotification[] }>('/portal/notifications')).data
    },
  }
}
