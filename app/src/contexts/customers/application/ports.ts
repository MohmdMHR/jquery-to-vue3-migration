import type { Schemas } from '@/shared/api/http'

export type Customer = Schemas['Customer']
export type PortalQuote = Schemas['QuoteSummary']
export type ProfileUpdate = Schemas['ProfileUpdate']
export type PortalNotification = Schemas['Notification']

export interface PortalGateway {
  getProfile(): Promise<Customer>
  updateProfile(input: ProfileUpdate): Promise<Customer>
  listMyQuotes(page?: number): Promise<{ data: PortalQuote[]; meta: Schemas['PageMeta'] }>
  listNotifications(): Promise<PortalNotification[]>
}

export const PORTAL_GATEWAY = Symbol('PortalGateway')
