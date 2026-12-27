import type { Customer, PortalGateway, PortalQuote, ProfileUpdate } from '../application/ports'

/** `quotes` may be a function so the demo portal reads the same live list the quote builder writes to. */
export function createInMemoryPortalGateway(seed: { profile: Customer; quotes?: PortalQuote[] | (() => PortalQuote[]); latency?: number }): PortalGateway & { updates: ProfileUpdate[] } {
  let profile = { ...seed.profile }
  const updates: ProfileUpdate[] = []
  const wait = () => new Promise((r) => setTimeout(r, seed.latency ?? 0))
  return {
    updates,
    async getProfile() {
      await wait()
      return { ...profile } // a fresh object, like a real HTTP response
    },
    async updateProfile(input) {
      await wait()
      updates.push(input)
      profile = { ...profile, ...input, city: input.city ?? null }
      return profile
    },
    async listMyQuotes(page = 1) {
      await wait()
      const all = typeof seed.quotes === 'function' ? seed.quotes() : (seed.quotes ?? [])
      const perPage = 50
      return { data: all.slice((page - 1) * perPage, page * perPage), meta: { current_page: page, last_page: Math.max(1, Math.ceil(all.length / perPage)), per_page: perPage, total: all.length } }
    },
    async listNotifications() {
      await wait()
      return (typeof seed.quotes === 'function' ? seed.quotes() : (seed.quotes ?? [])).slice(0, 5).map((q) => ({ id: q.id, quote_reference: q.reference, status: q.status, updated_at: q.created_at }))
    },
  }
}
