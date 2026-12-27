import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createQuoteBuilder } from '@/contexts/quoting/application/quote-builder'
import { createQuoteList } from '@/contexts/quoting/application/quote-list'
import { createInMemoryQuoteGateway } from '@/contexts/quoting/infrastructure/in-memory-quote-gateway'
import { customers, products } from './fixtures/catalogue'
import { mountIsland } from '@/islands/mount'
import { QUOTE_GATEWAY } from '@/contexts/quoting/application/ports'

/**
 * Proofs for issue-map rows whose fix is structural (R14-claims-05): each `Fixed` row names a test.
 * One test per legacy issue, named after it, so docs/issue-map.md can cite it.
 */
const root = resolve(__dirname, '../..')
const read = (p: string) => readFileSync(join(root, p), 'utf8')
function files(dir: string, ext: RegExp): string[] {
  return readdirSync(join(root, dir)).flatMap((name) => {
    const rel = join(dir, name)
    if (statSync(join(root, rel)).isDirectory()) return name === 'node_modules' || name === 'dist' ? [] : files(rel, ext)
    return ext.test(name) ? [rel] : []
  })
}
const sources = () => [...files('app/src', /\.(vue|css|ts)$/), ...files('packages/ui/src', /\.(vue|css|ts)$/)].filter((f) => !/\.(test|stories)\.ts$/.test(f))

afterEach(() => vi.restoreAllMocks())

describe('issue-map proofs', () => {
  it('L-001 each island gets its own Pinia and mounting puts nothing on window', async () => {
    const before = new Set(Object.keys(window))
    const hosts = [0, 1].map(() => {
      const el = document.createElement('div')
      el.dataset.island = 'quote-list'
      document.body.appendChild(el)
      return el
    })
    const results = await Promise.all(hosts.map((el) => mountIsland(el, (app) => app.provide(QUOTE_GATEWAY, createInMemoryQuoteGateway({ customers, products })))))
    expect(results.every((r) => r.ok)).toBe(true)
    const [a, b] = results.map((r) => (r.app?.config.globalProperties as { $pinia?: object }).$pinia)
    expect(a).toBeDefined()
    expect(a).not.toBe(b)
    const added = Object.keys(window).filter((k) => !before.has(k) && !k.startsWith('__VUE'))
    expect(added).toEqual([])
    results.forEach((r) => r.app?.unmount())
    hosts.forEach((el) => el.remove())
  })

  it('L-010 the catalogue is loaded once, however many lines are added', async () => {
    const gateway = createInMemoryQuoteGateway({ customers, products })
    const spy = vi.spyOn(gateway, 'listProducts')
    const builder = createQuoteBuilder(gateway, { newKey: () => 'k' })
    await builder.loadProducts()
    for (let i = 0; i < 10; i++) builder.addLine(products[i % products.length]!.id)
    expect(spy).toHaveBeenCalledTimes(1)
  })

  it('L-020 quote statuses are one closed list in the contract, the server and the client', () => {
    const contract = /QuoteStatus:\s*\n\s*type: string\s*\n\s*enum: \[([^\]]+)\]/.exec(read('contracts/openapi.yaml'))?.[1]
    const server = /STATUSES = \[([^\]]+)\]/.exec(read('legacy/app/Models/Quote.php'))?.[1]
    const norm = (s?: string) => (s ?? '').replace(/['"\s]/g, '')
    expect(norm(contract)).toBe('draft,sent,accepted')
    expect(norm(server)).toBe(norm(contract))
    expect(read('app/src/shared/api/schema.d.ts')).toMatch(/QuoteStatus: "draft" \| "sent" \| "accepted"/)
  })

  it('L-021 / L-035 no !important and no id selectors in the new styles', () => {
    const offenders = sources().filter((f) => {
      const text = read(f)
      const styles = f.endsWith('.css') ? text : [...text.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join('\n')
      return /!important/.test(styles) || /(^|[\s,{}])#[a-zA-Z][\w-]*\s*[{,]/m.test(styles)
    })
    expect(offenders).toEqual([])
  })

  it('L-032 the notifications widget exists once and the portal reuses it', () => {
    const defined = files('app/src', /^PortalNotifications\.vue$/)
    expect(defined).toHaveLength(1)
    expect(read('app/src/contexts/customers/ui/CustomerPortal.vue')).toMatch(/<PortalNotifications\b/)
    expect(sources().filter((f) => /notifications/i.test(f) && f.endsWith('.vue'))).toEqual(defined)
  })

  it('L-037 no polling: disposing the list cancels its pending timer and request', async () => {
    vi.useFakeTimers()
    const gateway = createInMemoryQuoteGateway({ customers, products })
    const spy = vi.spyOn(gateway, 'listQuotes')
    const list = createQuoteList(gateway, 250)
    const before = spy.mock.calls.length
    list.search.value = 'nora'
    await Promise.resolve()
    list.dispose()
    await vi.advanceTimersByTimeAsync(10_000)
    vi.useRealTimers()
    expect(spy.mock.calls.length).toBe(before)
    expect(sources().filter((f) => /setInterval\(/.test(read(f)))).toEqual([])
  })

  it('L-046 onboarding submits with one awaited request, no nested callbacks', () => {
    const src = read('app/src/contexts/onboarding/application/onboarding.ts')
    expect(src).toMatch(/async function submit/)
    expect(src.match(/gateway\.submit\(/g)).toHaveLength(1)
    expect(src).not.toMatch(/\.then\(/)
  })

  it('L-052 the new front end has unit, characterisation, component, end-to-end and accessibility tests, all measured', () => {
    const m = JSON.parse(read('metrics/metrics.json')) as { appTests: { tests: number; characterisation: number }; uiTests: { tests: number }; e2eTests: { tests: number; axeScans: number } }
    expect(m.appTests.tests).toBeGreaterThan(0)
    expect(m.appTests.characterisation).toBeGreaterThan(0)
    expect(m.uiTests.tests).toBeGreaterThan(0)
    expect(m.e2eTests.tests).toBeGreaterThan(0)
    expect(m.e2eTests.axeScans).toBeGreaterThan(0)
  })

  it('L-053 every island is a lazy module chunk, not a render-blocking script', () => {
    const registry = read('app/src/islands/registry.ts')
    const islands = [...registry.matchAll(/^\s*'?([\w-]+)'?: \{ load: \(\) => import\(/gm)].map((m) => m[1])
    expect(islands).toEqual(expect.arrayContaining(['quote-builder', 'quote-list', 'customer-portal', 'onboarding']))
    expect(read('legacy/resources/views/app/layout.blade.php')).toMatch(/@vite\(/)
  })

  it('L-056 the design system draws a visible focus ring and never removes the outline', () => {
    const css = read('packages/ui/src/styles.css')
    expect(css).toMatch(/:focus-visible\s*\{\s*outline:\s*3px solid/)
    expect(sources().filter((f) => /outline:\s*(none|0)\b/.test(read(f)))).toEqual([])
  })
})
