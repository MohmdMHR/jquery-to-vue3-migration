import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

/** Guards for round-17 fixes in docs and tooling (behaviour: Round17DataTest.php, round-17-data.test.ts). */
const root = resolve(__dirname, '../../..')
const read = (p: string) => readFileSync(join(root, p), 'utf8')

describe('round 17 follow-up guards', () => {
  it('R17-claims-04 the round-16 intro matches its medium count', () => {
    expect(read('docs/hardening-log.md')).toMatch(/No product-code defect above low: the two medium finds were wording/)
  })
  it('R17-claims-05 the demo-login hint does not say "local only"', () => {
    expect(read('legacy/resources/views/home.blade.php')).not.toMatch(/local only/)
  })
  it('R17-claims-06 the README money line reads the fixture counts', () => {
    expect(read('scripts/readme-numbers.mjs')).toMatch(/contracts\/fixtures\/quote-totals\.json/)
    expect(read('scripts/readme-numbers.mjs')).not.toMatch(/same 18 hand-computed/)
  })
  it('R17-data-06 R16-data-04 is marked not counted and round 16 totals 17', () => {
    const log = read('docs/hardening-log.md')
    expect(log).toMatch(/\| R16-data-04 \| not counted \|/)
    expect(log).toMatch(/\| 16 \(four reviewers, checking round 15\) \| 17 \|/)
  })
})
