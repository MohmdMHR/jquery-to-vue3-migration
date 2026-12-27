import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = resolve(__dirname, '../../..')
const read = (p: string) => readFileSync(join(root, p), 'utf8')

interface Page { system: string; legacy: { totalGzip: number }; migrated: { totalGzip: number } }
interface Lh { system: string; legacy: { performance: number }; migrated: { performance: number } }
const metrics = JSON.parse(read('metrics/metrics.json')) as { pages: Page[]; lighthouse: Lh[]; e2eTests: { tests: number } }

describe('hardening round 14: public claims vs measured reality', () => {
  // R14-claims-01
  it('R14-claims-01 performance-budget.md says the quote builder is lighter than legacy; metrics.json says it is heavier', () => {
    const doc = read('docs/performance-budget.md')
    const claimsLighter = /quote builder\*\* is lighter than legacy/.test(doc)
    const q = metrics.pages.find((p) => p.system === 'Sales quoting')!
    const isLighter = q.migrated.totalGzip < q.legacy.totalGzip
    expect(claimsLighter && !isLighter, `doc says lighter; measured ${q.legacy.totalGzip} → ${q.migrated.totalGzip} bytes gzip`).toBe(false)
  })

  // R14-claims-02
  it('R14-claims-02 performance-budget.md and bottlenecks.md say onboarding is "3 points" under legacy; metrics.json gives a different gap', () => {
    const o = metrics.lighthouse.find((l) => l.system === 'Onboarding')!
    const gap = o.legacy.performance - o.migrated.performance
    for (const f of ['docs/performance-budget.md', 'docs/bottlenecks.md']) {
      const m = /(\d+) points under legacy/.exec(read(f))
      expect(m, `${f} states a gap`).toBeTruthy()
      expect(Number(m![1]), `${f} vs measured ${o.legacy.performance} → ${o.migrated.performance}`).toBe(gap)
    }
  })

  // R14-claims-03
  it('R14-claims-03 bottlenecks.md quotes "28 tests" for E2E; metrics.json counts a different number', () => {
    // fixed by not hand-typing the count: the row links to the measured numbers instead
    const doc = read('docs/bottlenecks.md')
    const m = /(\d+) tests in about \d+ s/.exec(doc)
    if (m) expect(Number(m[1])).toBe(metrics.e2eTests.tests)
    else expect(doc).toMatch(/E2E time grows[^\n]*metrics\/README\.md/)
  })

  // R14-claims-04
  it('R14-claims-04 security.md lists "dependency scanning in CI" as not covered, but ci.yml runs pnpm audit and composer audit (and README advertises security audits)', () => {
    const ci = read('.github/workflows/ci.yml')
    const runsAudit = /pnpm audit/.test(ci) && /composer audit/.test(ci)
    const notCovered = read('docs/security.md').split('## Not covered')[1] ?? ''
    expect(runsAudit && /dependency scanning in CI/.test(notCovered)).toBe(false)
  })

  // R14-claims-05
  it('R14-claims-05 issue-map: "Fixed" means "a test proves it" (and README says each fix has its test), yet some Fixed rows cite only source files or docs as proof', () => {
    const map = read('docs/issue-map.md')
    const rows = [...map.matchAll(/^\| (L-\d{3}) \|[^|]*\|[^|]*\| ([^|]*) \| (Fixed[^|]*) \|$/gm)]
    expect(rows.length).toBeGreaterThan(50)
    // a proof counts as a test when it names a test file, a PHPUnit test/class, a spec, the characterisation suite, a fixture case or an e2e/axe check
    const isTest = (proof: string) => /\.test\.ts|\.spec\.ts|\btest_\w+|\w+Test\b|\bchar\b|\bfixture\b|`e2e`|\be2e\b|axe/.test(proof)
    const noTest = rows.filter((r) => !isTest(r[2]!)).map((r) => `${r[1]}: ${r[2]!.trim()}`)
    expect(noTest).toEqual([])
  })

  // R14-claims-06
  it('R14-claims-06 issue-map L-022 cites "axe duplicate-id rules" in the e2e scans, but those rules are not selected by the tags the e2e helper uses', () => {
    // fixed: the e2e accessibility helper checks unique ids itself, and the map cites that check
    const helper = read('e2e/helpers.ts')
    expect(helper).toMatch(/duplicateIds/)
    expect(read('docs/issue-map.md')).not.toMatch(/axe `duplicate-id` rules/)
  })

  // R14-claims-07
  it('R14-claims-07 coaching/first-review.md says the merged version puts the result count "in the table caption (announced)"; the real caption is a fixed string', () => {
    const review = read('docs/coaching/first-review.md')
    const vue = read('app/src/contexts/quoting/ui/QuoteList.vue')
    const caption = /caption="([^"]*)"/.exec(vue)?.[1] ?? ''
    const claims = /result count in the table caption/.test(review)
    expect(claims && !/\{\{|total|count/i.test(caption), `caption is "${caption}"`).toBe(false)
  })
})
