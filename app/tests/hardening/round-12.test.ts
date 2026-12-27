import { afterEach, describe, expect, it, vi } from 'vitest'
import { mountIsland } from '@/islands/mount'

afterEach(() => {
  document.body.innerHTML = ''
  vi.restoreAllMocks()
})

describe('hardening round 12: app', () => {
  it('R12-01 islands: when the component throws during setup (as the quote builder did on http://demo.test in R11-01, or here: no gateway wired), mountIsland reports "mounted", the legacy fallback link is already gone and the island is blank; the "mount failed" fallback branch can never run because app.config.errorHandler swallows the error', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const el = document.createElement('div')
    el.dataset.island = 'quote-builder'
    el.innerHTML = '<p>Loading… If nothing appears, <a href="/legacy/quotes/create">use the classic page</a>.</p>'
    document.body.appendChild(el)

    // a provide that wires nothing: QuoteBuilder's store throws "QuoteGateway not provided" in setup
    const r = await mountIsland(el, () => undefined)

    expect(el.querySelector('a[href="/legacy/quotes/create"]'), 'legacy fallback link after a setup error').not.toBeNull()
    expect(r.ok, 'mount result after a setup error').toBe(false)
    expect(el.dataset.islandState).toBe('failed')
    r.app?.unmount()
  })
})
