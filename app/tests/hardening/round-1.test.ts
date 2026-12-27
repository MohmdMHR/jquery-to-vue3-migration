import { describe, expect, it, vi, afterEach } from 'vitest'
import { nextTick } from 'vue'
import { createQuoteBuilder } from '@/contexts/quoting/application/quote-builder'
import { createInMemoryQuoteGateway } from '@/contexts/quoting/infrastructure/in-memory-quote-gateway'
import { createOnboarding } from '@/contexts/onboarding/application/onboarding'
import type { KeyValueStore, OnboardingGateway } from '@/contexts/onboarding/application/ports'
import { ApiFailure, createHttpClient } from '@/shared/api/http'
import { personName } from '@/shared/domain/validation'
import { customers, products } from '../fixtures/catalogue'

afterEach(() => {
  vi.useRealTimers()
})

function builderSetup(latency = 0) {
  let k = 0
  const gateway = createInMemoryQuoteGateway({ customers, products, latency })
  const builder = createQuoteBuilder(gateway, { newKey: () => `key-${++k}` })
  return { gateway, builder }
}

async function readyBuilder(latency = 0) {
  const s = builderSetup(latency)
  await s.builder.loadProducts()
  s.builder.selectCustomer(customers[0]!)
  s.builder.addLine(10)
  return s
}

describe('hardening round 1: app', () => {
  it('R1-11 a second click on "Save quote" after the first save finished creates a duplicate quote', async () => {
    const { builder, gateway } = await readyBuilder(1)
    const first = await builder.save()
    expect(first).not.toBeNull()
    // the form still holds the same customer and lines, the button is enabled again: user clicks once more
    await builder.save()
    expect(gateway.created).toHaveLength(1)
  })

  it('R1-12 an edit made while a save is in flight is reported as "Saved" but was never sent', async () => {
    const { builder, gateway } = await readyBuilder(20)
    const uid = builder.lines.value[0]!.uid
    const pending = builder.save()
    builder.updateLine(uid, { quantity: 5 }) // user changes the quantity during the request
    await pending
    expect(gateway.created[0]!.lines[0]!.quantity).toBe(1) // what the server got
    // the builder must not claim the current (quantity 5) form is saved
    expect(builder.saved.value).toBeNull()
  })

  it('R1-13 onboarding reuses the idempotency key after the user edits the application: every retry is a 409 forever', async () => {
    const map = new Map<string, string>()
    const store: KeyValueStore = { get: (k) => map.get(k) ?? null, set: (k, v) => void map.set(k, v), remove: (k) => void map.delete(k) }
    // server emulation: same key + different body = 409; first response is lost (timeout) though the server stored it
    const seen = new Map<string, string>()
    let calls = 0
    const gw: OnboardingGateway = {
      submit: vi.fn(async (app, key) => {
        calls++
        const body = JSON.stringify(app)
        const prev = seen.get(key)
        if (prev !== undefined && prev !== body) throw new ApiFailure({ kind: 'server', status: 409, message: 'This Idempotency-Key was already used for a different application.' })
        seen.set(key, body)
        if (calls === 1) throw new ApiFailure({ kind: 'timeout' })
        return { reference: 'ONB-000002', status: 'received' as const }
      }),
    }
    let n = 0
    const o = createOnboarding(gw, store, () => `k-${++n}`)
    o.next({ companyName: 'Atlas Demo SARL', ice: '001234567000089', legalForm: 'SARL' })
    o.next({ contactName: 'Karim Idrissi', email: 'karim@example.test', phone: '0661234567' })
    o.next({ plan: 'business' })
    await nextTick()
    expect(await o.submit({ acceptedTerms: true })).toBe(false) // timeout

    // user notices a typo in the email, fixes it, and submits again
    o.visit('contact')
    o.next({ contactName: 'Karim Idrissi', email: 'karim.idrissi@example.test', phone: '0661234567' })
    o.next({ plan: 'business' })
    await nextTick()
    await o.submit({ acceptedTerms: true })
    await o.submit({ acceptedTerms: true })
    expect(o.receipt.value).not.toBeNull()
  })

  it('R1-14 http client timeout does not cover the response body: a stalled body hangs the request forever', async () => {
    vi.useFakeTimers()
    const fetchImpl = vi.fn(async () => ({ ok: true, status: 200, statusText: 'OK', json: () => new Promise(() => {}) }) as unknown as Response)
    const http = createHttpClient('/api/v1', fetchImpl)
    let outcome: string = 'pending'
    http.request('/products', { timeoutMs: 1000 }).then(
      () => (outcome = 'resolved'),
      (e: unknown) => (outcome = e instanceof ApiFailure ? e.error.kind : 'other'),
    )
    await vi.advanceTimersByTimeAsync(60_000)
    expect(outcome).toBe('timeout')
  })

  it('R1-15 personName counts UTF-16 units, not characters: a 1-character name passes the client but fails the server min:2', () => {
    // Laravel min:2 uses mb_strlen (code points); "𠮷" is one character (CJK Ext. B, used in Japanese surnames)
    expect(personName.safeParse('𠮷').success).toBe(false)
    // and a 60-character name is refused by the client although the server allows up to 100
    expect(personName.safeParse('𠮷'.repeat(60)).success).toBe(true)
  })
})
