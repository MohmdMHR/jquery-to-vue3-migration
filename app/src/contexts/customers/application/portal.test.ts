import { describe, expect, it } from 'vitest'
import { createPortal } from './portal'
import { createInMemoryPortalGateway } from '../infrastructure/in-memory-portal-gateway'
import { ApiFailure } from '@/shared/api/http'
import type { PortalGateway } from './ports'

const profile = { id: 1, name: 'Salma Bennani', company: 'Atlas Demo SARL', email: 'salma@example.test', phone: '+212612345678', city: 'Casablanca' }

describe('customer portal', () => {
  it('loads profile and quotes in parallel', async () => {
    const p = createPortal(createInMemoryPortalGateway({ profile, quotes: [{ id: 1, reference: 'Q-2026-0001', customer_name: 'Salma', status: 'sent', total_minor: 100, created_at: '2026-12-01T00:00:00Z' }] }))
    await p.load()
    expect(p.profile.value?.name).toBe('Salma Bennani')
    expect(p.quotes.value).toHaveLength(1)
    expect(p.notifications.value).toEqual([{ id: 1, quote_reference: 'Q-2026-0001', status: 'sent', updated_at: '2026-12-01T00:00:00Z' }])
  })

  it('validates with the shared rules before calling the server, and sends E.164', async () => {
    const gw = createInMemoryPortalGateway({ profile })
    const p = createPortal(gw)
    expect(await p.save({ name: 'Salma', email: 'salma@example.test', phone: '0612345', city: '' })).toBe(false)
    expect(p.fieldErrors.value.phone).toMatch(/Moroccan number/)
    expect(gw.updates).toHaveLength(0)
    expect(await p.save({ name: ' Salma B. ', email: 'salma@example.test', phone: '06 12 34 56 78', city: '' })).toBe(true)
    expect(gw.updates[0]).toEqual({ name: 'Salma B.', email: 'salma@example.test', phone: '+212612345678', city: null })
  })

  it('shows server-side field errors when the server disagrees', async () => {
    const gw: PortalGateway = {
      getProfile: async () => profile,
      listMyQuotes: async () => ({ data: [], meta: { current_page: 1, last_page: 1, per_page: 50, total: 0 } }),
      listNotifications: async () => [],
      updateProfile: async () => {
        throw new ApiFailure({ kind: 'validation', status: 422, message: 'x', fields: { email: ['This email is already used.'] } })
      },
    }
    const p = createPortal(gw)
    expect(await p.save({ name: 'Salma', email: 'taken@example.test', phone: '0612345678' })).toBe(false)
    expect(p.fieldErrors.value.email).toBe('This email is already used.')
  })

  it('pages through all my quotes instead of cutting them off (R1-20)', async () => {
    const many = Array.from({ length: 101 }, (_, i) => ({ id: i + 1, reference: `Q-2026-${String(i + 1).padStart(4, '0')}`, customer_name: 'Salma', status: 'sent' as const, total_minor: 100, created_at: '2026-12-01T00:00:00Z' }))
    const p = createPortal(createInMemoryPortalGateway({ profile, quotes: many }))
    await p.load()
    expect(p.quotes.value).toHaveLength(50)
    await p.loadMoreQuotes()
    await p.loadMoreQuotes()
    await p.loadMoreQuotes()
    expect(p.quotes.value).toHaveLength(101)
    expect(p.quotesPage.value).toEqual({ current: 3, last: 3, total: 101 })
  })

  it('flags an expired session instead of a generic error', async () => {
    const gw: PortalGateway = {
      getProfile: async () => {
        throw new ApiFailure({ kind: 'unauthenticated', status: 401 })
      },
      listMyQuotes: async () => ({ data: [], meta: { current_page: 1, last_page: 1, per_page: 50, total: 0 } }),
      listNotifications: async () => [],
      updateProfile: async () => profile,
    }
    const p = createPortal(gw)
    await p.load()
    expect(p.sessionExpired.value).toBe(true)
  })

  it('ignores a second save while the first is in flight', async () => {
    const gw = createInMemoryPortalGateway({ profile, latency: 10 })
    const p = createPortal(gw)
    const input = { name: 'Salma', email: 'salma@example.test', phone: '0612345678' }
    const [a, b] = await Promise.all([p.save(input), p.save(input)])
    expect([a, b]).toEqual([true, false])
    expect(gw.updates).toHaveLength(1)
  })
})
