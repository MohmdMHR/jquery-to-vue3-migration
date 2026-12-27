import { describe, expect, it, vi } from 'vitest'
import { mountIsland, type Provide } from './mount'
import { QUOTE_GATEWAY } from '@/contexts/quoting/application/ports'
import { createInMemoryQuoteGateway } from '@/contexts/quoting/infrastructure/in-memory-quote-gateway'
import { products, customers } from '../../tests/fixtures/catalogue'

const provide: Provide = (app) => app.provide(QUOTE_GATEWAY, createInMemoryQuoteGateway({ products, customers }))

function host(attrs: Record<string, string>) {
  const el = document.createElement('div')
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v)
  el.innerHTML = '<a href="/legacy/quotes">Use the classic page</a>'
  document.body.appendChild(el)
  return el
}

describe('island mounting (strangler fig)', () => {
  it('mounts a known island and replaces the fallback', async () => {
    const el = host({ 'data-island': 'quote-list' })
    const r = await mountIsland(el, provide)
    expect(r.ok).toBe(true)
    expect(el.dataset.islandState).toBe('mounted')
    expect(el.textContent).toContain('Quotes')
    r.app?.unmount()
  })

  it.each([
    [{ 'data-island': 'nope' }, 'unknown island'],
    [{ 'data-island': 'quote-list', 'data-props': '{bad json' }, 'not valid JSON'],
    [{ 'data-island': 'quote-list', 'data-props': '{"evil":"<script>"}' }, 'invalid props'],
    [{ 'data-island': 'customer-portal', 'data-props': '{"loginUrl":"https://phish.example"}' }, 'invalid props'],
    [{ 'data-island': 'customer-portal', 'data-props': '{"loginUrl":"//phish.example"}' }, 'invalid props'],
    [{ 'data-island': 'customer-portal', 'data-props': '{"loginUrl":"/\\\\phish.example"}' }, 'invalid props'],
  ])('keeps the legacy fallback when %o', async (attrs, reason) => {
    const seen = vi.fn()
    window.addEventListener('bridge:island:fallback', (e) => seen((e as CustomEvent).detail))
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const el = host(attrs)
    const r = await mountIsland(el, provide)
    expect(r.ok).toBe(false)
    expect(r.reason).toContain(reason)
    expect(el.querySelector('a')?.getAttribute('href')).toBe('/legacy/quotes')
    expect(seen).toHaveBeenCalled()
  })

  it('does not mount twice', async () => {
    const el = host({ 'data-island': 'quote-list' })
    const first = await mountIsland(el, provide)
    const second = await mountIsland(el, provide)
    expect(second.ok).toBe(true)
    expect(second.app).toBeUndefined()
    first.app?.unmount()
  })
})
