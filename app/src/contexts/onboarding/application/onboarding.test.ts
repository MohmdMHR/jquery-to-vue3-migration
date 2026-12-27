import { describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { createOnboarding, KEY_STORAGE_KEY, STORAGE_KEY } from './onboarding'
import { ApiFailure } from '@/shared/api/http'
import type { KeyValueStore, OnboardingGateway } from './ports'

function memoryStore(): KeyValueStore & { map: Map<string, string> } {
  const map = new Map<string, string>()
  return { map, get: (k) => map.get(k) ?? null, set: (k, v) => void map.set(k, v), remove: (k) => void map.delete(k) }
}

const company = { companyName: 'Atlas Demo SARL', ice: '001234567000089', legalForm: 'SARL' }
const contact = { contactName: 'Karim Idrissi', email: 'karim@example.test', phone: '0661234567' }

function gateway(): OnboardingGateway & { calls: string[] } {
  const calls: string[] = []
  return {
    calls,
    submit: vi.fn(async (_app, key: string) => {
      calls.push(key)
      return { reference: 'ONB-000001', status: 'received' as const }
    }),
  }
}

async function toReview(o: ReturnType<typeof createOnboarding>) {
  expect(o.next(company)).toBe(true)
  expect(o.next(contact)).toBe(true)
  expect(o.next({ plan: 'business' })).toBe(true)
  await nextTick()
}

describe('onboarding application', () => {
  it('is refresh-safe: a new instance on the same storage resumes the same step', async () => {
    const store = memoryStore()
    const first = createOnboarding(gateway(), store)
    first.next(company)
    await nextTick()
    const afterRefresh = createOnboarding(gateway(), store)
    expect(afterRefresh.current.value).toBe('contact')
    expect(afterRefresh.state.value.draft.companyName).toBe('Atlas Demo SARL')
  })

  it('submits once, clears storage, emits on the bridge', async () => {
    const store = memoryStore()
    const gw = gateway()
    const o = createOnboarding(gw, store, () => 'k1')
    await toReview(o)
    const seen = vi.fn()
    window.addEventListener('bridge:onboarding:submitted', seen)
    const [a, b] = await Promise.all([o.submit({ acceptedTerms: true }), o.submit({ acceptedTerms: true })])
    expect([a, b]).toEqual([true, false])
    expect(gw.calls).toEqual(['k1'])
    expect(store.map.has(STORAGE_KEY)).toBe(false)
    expect(seen).toHaveBeenCalled()
  })

  it('requires consent on the last step', async () => {
    const o = createOnboarding(gateway(), memoryStore())
    await toReview(o)
    expect(await o.submit({ acceptedTerms: false })).toBe(false)
    expect(o.errors.value.acceptedTerms).toMatch(/accept the terms/)
  })

  it('reuses the idempotency key after a refresh during a failed submit', async () => {
    const store = memoryStore()
    let n = 0
    const failing: OnboardingGateway = {
      submit: async () => {
        throw new ApiFailure({ kind: 'network', message: 'offline' })
      },
    }
    const o = createOnboarding(failing, store, () => `key-${++n}`)
    await toReview(o)
    expect(await o.submit({ acceptedTerms: true })).toBe(false)
    expect(o.submitError.value).toMatch(/offline/i)
    expect(JSON.parse(store.get(KEY_STORAGE_KEY) ?? '{}').key).toBe('key-1')
    const gw = gateway()
    const again = createOnboarding(gw, store, () => `key-${++n}`)
    expect(again.current.value).toBe('review')
    await again.submit({ acceptedTerms: true })
    expect(gw.calls).toEqual(['key-1'])
  })

  it('sends the user back to the step a server error belongs to', async () => {
    const o = createOnboarding(
      {
        submit: async () => {
          throw new ApiFailure({ kind: 'validation', status: 422, message: 'x', fields: { email: ['Already registered'] } })
        },
      },
      memoryStore(),
    )
    await toReview(o)
    await o.submit({ acceptedTerms: true })
    expect(o.errors.value.email).toBe('Already registered')
    expect(o.current.value).toBe('contact')
  })

  it('works when storage throws (private mode)', async () => {
    const broken: KeyValueStore = {
      get: () => null,
      set: () => undefined,
      remove: () => undefined,
    }
    const o = createOnboarding(gateway(), broken)
    await toReview(o)
    expect(await o.submit({ acceptedTerms: true })).toBe(true)
  })
})
